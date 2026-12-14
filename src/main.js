import { createApp } from 'vue'
import { createPinia } from "pinia"
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import "./styles/tailwind.css";
import "./styles/shared.scss";
import 'element-plus/dist/index.css'
// 必须排在 element-plus 之后：点击态/焦点态要覆盖它的 `.el-button:focus` 规则
import "./styles/interaction-states.scss";
// 儿童端视口锁：必须在状态样式之后，用媒体/交互规则覆盖默认行为
import "./styles/viewport-lock.scss";
import ElementPlus from 'element-plus'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'

import App from './App.vue'
import { router } from './router';
import { installViewportLock, unlockViewport } from './ui/viewportLock'
import { installButtonFeedback } from './utils/ui/buttonFeedback'

// `/?zoom=1` 是家长/低视力用户的逃生口，恢复普通网页缩放。
const params = new URLSearchParams(window.location.search)
if (params.get('zoom') === '1') unlockViewport()
else installViewportLock()

// 所有按钮统一音效 + 指针点击后释放焦点
installButtonFeedback()

const pinia = createPinia()
const app = createApp(App);

for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}

app.use(pinia)
app.use(ElementPlus, {
  locale: zhCn,
})
app.use(router)
app.mount('#app');
