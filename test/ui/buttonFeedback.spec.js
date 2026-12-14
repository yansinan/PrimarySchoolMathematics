import { describe, it, expect } from 'vitest'
import {
  findButton,
  isInteractiveTarget,
  sfxNameFor,
} from '@/utils/ui/buttonFeedback'

describe('buttonFeedback', () => {
  it('普通按钮默认 tap，data-sfx 可覆盖，none 表示组件自理', () => {
    expect(sfxNameFor({ dataset: {} })).toBe('tap')
    expect(sfxNameFor({ dataset: { sfx: 'start' } })).toBe('start')
    expect(sfxNameFor({ dataset: { sfx: 'none' } })).toBe(null)
    expect(sfxNameFor(null)).toBe(null)
  })

  it('识别按钮与自定义可点元素', () => {
    const button = { closest: (sel) => (sel.includes('button') ? { tagName: 'BUTTON' } : null) }
    expect(findButton(button)).toBeTruthy()
    expect(findButton({ closest: () => null })).toBe(null)
    expect(findButton(null)).toBe(null)
  })

  it('焦点在原生交互控件上时，练习页要放行 Enter/空格', () => {
    for (const sel of ['button', 'input', 'textarea', 'select', 'label', '[role="button"]']) {
      const target = { closest: (s) => (s.includes(sel) ? {} : null) }
      expect(isInteractiveTarget(target)).toBe(true)
    }
    const body = { closest: () => null }
    expect(isInteractiveTarget(body)).toBe(false)
    expect(isInteractiveTarget(null)).toBe(false)
  })
})