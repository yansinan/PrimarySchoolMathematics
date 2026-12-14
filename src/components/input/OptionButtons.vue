<!-- components/input/OptionButtons.vue -->
<template>
  <div class="option-buttons">
    <div class="options-grid">
      <el-button
        v-for="(option, index) in options"
        :key="index"
        data-sfx="none"
        :type="getButtonType(option)"
        size="large"
        :disabled="disabled || hasAnswered"
        @click="handleSelect(option, $event)"
        class="option-btn"
        :class="{
          'correct-option': showResult && option === correctAnswer,
          'wrong-option': showResult && selectedOption === option && option !== correctAnswer,
          'option-btn--focus': !showResult && index === focusIndex
        }"
      >
        {{ option }}
      </el-button>
    </div>
    
    <!-- 选项模式下，确认后自动进入下一题，不显示额外按钮 -->
    <div v-if="showResult" class="next-hint">
      <el-button 
        type="primary" 
        size="large" 
        @click="handleNextClick($event)"
        plain
      >
        下一题
      </el-button>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { playSfx } from '@/utils/sound/sfx'

const props = defineProps({
  options: Array,
  correctAnswer: Number,
  disabled: Boolean,
  showResult: Boolean,
  selectedOption: Number,
  /**
   * 键盘焦点项下标（← → 移动，回车提交）。
   * 触屏点击时由 click 直接提交，不依赖此值；-1 表示当前无键盘焦点。
   */
  focusIndex: { type: Number, default: -1 }
})

const emit = defineEmits(['select', 'next'])

const hasAnswered = computed(() => props.showResult)

const getButtonType = (option) => {
  if (!props.showResult) return 'default'
  if (option === props.correctAnswer) return 'success'
  if (props.selectedOption === option && option !== props.correctAnswer) return 'danger'
  return 'default'
}

/**
 * 点完主动交出焦点。
 *
 * 浏览器会把 DOM 焦点留在按钮上：Element Plus 的 `.el-button:focus`
 * 会套用 hover 配色，iOS Safari 还会让 `:active` 粘住 —— 换到下一题时
 * 按钮元素是复用的，看上去就像「上次点的那个选项还按着」。
 *
 * 只处理指针点击（`detail > 0`），键盘合成的 click 保留焦点。
 */
const releaseFocus = (e) => {
  if (!e || e.detail === 0) return
  try { e.currentTarget?.blur?.() } catch { /* ignore */ }
}

const handleSelect = (option, e) => {
  if (props.disabled || props.showResult) return
  playSfx('tap')
  emit('select', option)
  releaseFocus(e)
}

const handleNextClick = (e) => {
  emit('next')
  releaseFocus(e)
}
</script>

<style scoped lang="scss">
@use '@/styles/input-ui.scss' as inputUi;

.option-buttons {
  @include inputUi.input-panel-surface;
  padding: clamp(12px, 2vw, 20px);
}

.options-grid {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin: 16px 0 20px;
  flex-wrap: wrap;
}

.option-btn {
  flex: 1 1 auto;
  max-width: 200px;
  min-width: 60px;
  height: clamp(64px, 11vw, 100px) !important;
  font-size: clamp(22px, 4vw, 36px) !important;
  border-radius: 16px !important;
  font-weight: 700 !important;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  box-shadow: 0 4px 12px rgba(17, 24, 39, 0.08);
}

/* 悬停只在真能悬停的设备上生效：触屏会把 :hover 粘在最后点过的选项上 */
@media (hover: hover) and (pointer: fine) {
  .option-btn:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 10px 22px rgba(28, 176, 246, 0.2);
  }
}

/* 键盘焦点：用明显的描边 + 轻微放大，让孩子一眼看到当前选中项 */
.option-btn--focus {
  outline: 4px solid #176ebf !important;
  outline-offset: 2px;
  transform: translateY(-2px);
  box-shadow: 0 10px 22px rgba(23, 110, 191, 0.28);
}

.correct-option {
  animation: psm-pulse 0.5s;
}

.wrong-option {
  animation: psm-shake 0.5s;
}

.next-hint {
  text-align: center;
  margin-top: 14px;
}

@include inputUi.feedback-animations;

@media (max-width: 768px) {
  .option-buttons {
    padding: 12px;
  }

  .options-grid {
    margin: 12px 0 16px;
    gap: 12px;
  }

  .option-btn {
    height: 72px !important;
    font-size: 24px !important;
  }
}

@media (max-width: 480px) {
  .option-btn {
    height: 64px !important;
    font-size: 22px !important;
    min-width: 48px;
  }
}

/* ── Short viewport height ── */
@media (max-height: 800px) {
  .options-grid {
    gap: 8px;
    margin: 8px 0 10px;
  }
  .option-btn {
    height: 56px !important;
    font-size: 20px !important;
  }
}

@media (max-height: 600px) {
  .options-grid {
    gap: 5px;
    margin: 4px 0 6px;
  }
  .option-btn {
    height: 44px !important;
    font-size: 18px !important;
  }
}

@media (prefers-reduced-motion: reduce) {
  .option-btn,
  .correct-option,
  .wrong-option {
    animation: none !important;
    transition: none;
    transform: none !important;
  }
}
</style>
