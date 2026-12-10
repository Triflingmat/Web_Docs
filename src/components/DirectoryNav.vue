<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowUpRight, House } from '@lucide/vue'
import { useRoute } from 'vue-router'
import DirectoryTree from './DirectoryTree.vue'
import { useLibrary } from '../stores/library'
import { directoryPath } from '../lib/library'

const props = defineProps<{ manage: boolean }>()
const emit = defineEmits<{ navigate: [] }>()
const route = useRoute()
const library = useLibrary()
const tree = computed(() => library.trees[props.manage ? 'manage' : 'read'])
const currentDoc = computed(() => tree.value.documents.find(doc => doc.id === route.params.id))
const selected = computed(() => typeof route.query.folder === 'string' ? route.query.folder : currentDoc.value?.directoryId ?? null)
const expanded = ref(new Set<string>())
const firstFolder = computed(() => tree.value.directories.find(folder => !folder.parentId)?.id)
watch(firstFolder, id => { if (id) expanded.value.add(id) }, { immediate: true })
watch([selected, () => tree.value.directories], ([id, directories]) => {
  for (const folder of directoryPath(directories, id)) expanded.value.add(folder.id)
}, { immediate: true })
function toggle(id: string) {
  if (expanded.value.has(id)) expanded.value.delete(id)
  else expanded.value.add(id)
}
</script>

<template>
  <nav class="directory-nav" aria-label="知识库目录">
    <div class="sidebar-section">
      <RouterLink :to="manage ? '/manage' : '/'" class="tree-home"
        :class="{ 'tree-selected': (!manage && route.name === 'home') || (manage && route.name === 'manage' && !selected) }" @click="emit('navigate')">
        <House :size="17" /><span>{{ manage ? '根目录' : '知识库首页' }}</span>
      </RouterLink>
      <div class="sidebar-label"><span>{{ manage ? '管理目录' : '文档目录' }}</span><span class="sidebar-count">{{ tree.directories.length }}</span></div>
      <DirectoryTree :data="tree" :parent="null" :expanded="expanded" :manage="manage" :selected="selected"
        :active-document="currentDoc?.id" :depth="0" @toggle="toggle" @navigate="emit('navigate')" />
      <p v-if="!tree.documents.length && !tree.directories.length" class="directory-empty">目录为空</p>
    </div>
    <div class="sidebar-bottom">
      <RouterLink class="sidebar-link" :to="manage ? '/' : '/manage'" @click="emit('navigate')">
        {{ manage ? '返回阅读区' : '管理知识库' }} <ArrowUpRight :size="15" />
      </RouterLink>
    </div>
  </nav>
</template>
