<script setup lang="ts">
import { Check, CircleAlert, X } from '@lucide/vue'
import { ref, watch } from 'vue'
import { useFeedback } from '../stores/feedback'
import UiButton from './UiButton.vue'

const feedback = useFeedback()
const toast = ref<HTMLElement>()
watch([toast, () => feedback.notice?.container], ([element]) => {
  if (element?.showPopover && !element.matches(':popover-open')) element.showPopover()
}, { flush: 'post' })
</script>

<template>
  <div class="feedback-announcement" role="status" aria-atomic="true">
    <span v-if="feedback.notice?.kind === 'success'" :key="feedback.notice.id">{{ feedback.notice.message }}</span>
  </div>
  <Teleport :to="feedback.notice?.container ?? 'body'">
    <Transition name="feedback">
      <div v-if="feedback.notice" ref="toast" class="feedback-toast" :class="{ 'feedback-error': feedback.notice.kind === 'error' }" popover="manual">
        <span class="feedback-mark" aria-hidden="true"><component :is="feedback.notice.kind === 'error' ? CircleAlert : Check" :size="15" /></span>
        <span v-if="feedback.notice.kind === 'error'" :key="feedback.notice.id" role="alert">{{ feedback.notice.message }}</span>
        <span v-else aria-hidden="true">{{ feedback.notice.message }}</span>
        <UiButton type="button" class="icon-button" :aria-label="feedback.notice.kind === 'error' ? '关闭错误提示' : '关闭成功提示'"
          @click="feedback.dismiss()"><X :size="17" /></UiButton>
      </div>
    </Transition>
  </Teleport>
</template>
