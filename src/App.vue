<template>
  <router-view v-slot="{ Component }">
    <transition>
      <keep-alive>
        <component :is="Component" />
      </keep-alive>
    </transition>
  </router-view>
</template>

<script setup>
import { onMounted } from 'vue'
import { useSnapshotSync } from '@/composables/useSnapshotSync'

/**
 * 应用启动即恢复同步身份并跑一轮全量同步。
 *
 * 之前 init() 只在练习页 / 统计抽屉 / 重置页的 onMounted 里调用：
 *  - 打印页、测试页永远不握手
 *  - 刷新后要等组件挂载才同步，首页挂载顺序还会拖慢它
 * 现在放到 App 根部，任何路由刷新都会走一次 pull → merge → import → push。
 */
onMounted(() => {
  void useSnapshotSync().init()
})
</script>