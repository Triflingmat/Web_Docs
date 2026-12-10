import { defineStore } from 'pinia'
import { ref, watchEffect } from 'vue'

export const demoAccount = { username: 'demo', password: 'demo1234' }

export const useSession = defineStore('session', () => {
  const active = ref(sessionStorage.getItem('web-doc-demo') === 'active')
  function signIn(username: string, password: string) {
    if (username !== demoAccount.username || password !== demoAccount.password) return false
    sessionStorage.setItem('web-doc-demo', 'active')
    active.value = true
    return true
  }
  function signOut() {
    sessionStorage.removeItem('web-doc-demo')
    active.value = false
  }
  return { active, signIn, signOut }
})

export const themes = [{ id: 'light', label: '浅色' }, { id: 'dark', label: '深色' }, { id: 'system', label: '跟随系统' }] as const
type Theme = typeof themes[number]['id']

export const useTheme = defineStore('theme', () => {
  const stored = localStorage.getItem('web-doc-theme')
  const theme = ref<Theme>(stored === 'dark' || stored === 'light' ? stored : 'system')
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const dark = ref(media.matches)
  media.addEventListener('change', event => { dark.value = event.matches })
  watchEffect(() => {
    document.documentElement.dataset.theme = theme.value === 'system' ? (dark.value ? 'dark' : 'light') : theme.value
  }, { flush: 'sync' })
  function setTheme(value: Theme) {
    theme.value = value
    localStorage.setItem('web-doc-theme', value)
  }
  return { theme, setTheme }
})
