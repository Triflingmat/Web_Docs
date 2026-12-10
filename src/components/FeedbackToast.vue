<script setup lang="ts">
import { Check, X } from '@lucide/vue'
import { useFeedback } from '../stores/feedback'

const feedback = useFeedback()
</script>

<template>
  <div class="feedback-announcement" role="status" aria-atomic="true"><span v-if="feedback.notice" :key="feedback.notice.id">{{ feedback.notice.message }}</span></div>
  <Transition name="feedback">
    <div v-if="feedback.notice" class="feedback-toast">
      <span class="feedback-mark" aria-hidden="true"><Check :size="15" /></span>
      <span aria-hidden="true">{{ feedback.notice.message }}</span>
      <button type="button" class="icon-button" aria-label="关闭成功提示" @click="feedback.dismiss"><X :size="17" /></button>
    </div>
  </Transition>
</template>
