<script setup lang="ts">
import { ChevronDown, ChevronRight } from '@lucide/vue'
import { TreeSelect } from 'ant-design-vue'
import { computed, h, ref, watch } from 'vue'
import type { Directory, DirectoryId } from '../api/types'
import { directoryPath } from '../lib/library'

interface DirectoryOption {
  value: string
  title: string
  label: string
  children?: DirectoryOption[]
}

const props = defineProps<{ id: string; directories: Directory[]; disabled?: boolean; excludedDirectoryId?: string }>()
const value = defineModel<DirectoryId>({ required: true })
const host = ref<HTMLElement>()
const popupHost = ref<HTMLElement>()
const open = ref(false)
const listHeight = ref(320)
const dropdownAlign = { overflow: { adjustX: false, adjustY: false } }
const dropdownStyle = { width: '100%', minWidth: 0 }
const treeData = computed(() => {
  const childrenByParent = new Map<DirectoryId, Directory[]>()
  for (const folder of props.directories) {
    const siblings = childrenByParent.get(folder.parentId)
    if (siblings) siblings.push(folder)
    else childrenByParent.set(folder.parentId, [folder])
  }
  function children(parent: DirectoryId, prefix: string): DirectoryOption[] {
    return (childrenByParent.get(parent) ?? [])
      .filter(folder => folder.id !== props.excludedDirectoryId)
      .map(folder => {
        const label = prefix + folder.name
        return { value: folder.id, title: folder.name, label, children: children(folder.id, label + ' / ') }
      })
  }
  return [{ value: '', title: '根目录', label: '根目录', children: children(null, '') }]
})
const expanded = ref<(string | number)[]>(['', ...directoryPath(props.directories, value.value).slice(0, -1).map(folder => folder.id)])

function popupContainer() { return popupHost.value! }

watch(open, (visible, _, onCleanup) => {
  const control = host.value
  const dialog = control?.closest('[role="dialog"]')
  if (!visible || !control || !dialog) return

  const updateListHeight = () => {
    const spaceBelow = window.innerHeight - control.getBoundingClientRect().bottom
    // Leave space for the popup gap, border, padding and shadow.
    listHeight.value = Math.max(1, Math.floor(Math.min(320, window.innerHeight * .5, spaceBelow - 20)))
  }

  updateListHeight()
  const observer = new ResizeObserver(updateListHeight)
  observer.observe(dialog)
  observer.observe(control)
  dialog.addEventListener('scroll', updateListHeight, { passive: true })
  window.addEventListener('resize', updateListHeight, { passive: true })
  onCleanup(() => {
    observer.disconnect()
    dialog.removeEventListener('scroll', updateListHeight)
    window.removeEventListener('resize', updateListHeight)
  })
})

function switcherIcon(node: { isLeaf?: boolean; expanded?: boolean }) {
  return node.isLeaf ? null : h(ChevronRight, { size: 15, class: { rotated: node.expanded }, 'aria-hidden': true })
}

function keyboard(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    event.stopPropagation()
    open.value = false
  } else if (!open.value && (event.key === ' ' || event.key === 'ArrowDown')) {
    event.preventDefault()
    event.stopPropagation()
    open.value = true
  }
}
</script>

<template>
  <div ref="host" class="directory-select-wrap" @keydown.capture="keyboard">
    <TreeSelect :id="id" class="directory-select" popup-class-name="directory-picker" transition-name="directory-picker-motion"
      :value="value ?? ''" :tree-data="treeData" tree-node-label-prop="label" :tree-expanded-keys="expanded" :open="open" :show-search="false"
      :virtual="false" :get-popup-container="popupContainer" placement="bottomLeft" :dropdown-align="dropdownAlign"
      :dropdown-match-select-width="false" :dropdown-style="dropdownStyle"
      :list-height="listHeight" :disabled="disabled" :switcher-icon="switcherIcon"
      @update:value="value = $event || null" @update:tree-expanded-keys="expanded = $event"
      @dropdown-visible-change="open = $event">
      <template #suffixIcon><ChevronDown :size="16" aria-hidden="true" /></template>
    </TreeSelect>
    <div ref="popupHost" class="directory-picker-anchor"></div>
  </div>
</template>
