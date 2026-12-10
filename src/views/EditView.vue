<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DraftWorkspace from '../components/DraftWorkspace.vue'
import { useLibrary } from '../stores/library'

const route = useRoute()
const library = useLibrary()
const doc = computed(() => library.data.documents.find(item => item.id === route.params.id))
</script>

<template>
  <DraftWorkspace v-if="doc" :doc="doc" />
  <div v-else class="page page-status"><h1>找不到此草稿</h1><p>请从管理目录选择文档。</p><RouterLink to="/manage" class="button primary">返回管理</RouterLink></div>
</template>
