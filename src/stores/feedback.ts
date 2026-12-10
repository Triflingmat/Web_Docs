import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

export const useFeedback = defineStore('feedback', () => {
  const notice = shallowRef<{ id: number; message: string }>()
  let sequence = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function dismiss() {
    clearTimeout(timer)
    notice.value = undefined
  }

  function success(message: string) {
    clearTimeout(timer)
    notice.value = { id: ++sequence, message }
    timer = setTimeout(dismiss, 4500)
  }

  return { notice, success, dismiss }
})
