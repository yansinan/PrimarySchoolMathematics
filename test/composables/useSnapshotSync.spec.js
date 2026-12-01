/**
 * 同步时机（useSnapshotSync）
 *
 * dr 的要求（2026-12-01）：
 *  1. 页面刷新时至少同步一次
 *  2. 每一整段练习完成的那一刻同步
 *
 * 这里对编排层做单测：SDK 用 mock 顶替，只断言「什么时候被调用」。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const sdkMock = {
  configured: true,
  status: { state: 'idle', error: null, revision: 0, lastSyncAt: null, pending: false },
  init: vi.fn(),
  syncNow: vi.fn(),
  markDirty: vi.fn(),
  start: vi.fn(() => true),
  stop: vi.fn(),
  reset: vi.fn(),
  enroll: vi.fn(),
  createPairingCode: vi.fn(),
}

vi.mock('@/sync/browser.js', () => ({
  createSnapshotSync: () => sdkMock,
  createRequestId: () => 'req_test',
}))

vi.mock('@/services/snapshot.js', () => ({
  exportSnapshot: async () => ({ schemaVersion: 1, stores: { practiceSessions: [], answers: [] } }),
  importSnapshot: async () => [],
  SNAPSHOT_POLICIES: {},
}))

/** 内存版 localStorage（vitest 环境是 node） */
function installLocalStorage() {
  const map = new Map()
  globalThis.localStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)) },
    removeItem: (k) => { map.delete(k) },
    clear: () => { map.clear() },
  }
  return map
}

beforeEach(() => {
  installLocalStorage()
  sdkMock.configured = true
  sdkMock.status = { state: 'idle', error: null, revision: 0, lastSyncAt: null, pending: false }
  sdkMock.init.mockReset().mockResolvedValue({ user: { id: 'u1', name: 'dev' }, device: { id: 'd1' } })
  sdkMock.syncNow.mockReset().mockResolvedValue({ state: 'synced', revision: 7 })
  sdkMock.markDirty.mockReset()
  sdkMock.start.mockReset().mockReturnValue(true)
})

afterEach(() => { vi.restoreAllMocks() })

/** 每个用例都要一个全新的模块单例（composable 内部是模块级状态） */
async function loadComposable() {
  vi.resetModules()
  const mod = await import('@/composables/useSnapshotSync.js')
  return mod.useSnapshotSync()
}

describe('同步时机：页面刷新', () => {
  it('init() 之后立刻跑一轮全量同步（pull → merge → import → push）', async () => {
    const sync = await loadComposable()
    await sync.init()
    expect(sdkMock.init).toHaveBeenCalledTimes(1)
    expect(sdkMock.syncNow).toHaveBeenCalledTimes(1)
  })

  it('init() 幂等：多处调用只握手一次，但每次刷新都要同步一轮', async () => {
    const sync = await loadComposable()
    await sync.init()
    await sync.init()          // App / 练习页 / 统计抽屉 都会调
    expect(sdkMock.init).toHaveBeenCalledTimes(1)
    expect(sdkMock.syncNow).toHaveBeenCalledTimes(1)
  })

  it('init(true) 强制重新握手（注册/配对后用）', async () => {
    const sync = await loadComposable()
    await sync.init()
    await sync.init(true)
    expect(sdkMock.init).toHaveBeenCalledTimes(2)
  })

  it('已配置时启动自动同步定时器', async () => {
    const sync = await loadComposable()
    await sync.init()
    expect(sdkMock.start).toHaveBeenCalled()
  })
})

describe('同步时机：整段练习完成', () => {
  it('syncImmediately() 立刻推一轮，并置上「待推送」标记', async () => {
    const sync = await loadComposable()
    await sync.init()
    sdkMock.syncNow.mockClear()
    sdkMock.markDirty.mockClear()

    const result = await sync.syncImmediately()
    expect(sdkMock.markDirty).toHaveBeenCalledWith(0)
    expect(sdkMock.syncNow).toHaveBeenCalledTimes(1)
    expect(result.state).toBe('synced')
  })

  it('未绑定过的机器：既不排期也不推送（no-op）', async () => {
    sdkMock.configured = false
    sdkMock.init.mockResolvedValue(null)      // 没有身份 = 从未绑定
    const sync = await loadComposable()
    // 未绑定 → init() 里 configured 为 false → 不会 start
    await sync.init()
    sdkMock.syncNow.mockClear()
    sdkMock.markDirty.mockClear()

    await sync.syncImmediately()
    expect(sdkMock.markDirty).not.toHaveBeenCalled()
    expect(sdkMock.syncNow).not.toHaveBeenCalled()
  })
})

describe('同步时机：答题过程中（每题防抖）', () => {
  it('markDirty 带延迟 → 只排期不立即推送（连答时合成一次）', async () => {
    const sync = await loadComposable()
    await sync.init()
    sdkMock.syncNow.mockClear()
    sdkMock.markDirty.mockClear()

    sync.markDirty(4000)
    expect(sdkMock.markDirty).toHaveBeenCalledWith(4000)
    expect(sdkMock.syncNow).not.toHaveBeenCalled()
  })
})
