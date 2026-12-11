<script setup lang="ts">
import { Download, MoreHorizontal, Pencil, Eye, EyeOff, Trash2 } from '@lucide/vue'
import { onBeforeUnmount, ref } from 'vue'
import type { ManagedResource, ResourceAction } from '../api/types'
import UiButton from './UiButton.vue'

const props = defineProps<{ resource: ManagedResource; label: string; visible: boolean; exportBusy?: boolean }>()
const emit = defineEmits<{ choose: [action: ResourceAction]; export: [] }>()
const menu = ref<HTMLDetailsElement>()
const trigger = ref<HTMLElement>()
const opened = ref(false)

function close(focus = false) {
  if (!menu.value?.open) return
  menu.value.open = false
  opened.value = false
  if (focus) trigger.value?.focus()
}
function outside(event: PointerEvent) {
  if (menu.value && !menu.value.contains(event.target as Node)) close()
}
function toggle() {
  opened.value = !!menu.value?.open
  if (opened.value) document.addEventListener('pointerdown', outside)
  else document.removeEventListener('pointerdown', outside)
}
function choose(action: ResourceAction) {
  close(true)
  emit('choose', action)
}
function download() {
  close(true)
  emit('export')
}
onBeforeUnmount(() => document.removeEventListener('pointerdown', outside))
</script>

<template>
  <details ref="menu" name="manage-actions" class="header-menu manage-menu" @toggle="toggle" @keydown.esc.stop="close(true)">
    <summary ref="trigger" class="icon-button" :aria-label="label"><MoreHorizontal :size="20" /></summary>
    <div class="popover" :inert="!opened">
      <UiButton v-if="props.resource === 'directories'" type="button" @click="choose('rename')"><Pencil :size="16" />编辑目录</UiButton>
      <UiButton v-else type="button" :disabled="exportBusy" @click="download"><Download :size="16" />导出文档</UiButton>
      <UiButton type="button" @click="choose('visibility')">
        <component :is="visible ? EyeOff : Eye" :size="16" />{{ visible ? '从阅读端隐藏' : '在阅读端显示' }}
      </UiButton>
      <UiButton type="button" class="danger-text" @click="choose('delete')"><Trash2 :size="16" />{{ resource === 'directories' ? '删除目录' : '删除文档' }}</UiButton>
    </div>
  </details>
</template>
