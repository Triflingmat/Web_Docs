<script setup lang="ts">
import { ChevronRight, FileText, Folder, FolderOpen } from '@lucide/vue'
import AnimatedDisclosure from './AnimatedDisclosure.vue'
import type { DirectoryId, Library } from '../lib/library'
import { currentVersion } from '../lib/library'

defineProps<{ data: Library; parent: DirectoryId; expanded: Set<string>; manage: boolean; selected: DirectoryId; activeDocument?: string; depth: number }>()
const emit = defineEmits<{ toggle: [id: string]; navigate: [] }>()
</script>

<template>
  <ul class="tree-list" :class="{ 'tree-nested': depth > 0 }">
    <li v-for="folder in data.directories.filter(item => item.parentId === parent)" :key="folder.id">
      <div class="tree-folder" :class="{ 'tree-selected': manage && selected === folder.id }">
        <button v-if="manage" type="button" class="tree-toggle" :aria-expanded="expanded.has(folder.id)"
          :aria-label="(expanded.has(folder.id) ? '折叠' : '展开') + folder.name" @click="emit('toggle', folder.id)">
          <ChevronRight :size="14" :class="{ rotated: expanded.has(folder.id) }" />
        </button>
        <RouterLink v-if="manage" class="tree-line" :to="{ name: 'manage', query: { folder: folder.id } }" @click="emit('navigate')">
          <component :is="expanded.has(folder.id) ? FolderOpen : Folder" :size="16" /><span>{{ folder.name }}</span>
        </RouterLink>
        <button v-else type="button" class="tree-line tree-folder-button" :aria-expanded="expanded.has(folder.id)" @click="emit('toggle', folder.id)">
          <ChevronRight :size="14" :class="{ rotated: expanded.has(folder.id) }" />
          <component :is="expanded.has(folder.id) ? FolderOpen : Folder" :size="16" /><span>{{ folder.name }}</span>
        </button>
      </div>
      <AnimatedDisclosure :open="expanded.has(folder.id)">
        <DirectoryTree :data="data" :parent="folder.id" :expanded="expanded" :manage="manage"
          :selected="selected" :active-document="activeDocument" :depth="depth + 1" @toggle="emit('toggle', $event)" @navigate="emit('navigate')" />
      </AnimatedDisclosure>
    </li>
    <li v-for="doc in data.documents.filter(item => item.directoryId === parent)" :key="doc.id">
      <RouterLink class="tree-line tree-document" :class="{ 'tree-selected': activeDocument === doc.id }"
        :to="{ name: manage ? 'edit' : 'read', params: { id: doc.id } }" @click="emit('navigate')">
        <FileText :size="15" /><span>{{ manage ? doc.draft.title : currentVersion(doc)?.title }}</span>
      </RouterLink>
    </li>
  </ul>
</template>
