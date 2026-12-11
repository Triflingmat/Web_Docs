<script setup lang="ts">
import { onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import { errorMessage } from '../api/http'
import DraftWorkspace from '../components/DraftWorkspace.vue'
import { notFound, useResource } from '../composables/useResource'
import UiButton from '../components/UiButton.vue'

const id = String(useRoute().params.id)
const { value: doc, loading, error, load } = useResource(signal => api.draft(id, signal))
onMounted(load)
</script>

<template>
  <DraftWorkspace v-if="doc" :doc="doc" />
  <div v-else class="page page-status">
    <p v-if="loading" role="status">正在读取草稿…</p>
    <template v-else-if="notFound(error)"><h1>找不到此草稿</h1><RouterLink to="/manage" class="button primary">返回管理</RouterLink></template>
    <template v-else><h1>无法读取草稿</h1><p role="alert">{{ errorMessage(error, '请稍后重试。') }}</p><UiButton class="button primary" @click="load">重试</UiButton></template>
  </div>
</template>
