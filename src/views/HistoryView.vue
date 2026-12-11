<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowLeft, ChevronRight, Clock3, Download, RotateCcw } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { ApiError, errorMessage } from '../api/http'
import type { VersionDetail } from '../api/types'
import AppDialog from '../components/AppDialog.vue'
import DialogTransition from '../components/DialogTransition.vue'
import MarkdownBody from '../components/MarkdownBody.vue'
import { notFound, useResource } from '../composables/useResource'
import { downloadMarkdown } from '../lib/download'
import { formatDate, sameContent } from '../lib/library'
import { useFeedback } from '../stores/feedback'
import { useLibrary } from '../stores/library'
import { Tag } from 'ant-design-vue'
import UiButton from '../components/UiButton.vue'

const id = String(useRoute().params.id)
const router = useRouter()
const library = useLibrary()
const feedback = useFeedback()
const editPath = { name: 'edit', params: { id } }
const page = ref(1)
const size = 10
const number = ref<number>()
const { value: doc, loading: loadingDoc, error: docError, load: loadDoc } = useResource(signal => api.draft(id, signal))
const { value: versions, loading: loadingList, error: listError, load: loadList } = useResource(signal => api.versions(id, page.value, size, signal))
const { value: detail, loading: loadingDetail, error: detailError, load: loadDetail } = useResource(signal => api.version(id, number.value!, signal))
const rows = computed(() => versions.value?.items ?? [])
const selected = computed(() => rows.value.find(version => version.versionNo === number.value))
const confirmation = ref<{ version: VersionDetail; revision: number }>()
const busy = ref(false)
const exporting = ref(false)
const error = ref('')
const restoreError = ref('')

onMounted(() => { void loadDoc(); void loadList() })
watch(page, loadList)
watch(rows, items => { number.value = items[0]?.versionNo })
watch(number, next => {
  error.value = ''
  if (next !== undefined) void loadDetail()
})

async function exportSelected() {
  const version = selected.value
  if (!version || exporting.value) return
  exporting.value = true
  try {
    downloadMarkdown(await api.exportVersion(id, version.versionNo), version.title, version.versionNo)
    feedback.success('V' + version.versionNo + ' Markdown 下载已开始')
  } catch (cause) {
    const unsupported = cause instanceof ApiError && ([405, 501].includes(cause.status) ||
      (cause.status === 404 && ['HTTP_ERROR', 'NOT_FOUND'].includes(cause.code)))
    feedback.error(unsupported ? '当前后端尚未提供历史版本导出接口。' : errorMessage(cause, '无法导出此版本，请重试。'))
  } finally {
    exporting.value = false
  }
}

async function prepare() {
  if (!detail.value || busy.value) return
  const version = detail.value
  busy.value = true
  error.value = ''
  restoreError.value = ''
  try {
    const draft = await api.draft(id)
    confirmation.value = { version, revision: draft.draftRevision }
  } catch (cause) { error.value = errorMessage(cause, '无法读取最新草稿，请重试。') }
  finally { busy.value = false }
}

async function restore() {
  if (!confirmation.value || busy.value) return
  const { revision, version } = confirmation.value
  restoreError.value = ''
  busy.value = true
  try {
    const draft = await api.restore(id, version.versionNo, revision).catch(async (cause: unknown) => {
      if (!(cause instanceof ApiError) || !cause.uncertain) throw cause
      const latest = await api.draft(id).catch(() => undefined)
      if (latest && sameContent(latest, version)) return latest
      throw cause
    })
    library.updateDraft(draft)
    confirmation.value = undefined
    feedback.success('历史版本已恢复为草稿')
    await router.push(editPath)
  } catch (cause) {
    restoreError.value = errorMessage(cause, '恢复失败。') + ' 请关闭窗口并重新获取最新草稿后重试。'
  } finally { busy.value = false }
}
</script>

<template>
  <div v-if="doc" class="page history-page">
    <nav class="breadcrumbs" aria-label="当前位置"><RouterLink to="/manage">管理</RouterLink><ChevronRight :size="13" /><RouterLink :to="editPath">{{ doc.title }}</RouterLink><ChevronRight :size="13" /><strong>版本历史</strong></nav>
    <header class="page-heading"><div><h1>版本历史</h1><p>{{ doc.title }}<template v-if="versions"> · {{ versions.total }} 个发布版本</template></p></div><RouterLink :to="editPath" class="button"><ArrowLeft :size="16" />返回编辑</RouterLink></header>
    <p v-if="loadingList" role="status">正在读取版本列表…</p>
    <div v-else-if="listError"><p class="error" role="alert">{{ errorMessage(listError, '无法读取版本列表。') }}</p><UiButton class="button" @click="loadList">重试</UiButton></div>
    <div v-else-if="versions && rows.length" class="history-grid">
      <section class="version-list" aria-label="发布版本">
        <UiButton v-for="version in rows" :key="version.versionNo" class="version-row" :aria-pressed="number === version.versionNo" :disabled="busy" @click="number = version.versionNo">
          <strong>V{{ version.versionNo }}</strong><time :datetime="version.publishedAt">{{ formatDate(version.publishedAt) }}</time><span>{{ version.changeNote || '无发布说明' }}</span>
        </UiButton>
        <div v-if="versions.total > size" class="pagination"><UiButton class="button" :disabled="page === 1 || busy" @click="page--">上一页</UiButton><span>{{ page }} / {{ Math.ceil(versions.total / size) }}</span><UiButton class="button" :disabled="page * size >= versions.total || busy" @click="page++">下一页</UiButton></div>
      </section>
      <section v-if="selected" class="version-preview">
        <div class="version-header">
          <div><Tag class="tag">V{{ selected.versionNo }}</Tag><h2>{{ selected.title }}</h2><p>只读预览 · {{ new Date(selected.publishedAt).toLocaleString('zh-CN') }}</p></div>
          <div class="action-row">
            <UiButton class="button" :disabled="busy || exporting" @click="exportSelected"><Download :size="16" />{{ exporting ? '正在导出…' : '导出此版本' }}</UiButton>
            <UiButton class="button primary" :disabled="busy || !detail" @click="prepare"><RotateCcw :size="16" />恢复为草稿</UiButton>
          </div>
        </div>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <p v-if="loadingDetail" role="status">正在读取历史正文…</p>
        <div v-else-if="detailError"><p class="error" role="alert">{{ errorMessage(detailError, '无法读取版本详情。') }}</p><UiButton class="button" @click="loadDetail">重试</UiButton></div>
        <div v-else-if="detail" :key="detail.versionNo" class="version-body">
          <MarkdownBody v-if="detail.markdown.trim()" :source="detail.markdown" />
          <p v-else class="muted">此版本暂无正文。</p>
        </div>
      </section>
    </div>
    <section v-else class="empty-state"><Clock3 :size="26" /><h2>暂无发布版本</h2><p>发布文档后，可以在这里查看并恢复历史版本。</p></section>
    <DialogTransition>
      <AppDialog v-if="confirmation" v-slot="{ dismiss }" :title="'恢复 V' + confirmation.version.versionNo + ' 为草稿？'" description="此操作会覆盖当前草稿。阅读页继续显示当前发布版本，直到你再次发布。" :dismissible="!busy" @close="confirmation = undefined">
        <div class="dialog-form"><p v-if="restoreError" class="error" role="alert">{{ restoreError }}</p><div class="dialog-actions"><UiButton class="button" data-autofocus :disabled="busy" @click="dismiss">取消</UiButton><UiButton class="button primary" :disabled="busy || !!restoreError" @click="restore">{{ busy ? '正在恢复…' : '确认恢复' }}</UiButton></div></div>
      </AppDialog>
    </DialogTransition>
  </div>
  <div v-else class="page page-status">
    <p v-if="loadingDoc" role="status">正在读取文档…</p>
    <template v-else-if="notFound(docError)"><h1>找不到此文档</h1><RouterLink to="/manage" class="button primary">返回管理</RouterLink></template>
    <template v-else><h1>无法读取文档</h1><p role="alert">{{ errorMessage(docError, '请稍后重试。') }}</p><UiButton class="button primary" @click="loadDoc">重试</UiButton></template>
  </div>
</template>
