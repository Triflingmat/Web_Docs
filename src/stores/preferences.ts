import { defineStore } from 'pinia'
import { ref, watchEffect } from 'vue'

type Theme = 'light' | 'dark'

export const useTheme = defineStore('theme', () => {
  const stored = localStorage.getItem('web-doc-theme')
  const theme = ref<Theme>(stored === 'dark' ? 'dark' : 'light')
  watchEffect(() => {
    document.documentElement.dataset.theme = theme.value
  }, { flush: 'sync' })
  function toggleTheme() {
    theme.value = theme.value === 'light' ? 'dark' : 'light'
    localStorage.setItem('web-doc-theme', theme.value)
  }
  return { theme, toggleTheme }
})
