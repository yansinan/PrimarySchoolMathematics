/**
 * 多设备同步编排（C 层）
 *
 * 把 indexDB-snapshot-sync 的 browser SDK 收口成一个应用内单例：
 *  - 注册 / 配对 / 手动同步 / 解绑
 *  - 状态透出（同步中 / 已同步 / 离线 / 需重新配对）
 *  - 凭据丢失保护：本机曾绑定过但 cookie 失效时，不自动重新注册
 *    （用 projectId 再注册会在服务端建出一个新的空用户，看起来像「数据全丢了」）
 *
 * 阶段一约定（见 designDocs/15-PLAN-snapshot-sync.md）：
 *  - 只增不删：同步不会删除本地记录；
 *  - 首台设备用预置 projectId + 用户名自动注册，后续设备用一次性配对码加入同一用户；
 *  - 凭据存 localStorage（storeToken:true），keyPrefix 按应用隔离，避免与 /en/ 共用 cookie。
 */
import { ref } from 'vue'
import { createSnapshotSync, createRequestId } from '@/sync/browser.js'
import { mergeSnapshots } from '@/sync/merge.js'
import { SYNC_BASE_URL, SYNC_PROJECT_ID, SYNC_USER_NAME } from '@/sync/config.js'
import { exportSnapshot, importSnapshot, SNAPSHOT_POLICIES } from '@/services/snapshot.js'

const KEY_PREFIX = 'psm.snapshotSync.'
/** 本机曾绑定过的用户 id：只用于判断「从未启用」还是「凭据失效」 */
const USER_ID_KEY = `${KEY_PREFIX}boundUserId`
/** 自动同步间隔：整库快照，没必要像 SDK 默认那样 30s 一次 */
const SYNC_INTERVAL_MS = 120_000

/**
 * 当前部署是否提供同步服务。
 * GitHub Pages 等纯静态部署没有 /sync 反代，构建时用 VITE_SYNC_ENABLED=0 关掉入口，
 * 避免出现一个点了必然失败的「启用同步」按钮。
 */
const syncAvailable = import.meta.env.VITE_SYNC_ENABLED !== '0'

/** 模块级单例：同一页面只允许一个调度，否则会重复 push */
let sdk = null
/** 自动同步是否已启动（避免重复 start） */
let autoStarted = false
/** 正在进行的 init 请求（避免并发重复握手） */
let initPromise = null
/** 正在进行的同步请求（用于排队而不是丢弃） */
let inflight = null

const status = ref({
  state: 'unconfigured',
  error: null,
  revision: 0,
  lastSyncAt: null,
  pending: false,
})
const identity = ref(null)
const configured = ref(false)
const busy = ref(false)
const initialized = ref(false)
/** 最近一次快照的字节数（粗略，用于容量提示） */
const snapshotBytes = ref(0)

function readLocal(key) {
  try { return localStorage.getItem(key) } catch { return null }
}
function writeLocal(key, value) {
  try {
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  } catch { /* 隐私模式忽略 */ }
}

/** 本机是否曾经绑定过（用于避免误建新账号） */
function hasBoundBefore() {
  return !!readLocal(USER_ID_KEY)
}

/** 设备名（服务端在配对/管理面板里用来区分设备） */
function deviceName() {
  const ua = globalThis.navigator?.userAgent || ''
  const os = /Android/i.test(ua) ? 'Android'
    : /iPhone|iPad|iPod/i.test(ua) ? 'iOS'
      : /Windows/i.test(ua) ? 'Windows'
        : /Mac OS X|Macintosh/i.test(ua) ? 'macOS'
          : /Linux/i.test(ua) ? 'Linux'
            : '浏览器'
  return `PSM · ${os}`
}

/** 包装 exportSnapshot：顺手记录快照大小，供面板显示数据量 */
async function exportAllForSync() {
  const snapshot = await exportSnapshot()
  try {
    snapshotBytes.value = JSON.stringify(snapshot).length
  } catch {
    snapshotBytes.value = 0
  }
  return snapshot
}

/**
 * 合并函数：合并策略同 SNAPSHOT_POLICIES；首次绑定时额外打 `settingsReplace` 标记，
 * 让 importSnapshot 用云端配置整体覆盖本机默认配置。
 *
 * 为什么需要：新设备启动时表单 watcher 会先把「默认配置」写进 localStorage，
 * 时间戳比云端那条真实配置还新 —— 只靠 lww 会把云端配置挡掉。
 */
function mergeForSync(local, remote, context) {
  const firstBind = context?.firstBind === true
  const merged = mergeSnapshots(local, remote, {
    policies: SNAPSHOT_POLICIES,
    preferRemote: firstBind,
  })
  if (firstBind) merged.settingsReplace = true
  return merged
}

function ensureSdk() {
  if (sdk) return sdk
  sdk = createSnapshotSync({
    baseUrl: SYNC_BASE_URL,
    keyPrefix: KEY_PREFIX,
    // token 模式：token 存 localStorage（keyPrefix='psm.snapshotSync.' 已按应用隔离）。
    // 不能用 cookie 模式 —— ss_device 是域名级 cookie，与 SpellWell(/en/) 共用同一个
    // wx.z-core.cn，两边配对会互相覆盖，导致 psm 拿着英语账号的 cookie 覆盖英语快照。
    // 服务端认证 Bearer 优先于 cookie，因此主动带 Authorization 即可各用各的账号。
    storeToken: true,
    // 与 easy-tts 一致：强制 Bearer，不探测域名级 ss_device cookie。
    // 同域下还有 SpellWell(/en/) 等应用共用 cookie，探测会把别的应用的账号认成本机的。
    detectCookieSession: false,
    exportAll: exportAllForSync,
    importAll: importSnapshot,
    merge: mergeForSync,
    // 新配对的设备首次同步采用云端数据，而不是把本机旧数据推上去
    preferRemoteOnFirstBind: true,
    onChange: (next) => { status.value = next },
  })
  return sdk
}

function refreshConfigured() {
  configured.value = !!sdk?.configured
  if (sdk) status.value = sdk.status
}

/**
 * 已绑定就开启自动同步（定时 + 在线/可见恢复）。
 * start() 内部会先 stop()，所以重复调用安全；这里再用 autoStarted 避免每次 init 都立刻触发一轮。
 */
function maybeAutoStart() {
  if (!configured.value || autoStarted) return
  autoStarted = ensureSdk().start({ intervalMs: SYNC_INTERVAL_MS })
}

/**
 * 本地写入后标记待同步（防抖）。
 * 未绑定过的机器直接 no-op —— 不创建 SDK、不写 storage、不留定时器。
 * @param {number} [delayMs] 防抖毫秒；答题连发时会被后续调用重置
 */
function markDirty(delayMs = 2000) {
  if (!syncAvailable) return
  if (!configured.value && !hasBoundBefore()) return
  ensureSdk().markDirty(delayMs)
  status.value = ensureSdk().status
}

/**
 * 立刻同步一轮（不等防抖）：练习整段完成、刚保存配置这类「就此刻」的时机用。
 *
 * 先 markDirty(0) 置上「待推送」标记（状态点立刻变橙），
 * 再直接跑一轮；若这一瞬间已有同步在跑，会返回 busy，
 * 但 pending 标记还在，下一轮（定时/切回前台）会把数据补推上去 ——
 * 快照永远是全量推送，所以不会漏数据。
 */
function syncImmediately() {
  if (!syncAvailable) return Promise.resolve({ state: 'unconfigured', revision: null })
  if (!configured.value && !hasBoundBefore()) return Promise.resolve({ state: 'unconfigured', revision: null })
  ensureSdk().markDirty(0)
  status.value = ensureSdk().status
  return syncNow()
}

/**
 * 恢复身份：有 cookie 会话就拿到 identity；没有就 unconfigured。
 * 连接失败不会抛错（SDK 返回 null + offline 状态）。
 *
 * 幂等：同一个页面生命周期里只会真正请求一次 /v1/me
 * （App 启动、练习页、统计抽屉都会调用它），
 * 重复调用直接返回已有 identity，避免多余的 401 噪声。
 * 需要重新握手（注册/配对后）时传 force=true。
 *
 * @param {boolean} [force=false] 强制重新握手
 */
async function init(force = false) {
  if (!syncAvailable) {
    initialized.value = true
    status.value = { state: 'unconfigured', error: null, revision: 0, lastSyncAt: null, pending: false }
    return null
  }
  if (!force && initialized.value) return identity.value
  if (initPromise) return initPromise

  initPromise = (async () => {
    const s = ensureSdk()
    let result = null
    try {
      result = await s.init()
    } catch { /* SDK 已把状态写进 status */ }
    identity.value = result
    if (result?.user?.id) writeLocal(USER_ID_KEY, result.user.id)
    initialized.value = true
    refreshConfigured()
    maybeAutoStart()
    // 刷新页面时立刻跑一轮：pull → merge → import → push。
    // start() 内部已经会 requestSync(0)，但它只在「首次启动自动同步」时执行；
    // 已启动过（autoStarted）时这里再补一次，保证每次刷新都有一次全量同步。
    if (configured.value) void syncNow()
    return result
  })()

  try {
    return await initPromise
  } finally {
    initPromise = null
  }
}

/** 首台设备：用预置 projectId + 用户名注册（零运维，不用手输 projectId） */
async function enrollFirstDevice() {
  if (!syncAvailable) throw new Error('当前部署不支持同步')
  const s = ensureSdk()
  try {
    const result = await s.enroll({
      projectId: SYNC_PROJECT_ID,
      userName: SYNC_USER_NAME,
      deviceName: deviceName(),
      requestId: createRequestId(),
    })
    // 注册响应里 Set-Cookie；init() 走 /v1/me 确认 cookie 会话后 configured 才为真
    await init(true)
    writeLocal(USER_ID_KEY, result?.user?.id || '1')
    refreshConfigured()
    return result
  } catch (error) {
    // 服务端不允许同项目内重名用户（409 user_exists）。说明云端已有这个账号，
    // 多半是本机曾绑定过或家里另一台设备已启用 —— 记下「绑定过」，
    // 面板会改为引导用配对码加入，而不是反复撞 409。
    if (error?.body?.error === 'user_exists') writeLocal(USER_ID_KEY, 'exists')
    throw error
  }
}

/** 第二台设备：用主设备生成的一次性配对码加入同一用户 */
async function enrollWithPairingCode(code) {
  if (!syncAvailable) throw new Error('当前部署不支持同步')
  const s = ensureSdk()
  const result = await s.enroll({
    pairingCode: String(code || '').trim().toUpperCase(),
    deviceName: deviceName(),
  })
  writeLocal(USER_ID_KEY, result?.user?.id || '1')
  // App 启动时 init() 已经把 initialized 置 true 且 configured=false；
  // 这里不能再调用 init()（幂等会直接返回），否则配对后既拿不到身份也不会同步。
  let me = null
  try {
    me = await s.me()
  } catch { /* 身份展示失败不影响已落盘的 token */ }
  identity.value = me || {
    user: result?.user,
    device: result?.device,
    projectId: result?.projectId,
  }
  initialized.value = true
  refreshConfigured()
  // 配对成功立刻做首次全量同步（pull → merge → import）：
  // 新设备靠这一步把云端的画像/练习记录拉下来，否则主界面会停在评估页。
  const syncResult = await syncNow()
  maybeAutoStart()
  return { ...result, syncResult }
}

/** 手动同步一轮：pull → merge → import → push */
async function syncNow() {
  if (!syncAvailable) return { state: 'unconfigured', revision: null }
  if (busy.value) {
    if (inflight) {
      try { await inflight } catch { /* 上一轮失败不阻断这一轮 */ }
      if (!busy.value) return syncNow()
    }
    return { state: 'busy', revision: null }
  }
  busy.value = true
  inflight = ensureSdk().syncNow()
  try {
    const result = await inflight
    refreshConfigured()
    return result
  } finally {
    busy.value = false
    inflight = null
  }
}

/** 生成一次性配对码（给第二台设备） */
async function createPairingCode(ttlSeconds = 600) {
  if (!syncAvailable) throw new Error('当前部署不支持同步')
  return ensureSdk().createPairingCode({ ttlSeconds })
}

/** 开启自动同步（定时 + 在线/可见恢复）；未注册/不支持时返回 false */
function startAutoSync() {
  if (!syncAvailable) return false
  const started = ensureSdk().start({ intervalMs: SYNC_INTERVAL_MS })
  autoStarted = !!started
  refreshConfigured()
  return started
}

function stopAutoSync() {
  sdk?.stop()
  autoStarted = false
}

/** 解绑本机：清本地凭据与绑定标记（不动服务端数据） */
function resetBinding() {
  sdk?.reset()
  autoStarted = false
  writeLocal(USER_ID_KEY, null)
  identity.value = null
  configured.value = false
  status.value = { state: 'unconfigured', error: null, revision: 0, lastSyncAt: null, pending: false }
}

export function useSnapshotSync() {
  return {
    status,
    identity,
    configured,
    busy,
    initialized,
    syncAvailable,
    snapshotBytes,
    hasBoundBefore,
    deviceName,
    init,
    enrollFirstDevice,
    enrollWithPairingCode,
    syncNow,
    syncImmediately,
    createPairingCode,
    markDirty,
    startAutoSync,
    stopAutoSync,
    resetBinding,
  }
}
