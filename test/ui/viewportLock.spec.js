/**
 * 儿童端视口锁：缩放/拖动入口挡住，纵向滚动保留。
 * 参考 SpellWell ADR-0058，PSM 用 psm-kiosk。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import {
  installViewportLock,
  isDoubleTapZoom,
  isInteractiveTap,
  isPinchTouch,
  unlockViewport,
} from '@/ui/viewportLock'

class FakeTarget {
  constructor() { this.listeners = new Map() }
  addEventListener(type, fn, options) {
    if (!this.listeners.has(type)) this.listeners.set(type, [])
    this.listeners.get(type).push({ fn, options })
  }
  removeEventListener(type, fn) {
    const entries = this.listeners.get(type) || []
    this.listeners.set(type, entries.filter((e) => e.fn !== fn))
  }
  dispatch(type, event) {
    for (const { fn } of this.listeners.get(type) || []) fn(event)
  }
  count() {
    let n = 0
    for (const entries of this.listeners.values()) n += entries.length
    return n
  }
}

function touchEvent({ touches = [], changed = [], time = 0, target = null } = {}) {
  return {
    touches,
    changedTouches: changed,
    timeStamp: time,
    target,
    prevented: false,
    preventDefault() { this.prevented = true },
  }
}
const point = (x, y) => ({ clientX: x, clientY: y })

function tap(target, x, y, time, eventTarget = null) {
  target.dispatch('touchstart', touchEvent({ touches: [point(x, y)], time }))
  const end = touchEvent({ changed: [point(x, y)], time: time + 40, target: eventTarget })
  target.dispatch('touchend', end)
  return end
}

describe('viewportLock 纯函数', () => {
  it('同一位置 320ms 内的第二击才算双击', () => {
    const first = { x: 100, y: 200, time: 1000 }
    expect(isDoubleTapZoom(null, first)).toBe(false)
    expect(isDoubleTapZoom(first, { x: 106, y: 204, time: 1180 })).toBe(true)
    expect(isDoubleTapZoom(first, { x: 100, y: 200, time: 1500 })).toBe(false)
    expect(isDoubleTapZoom(first, { x: 160, y: 200, time: 1180 })).toBe(false)
  })

  it('两指以上才算捏合', () => {
    expect(isPinchTouch(undefined)).toBe(false)
    expect(isPinchTouch([{}])).toBe(false)
    expect(isPinchTouch([{}, {}])).toBe(true)
  })

  it('按钮上的第二击不吞 click，背景上的照旧吞掉', () => {
    const button = { closest: (sel) => (sel.includes('button') ? { tagName: 'BUTTON' } : null) }
    expect(isInteractiveTap(button)).toBe(true)
    expect(isInteractiveTap({ closest: () => null })).toBe(false)
    expect(isInteractiveTap(null)).toBe(false)
  })
})

describe('viewportLock 安装/卸载', () => {
  it('所有触摸/手势监听非 passive，双指被挡、单指滚动放行', () => {
    const target = new FakeTarget()
    const view = new FakeTarget()
    const detach = installViewportLock({ target, view })

    for (const type of ['touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'gestureend', 'dblclick']) {
      expect(target.listeners.has(type)).toBe(true)
      for (const entry of target.listeners.get(type)) expect(entry.options.passive).toBe(false)
    }

    const pinchMove = touchEvent({ touches: [{}, {}] })
    target.dispatch('touchmove', pinchMove)
    expect(pinchMove.prevented).toBe(true)

    const scrollMove = touchEvent({ touches: [{}] })
    target.dispatch('touchmove', scrollMove)
    expect(scrollMove.prevented).toBe(false)

    const pinchStart = touchEvent({ touches: [{}, {}] })
    target.dispatch('touchstart', pinchStart)
    expect(pinchStart.prevented).toBe(true)

    const gesture = touchEvent({})
    target.dispatch('gesturestart', gesture)
    expect(gesture.prevented).toBe(true)

    const ctrlWheel = { ctrlKey: true, prevented: false, preventDefault() { this.prevented = true } }
    view.dispatch('wheel', ctrlWheel)
    expect(ctrlWheel.prevented).toBe(true)

    const plainWheel = { ctrlKey: false, prevented: false, preventDefault() { this.prevented = true } }
    view.dispatch('wheel', plainWheel)
    expect(plainWheel.prevented).toBe(false)

    detach()
    expect(target.count()).toBe(0)
    expect(view.count()).toBe(0)
  })

  it('真实 start/end 序列：第二次轻点才挡，拖动/捏合不算轻点', () => {
    const target = new FakeTarget()
    const view = new FakeTarget()
    const detach = installViewportLock({ target, view })

    expect(tap(target, 40, 60, 1000).prevented).toBe(false)
    expect(tap(target, 42, 61, 1120).prevented).toBe(true)
    expect(tap(target, 42, 61, 1180).prevented).toBe(false)

    target.dispatch('touchstart', touchEvent({ touches: [point(10, 10)], time: 2000 }))
    target.dispatch('touchmove', touchEvent({ touches: [point(10, 200)], time: 2030 }))
    const dragged = touchEvent({ changed: [point(10, 200)], time: 2060 })
    target.dispatch('touchend', dragged)
    expect(dragged.prevented).toBe(false)
    expect(tap(target, 10, 200, 2120).prevented).toBe(false)

    detach()
  })
})

describe('viewportLock 入口与逃生口', () => {
  it('index.html 锁缩放并带 psm-kiosk', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')
    expect(html).toMatch(/<html lang="zh-CN" class="psm-kiosk">/)
    expect(html).toMatch(/<body class="psm-kiosk">/)
    expect(html).toMatch(/maximum-scale=1/)
    expect(html).toMatch(/user-scalable=no/)
  })

  it('样式文件锁纵向滚动与整页拖动，输入框仍可选中', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/viewport-lock.scss'), 'utf8')
    expect(css).toMatch(/html\.psm-kiosk,\s*body\.psm-kiosk\s*\{[^}]*overscroll-behavior: none;/s)
    expect(css).toMatch(/body\.psm-kiosk\s*\{[^}]*touch-action: pan-y;/s)
    expect(css).toMatch(/body\.psm-kiosk\s*\{[^}]*overflow-x: clip;/s)
    expect(css).toMatch(/body\.psm-kiosk input[\s\S]*?user-select: text;/)
  })

  it('main.js 默认安装守卫，?zoom=1 走逃生口', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/main.js'), 'utf8')
    expect(source).toMatch(/if \(params\.get\('zoom'\) === '1'\) unlockViewport\(\)/)
    expect(source).toMatch(/else installViewportLock\(\)/)
    expect(source).toMatch(/installButtonFeedback\(\)/)
  })

  it('unlockViewport 恢复 meta 并移除 psm-kiosk', () => {
    const classes = new Set(['psm-kiosk'])
    const meta = {
      content: 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no',
      setAttribute(name, value) { this[name] = value },
    }
    const doc = {
      documentElement: { classList: { remove: (name) => classes.delete(name) } },
      body: { classList: { remove: (name) => classes.delete(name) } },
      querySelector: (selector) => (selector === 'meta[name="viewport"]' ? meta : null),
    }
    unlockViewport(doc)
    expect([...classes]).toEqual([])
    expect(meta.content).toBe('width=device-width, initial-scale=1.0, viewport-fit=cover')
  })
})
