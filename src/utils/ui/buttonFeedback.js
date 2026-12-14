/**
 * 全局按钮反馈：音效 + 指针点击后释放焦点。
 *
 * 为什么放在全局：
 *  - 「所有按钮都有音效」不能靠每个组件各写一遍，新增页面很容易漏；
 *  - 浏览器点击 <button> 会把 DOM 焦点留在按钮上，Element Plus 的
 *    `.el-button:focus` 套用 hover 配色，切题后看起来像上次的键还按着。
 *
 * 约定：
 *  - 普通按钮默认播 `tap`；
 *  - 已有专属音效的按钮标 `data-sfx="none"`（如数字键、确认键、开始练习）；
 *  - 自定义可点元素（如自评表情）可标 `data-sfx="tap"` 纳入统一音效。
 */

import { playSfx } from '@/utils/sound/sfx'

const BUTTON_SELECTOR = 'button, [role="button"], .el-button, [data-sfx]'
const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, label, [role="button"], [contenteditable="true"]'

/**
 * 找到事件对应的按钮/自定义可点元素。
 * @param {any} target
 * @returns {HTMLElement|null}
 */
export function findButton(target) {
  return target?.closest?.(BUTTON_SELECTOR) ?? null
}

/**
 * 焦点是否落在原生交互控件上。
 * 是的话练习页的全局 keydown 要放行，让 Enter/空格走浏览器原生激活，
 * 否则「焦点在音效开关上按回车」会被当成提交答案。
 * @param {any} target
 * @returns {boolean}
 */
export function isInteractiveTarget(target) {
  return Boolean(target?.closest?.(INTERACTIVE_SELECTOR))
}

/**
 * 按钮该播什么音效。`data-sfx="none"` 表示组件自己已经处理。
 * @param {HTMLElement|null} button
 * @returns {string|null}
 */
export function sfxNameFor(button) {
  if (!button) return null
  const explicit = button.dataset?.sfx
  if (explicit === 'none') return null
  return explicit || 'tap'
}

function isDisabled(button) {
  return Boolean(
    button?.disabled ||
      button?.getAttribute?.('aria-disabled') === 'true' ||
      button?.classList?.contains('is-disabled'),
  )
}

/**
 * 安装全局按钮反馈。返回卸载函数。
 * @param {Document} [doc]
 * @returns {() => void}
 */
export function installButtonFeedback(doc = document) {
  /** @param {MouseEvent} event */
  const onSound = (event) => {
    const button = findButton(event.target)
    if (!button || isDisabled(button)) return
    const name = sfxNameFor(button)
    if (name) playSfx(name)
  }

  /** @param {MouseEvent} event */
  const onPointerRelease = (event) => {
    // detail === 0 是键盘合成的 click：保留焦点，方便键盘用户继续操作。
    if (event.detail === 0) return
    const button = findButton(event.target)
    if (!button) return
    // 延迟一拍：若点击打开了弹窗，焦点已经被弹窗接管，这里不要抢回来。
    setTimeout(() => {
      if (doc.activeElement === button) {
        try { button.blur?.() } catch { /* ignore */ }
      }
    }, 0)
  }

  // 捕获阶段发声：静音开关点击前仍是“开”，能给出最后一声反馈。
  doc.addEventListener('click', onSound, true)
  // 捕获阶段登记：即使组件里 stopPropagation，也要把指针点击后的按钮焦点交还页面。
  doc.addEventListener('click', onPointerRelease, true)

  return () => {
    doc.removeEventListener('click', onSound, true)
    doc.removeEventListener('click', onPointerRelease, true)
  }
}
