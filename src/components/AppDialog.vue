<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { X } from '@lucide/vue'
import UiButton from './UiButton.vue'

const props = withDefaults(defineProps<{ title: string; description?: string; variant?: 'search' | 'drawer' | 'form'; dismissible?: boolean }>(), { dismissible: true })
const emit = defineEmits<{ close: [] }>()
const element = ref<HTMLDialogElement>()
let opener: HTMLElement | null = null

function restoreFocus() {
  if (opener?.isConnected) opener.focus({ preventScroll: true })
}

function dismiss() {
  if (props.dismissible) emit('close')
}

onMounted(async () => {
  opener = document.activeElement as HTMLElement | null
  element.value?.showModal()
  await nextTick()
  element.value?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
})
onBeforeUnmount(() => {
  if (!element.value?.open) return
  element.value.close()
  element.value.inert = true
  restoreFocus()
})
</script>

<template>
  <dialog ref="element" class="dialog" :class="variant === 'form' ? 'dialog-wide' : variant && 'dialog-' + variant" :aria-label="title"
    @cancel.prevent="dismiss" @click.self="dismiss">
    <div class="dialog-content">
      <header class="dialog-header">
        <div><h2>{{ title }}</h2><p v-if="description">{{ description }}</p></div>
        <UiButton type="button" class="icon-button" aria-label="关闭" :disabled="!dismissible" @click="dismiss"><X :size="19" /></UiButton>
      </header>
      <slot :dismiss="dismiss" />
    </div>
  </dialog>
</template>
