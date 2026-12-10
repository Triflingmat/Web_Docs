import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import { router } from './router'
import { useTheme } from './stores/preferences'

const app = createApp(App).use(createPinia())
useTheme()
app.use(router)
void router.isReady().then(() => app.mount('#app'))
