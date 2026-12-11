import { createApp, h } from 'vue'
import { createPinia } from 'pinia'
import { StyleProvider } from 'ant-design-vue'
import './style.css'
import App from './App.vue'
import { router } from './router'
import { controlStyles } from './lib/antdv'
import { useTheme } from './stores/preferences'

const app = createApp({
  render: () => h(StyleProvider, { transformers: controlStyles }, () => h(App)),
}).use(createPinia())
useTheme()
app.use(router)
void router.isReady().then(() => app.mount('#app'))
