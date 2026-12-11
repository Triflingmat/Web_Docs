import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

export const useFeedback = defineStore('feedback', () => {
  const notice = shallowRef<{ id: number; message: string; kind: 'success' | 'error'; container?: HTMLElement }>()
  let sequence = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function dismiss(id?: number) {
    if (id !== undefined && notice.value?.id !== id) return
    clearTimeout(timer)
    notice.value = undefined
  }

  function success(message: string) {
    clearTimeout(timer)
    const id = ++sequence
    notice.value = { id, message, kind: 'success' }
    timer = setTimeout(() => dismiss(id), 4500)
  }

  function error(message: string, container?: HTMLElement) {
    clearTimeout(timer)
    const id = ++sequence
    notice.value = { id, message, kind: 'error', container }
    if (!container) timer = setTimeout(() => dismiss(id), 8000)
    return id
  }

  return { notice, success, error, dismiss }
})
