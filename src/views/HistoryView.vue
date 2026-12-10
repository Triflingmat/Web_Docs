<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeft, ChevronRight, Clock3, RotateCcw } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import AppDialog from '../components/AppDialog.vue'
import DialogTransition from '../components/DialogTransition.vue'
import MarkdownBody from '../components/MarkdownBody.vue'
import type { Version } from '../lib/library'
import { formatDate } from '../lib/library'
import { useLibrary } from '../stores/library'

const library = useLibrary()
const route = useRoute()
const router = useRouter()
const doc = computed(() => library.data.documents.find(item => item.id === route.params.id))
const editPath = computed(() => ({ name: 'edit', params: { id: route.params.id } }))
const number = ref<number>()
const page = ref(0)
const size = 10
const versions = computed(() => doc.value?.versions ?? [])
const rows = computed(() => versions.value.slice(page.value * size, (page.value + 1) * size))
const selected = computed(() => versions.value.find(version => version.number === number.value) ?? versions.value[0])
const confirmation = ref<{ version: Version; revision: number }>()
const busy = ref(false)
const error = ref('')
const restoreError = ref('')

async function prepare() {
  const version = selected.value
  if (!doc.value || !version || busy.value) return
  busy.value = true
  error.value = ''
  restoreError.value = ''
  try {
    await library.refresh()
    if (doc.value) confirmation.value = { version, revision: doc.value.revision }
  } catch { error.value = '无法读取最新草稿，请重试。' }
  finally { busy.value = false }
}
async function restore() {
  if (!doc.value || !confirmation.value || busy.value) return
  const { revision, version } = confirmation.value
  restoreError.value = ''
  busy.value = true
  try {
    await library.save(doc.value.id, revision, { title: version.title, markdown: version.markdown })
    confirmation.value = undefined
    await router.push(editPath.value)
  } catch (cause) {
    restoreError.value = cause instanceof Error ? cause.message + ' 请关闭窗口后重新发起恢复。' : '恢复失败，请重试。'
  } finally { busy.value = false }
}
</script>

<template>
  <div v-if="doc" class="page history-page">
    <nav class="breadcrumbs" aria-label="当前位置"><RouterLink to="/manage">管理</RouterLink><ChevronRight :size="13" /><RouterLink :to="editPath">{{ doc.draft.title }}</RouterLink><ChevronRight :size="13" /><strong>版本历史</strong></nav>
    <header class="page-heading"><div><h1>版本历史</h1><p>{{ doc.draft.title }} · {{ versions.length }} 个发布版本</p></div><RouterLink :to="editPath" class="button"><ArrowLeft :size="16" />返回编辑</RouterLink></header>
    <div v-if="selected" class="history-grid">
      <section class="version-list" aria-label="发布版本">
        <button v-for="version in rows" :key="version.number" class="version-row" :aria-pressed="selected.number === version.number" @click="number = version.number">
          <strong>V{{ version.number }}</strong><time :datetime="version.publishedAt">{{ formatDate(version.publishedAt) }}</time><span>{{ version.note || '无发布说明' }}</span>
        </button>
        <div v-if="versions.length > size" class="pagination"><button class="button" :disabled="page === 0" @click="page--; number = rows[0]?.number">上一页</button><span>{{ page + 1 }} / {{ Math.ceil(versions.length / size) }}</span><button class="button" :disabled="(page + 1) * size >= versions.length" @click="page++; number = rows[0]?.number">下一页</button></div>
      </section>
      <section class="version-preview">
        <div class="version-header"><div><span class="tag">V{{ selected.number }}</span><h2>{{ selected.title }}</h2><p>只读预览 · {{ new Date(selected.publishedAt).toLocaleString('zh-CN') }}</p></div><button class="button primary" :disabled="busy" @click="prepare"><RotateCcw :size="16" />恢复为草稿</button></div>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <div :key="selected.number" class="version-body">
          <MarkdownBody v-if="selected.markdown.trim()" :source="selected.markdown" />
          <p v-else class="muted">此版本暂无正文。</p>
        </div>
      </section>
    </div>
    <section v-else class="empty-state"><Clock3 :size="26" /><h2>暂无发布版本</h2><p>发布文档后，可以在这里查看并恢复历史版本。</p></section>
    <DialogTransition>
      <AppDialog v-if="confirmation" v-slot="{ dismiss }" :title="'恢复 V' + confirmation.version.number + ' 为草稿？'" description="此操作会覆盖当前草稿。阅读页继续显示当前发布版本，直到你再次发布。" :dismissible="!busy" @close="confirmation = undefined">
        <div class="dialog-form"><p v-if="restoreError" class="error" role="alert">{{ restoreError }}</p><div class="dialog-actions"><button class="button" data-autofocus :disabled="busy" @click="dismiss">取消</button><button class="button primary" :disabled="busy || !!restoreError" @click="restore">{{ busy ? '正在恢复…' : '确认恢复' }}</button></div></div>
      </AppDialog>
    </DialogTransition>
  </div>
  <div v-else class="page page-status"><h1>找不到此文档</h1><RouterLink to="/manage" class="button primary">返回管理</RouterLink></div>
</template>
