<!-- components/input/NumberKeypad.vue -->
<template>
  <div class="keypad-wrap">
    <div class="keypad-shell">
      <!-- 9宫格数字区 (1-9) -->
      <div class="grid-container">
        <el-button
          v-for="num in 9"
          :key="num"
          data-sfx="none"
          type="primary"
          size="large"
          :disabled="disabled"
          @click="handleNumber(num, $event)"
          class="grid-btn"
        >
          {{ num }}
        </el-button>
        <!-- 底部一行：退格、0、确认 -->
        <el-button
          size="large"
          data-sfx="none"
          :icon="Back"
          :disabled="disabled || !currentValue"
          @click="handleBackspace($event)"
          class="grid-btn bnBack"
        >
          退格
        </el-button>
        
        <el-button
          type="primary"
          size="large"
          data-sfx="none"
          :disabled="disabled"
          @click="handleNumber(0, $event)"
          class="grid-btn zero-btn"
        >
          0
        </el-button>
        
        <el-button
          type="success"
          size="large"
          data-sfx="none"
          :disabled="disabled || !currentValue"
          @click="handleConfirm($event)"
          class="grid-btn confirm-btn"
        >
          确认
        </el-button>

      </div>
      <!-- 当前输入显示（可选） -->
      <div v-if="showInput" class="display-area">
        <el-card shadow="hover" :body-style="{ padding: '16px', textAlign: 'center' }">
          <span class="display-label">当前输入:</span>
          <span class="display-value">{{ currentValue || '___' }}</span>
        </el-card>
      </div>
    </div>
  </div>
</template>

<script setup>
import { Back } from '@element-plus/icons-vue'
import { playSfx } from '@/utils/sound/sfx'

const props = defineProps({
  currentValue: {
    type: String,
    default: ''
  },
  disabled: {
    type: Boolean,
    default: false
  },
  showInput: {
    type: Boolean,
    default: false
  },
  /** 逐位模式：从右向左输入（竖式计算用）*/
})

const emit = defineEmits(['input', 'backspace', 'submit'])

/**
 * 点完主动把焦点交还给页面。
 *
 * 不这么做的后果：浏览器会把 DOM 焦点留在按钮上，而 Element Plus 的
 * `.el-button:focus` 套用 hover 配色、iOS Safari 还会让 `:active` 粘住 ——
 * 换到下一题时按钮元素是复用的，于是孩子看到「上次点的键还按着」。
 *
 * 只处理指针点击（`detail > 0`）：键盘（Enter/空格合成的 click）detail 为 0，
 * 这时保留焦点，不抢键盘用户的焦点位置。
 */
const releaseFocus = (e) => {
  if (!e || e.detail === 0) return
  try { e.currentTarget?.blur?.() } catch { /* ignore */ }
}

const handleNumber = (num, e) => {
  playSfx('tap')
  emit('input', (props.currentValue || '') + num)
  releaseFocus(e)
}

const handleBackspace = (e) => {
  if (props.currentValue) {
    playSfx('keyBack')
    emit('backspace')
    emit('input', props.currentValue.slice(0, -1))
  }
  releaseFocus(e)
}

/** 确认键：短促两声上行（随后的对/错音效会接上，不要抢戏） */
const handleConfirm = (e) => {
  playSfx('keyConfirm')
  emit('submit')
  releaseFocus(e)
}
</script>

<style scoped lang="scss">
@use '@/styles/input-ui.scss' as inputUi;

.keypad-wrap {
  width: 100%;
  display: flex;
  justify-content: center;
}

.keypad-shell {
  @include inputUi.input-panel-surface;
  width: min(100%, var(--interaction-width, 760px));
  max-width: min(100%, var(--interaction-width, 760px));
  padding: clamp(12px, 2vw, 20px);
}

.grid-container {
  @include inputUi.input-grid(3, 3, 12px);
  margin-bottom: 12px;
}

.grid-btn {
  @include inputUi.input-button-base;
  height: clamp(58px, 10vw, 84px) !important;
  font-size: clamp(22px, 4vw, 34px) !important;
  padding: 0 !important;
  margin: 0 !important;
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

/* 按下反馈：:active 只在手指/鼠标按住的那一瞬间，不会粘住 */
.grid-btn:active:not(:disabled) {
  transform: scale(0.95);
}

.bnBack {
  background-color: #f5f7fa !important;
  border-color: #dcdfe6 !important;
  color: #606266 !important;
  font-size: 24px !important;
}

.zero-btn {
  background-color: #ecf5ff !important;
  border-color: #c6e2ff !important;
  color: #409eff !important;
  font-weight: bold !important;
}

.confirm-btn {
  font-weight: bold !important;
  background-color: #58cc71 !important;
  border-color: #45b05c !important;
  color: white !important;
}

.confirm-btn:disabled {
  opacity: 0.6;
}

/*
 * 悬停效果只在「真的能悬停」的设备上生效。
 *
 * 触屏（iPad Safari）会把 :hover 粘在最后点过的那个键上：
 * 切到下一题之后那个键还抬着、还亮着，看起来就像「被按下去没弹起」。
 * 用 hover/pointer 媒体查询把整套悬停样式隔离掉，触屏只保留 :active。
 */
@media (hover: hover) and (pointer: fine) {
  .grid-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 18px rgba(28, 176, 246, 0.2);
  }

  .bnBack:hover:not(:disabled) {
    background-color: #ecf5ff !important;
    border-color: #c6e2ff !important;
    color: #409eff !important;
  }

  .zero-btn:hover:not(:disabled) {
    background-color: #d9ecff !important;
  }

  .confirm-btn:hover:not(:disabled) {
    background-color: #45b05c !important;
  }
}

.display-area {
  margin-top: 16px;
}

.display-label {
  font-size: 20px;
  color: #606266;
  margin-right: 8px;
}

.display-value {
  font-size: 32px;
  font-weight: bold;
  color: #409eff;
}

@media (max-width: 768px) {
  .keypad-shell {
    padding: 12px;
  }

  .grid-btn {
    height: 60px !important;
    font-size: 24px !important;
  }

  .display-value {
    font-size: 28px;
  }
}

@media (max-width: 480px) {
  .grid-container {
    gap: 10px;
  }

  .grid-btn {
    height: 56px !important;
    font-size: 22px !important;
  }

  .display-value {
    font-size: 26px;
  }
}

@media (max-width: 360px) {
  .grid-btn {
    height: 52px !important;
    font-size: 20px !important;
  }
}

/* ── Short viewport height ── */
@media (max-height: 800px) {
  .grid-container {
    gap: 8px;
    margin-bottom: 8px;
  }
  .grid-btn {
    height: 52px !important;
    font-size: 22px !important;
  }
  .keypad-shell {
    padding: 12px;
  }
}

@media (max-height: 600px) {
  .grid-container {
    gap: 5px;
    margin-bottom: 4px;
  }
  .grid-btn {
    height: 40px !important;
    font-size: 18px !important;
  }
  .keypad-shell {
    padding: 6px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .grid-btn {
    transition: none;
    transform: none !important;
  }
}
</style>
