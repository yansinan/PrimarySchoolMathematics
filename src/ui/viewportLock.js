/**
 * 儿童学习端视口锁（参考 SpellWell ADR-0058）。
 *
 * 孩子会误触双指/双击缩放，缩放后还能拖动整页，界面就“跑”了。
 * 这里挡的是浏览器手势，不是页面自己的纵向滚动：
 *  - iOS Safari 的 gesturestart/gesturechange（viewport meta 管不到它）；
 *  - 双指 touchstart/touchmove（旧版 Chromium/WebView 可能忽略 touch-action）；
 *  - 双击缩放的第二击（先记录上一击的位置与时间）；
 *  - 桌面触控板的 Ctrl+滚轮（等于捏合缩放）。
 *
 * 键盘缩放与浏览器菜单缩放不拦，家长仍可放大页面；`?zoom=1` 会整体解锁。
 */

const DOUBLE_TAP_MS = 320
const DOUBLE_TAP_SLOP = 28
const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, label, [role="button"], [contenteditable="true"]'

/**
 * 第二次轻点是否会被浏览器当成“双击缩放”。
 * @param {{x: number, y: number, time: number}|null} previous 上一次轻点
 * @param {{x: number, y: number, time: number}} current 本次轻点
 * @returns {boolean}
 */
export function isDoubleTapZoom(previous, current) {
  if (!previous) return false
  const elapsed = current.time - previous.time
  if (elapsed < 0 || elapsed > DOUBLE_TAP_MS) return false
  return Math.hypot(current.x - previous.x, current.y - previous.y) <= DOUBLE_TAP_SLOP
}

/**
 * 是否多指触摸（捏合/双指拖动）。
 * @param {{length: number}|null|undefined} touches
 * @returns {boolean}
 */
export function isPinchTouch(touches) {
  return (touches?.length ?? 0) > 1
}

/**
 * 第二击是否落在可点控件上。落在控件上时不能吞掉浏览器合成的 click，
 * 否则孩子快速连点同一个按钮会丢一次操作；控件上的双击缩放由祖先的
 * `touch-action: pan-y` 兜住（见 styles/viewport-lock.scss）。
 * @param {any} target
 * @returns {boolean}
 */
export function isInteractiveTap(target) {
  return Boolean(target && typeof target.closest === 'function' && target.closest(INTERACTIVE_SELECTOR))
}

/**
 * 安装视口锁。返回卸载函数，便于测试和“切回普通网页”的逃生口。
 * @param {{target?: EventTarget, view?: EventTarget}} [options]
 * @returns {() => void}
 */
export function installViewportLock({ target = document, view = window } = {}) {
  /** @type {{x: number, y: number, time: number}|null} */
  let lastTap = null
  /** @type {{x: number, y: number}|null} */
  let touchOrigin = null
  let touchMoved = false
  let pinching = false
  /** @type {[EventTarget, string, EventListener, AddEventListenerOptions][]} */
  const installed = []

  /**
   * @param {EventTarget} owner
   * @param {string} type
   * @param {(event: any) => void} handler
   */
  const listen = (owner, type, handler) => {
    // 这些事件必须非 passive，否则 preventDefault 不生效。
    const options = { passive: false }
    owner.addEventListener(type, handler, options)
    installed.push([owner, type, handler, options])
  }

  /** @param {any} event */
  const onTouchStart = (event) => {
    if (isPinchTouch(event.touches)) {
      // 双指开始不是轻点：清掉双击候选，并标记整段手势是捏合。
      pinching = true
      lastTap = null
      touchOrigin = null
      event.preventDefault()
      return
    }
    const touch = event.touches?.[0]
    touchMoved = false
    touchOrigin = touch ? { x: touch.clientX, y: touch.clientY } : null
  }

  /** @param {any} event */
  const onTouchMove = (event) => {
    if (isPinchTouch(event.touches)) {
      pinching = true
      lastTap = null
      event.preventDefault()
      return
    }
    const touch = event.touches?.[0]
    if (!touch || !touchOrigin) return
    const moved = Math.hypot(touch.clientX - touchOrigin.x, touch.clientY - touchOrigin.y)
    // 手指移动过就是在滚动/拖拽，这一指不能算双击的前一半。
    if (moved > DOUBLE_TAP_SLOP) {
      touchMoved = true
      lastTap = null
    }
  }

  /** @param {any} event */
  const onTouchEnd = (event) => {
    if ((event.touches?.length ?? 0) > 0) return
    const isTap = !touchMoved
    touchMoved = false
    touchOrigin = null
    if (pinching) {
      pinching = false
      lastTap = null
      return
    }
    const touch = event.changedTouches?.[0]
    if (!touch) return
    const tap = { x: touch.clientX, y: touch.clientY, time: event.timeStamp }
    if (isDoubleTapZoom(lastTap, tap)) {
      // 控件上的第二击要保留 click；背景/文字上才吞掉，用来挡双击缩放。
      if (!isInteractiveTap(event.target)) event.preventDefault()
      // 一次双击只挡一次，避免第三击又被当成新的“第二击”。
      lastTap = null
      return
    }
    // 拖动/滚动结束的位置不能当成下一次双击的前一半。
    lastTap = isTap ? tap : null
  }

  /** @param {any} event */
  const block = (event) => {
    event.preventDefault()
  }

  /** @param {any} event */
  const onWheel = (event) => {
    if (event.ctrlKey) event.preventDefault()
  }

  listen(target, 'touchstart', onTouchStart)
  listen(target, 'touchmove', onTouchMove)
  listen(target, 'touchend', onTouchEnd)
  listen(target, 'gesturestart', block)
  listen(target, 'gesturechange', block)
  listen(target, 'gestureend', block)
  listen(target, 'dblclick', block)
  listen(view, 'wheel', onWheel)

  return () => {
    for (const [owner, type, handler, options] of installed) {
      owner.removeEventListener(type, handler, options)
    }
    installed.length = 0
  }
}

/**
 * `?zoom=1` 逃生口：恢复普通网页的缩放能力（家长/无障碍放大用）。
 * @param {{querySelector?: (selector: string) => any, documentElement?: any, body?: any}} [doc]
 */
export function unlockViewport(doc = document) {
  doc.querySelector?.('meta[name="viewport"]')?.setAttribute(
    'content',
    'width=device-width, initial-scale=1.0, viewport-fit=cover',
  )
  doc.documentElement?.classList?.remove('psm-kiosk')
  doc.body?.classList?.remove('psm-kiosk')
}
