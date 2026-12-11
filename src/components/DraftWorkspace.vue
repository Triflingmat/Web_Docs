<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowUpRight, ChevronRight, Eye, History, Pencil, Save, Upload } from '@lucide/vue'
import AppDialog from './AppDialog.vue'
import DialogTransition from './DialogTransition.vue'
import MarkdownBody from './MarkdownBody.vue'
import MarkdownEditor from './MarkdownEditor.vue'
import { errorMessage } from '../api/http'
import type { DraftDocument } from '../api/types'
import { useDraft } from '../composables/useDraft'
import { directoryPath, documentStatus } from '../lib/library'
import { useFeedback } from '../stores/feedback'
import { useLibrary } from '../stores/library'
import { useSession } from '../stores/session'
import { Input, Tag, Textarea } from 'ant-design-vue'
import UiButton from './UiButton.vue'

const props = defineProps<{ doc: DraftDocument }>()
const { title, markdown, server, composing, saving, publishing, status, error, blocked, conflict, conflictPending, checkingConflict,
  recoveringPublication, loadConflict, saveManually, useLatest, publish } = useDraft(props.doc)
const session = useSession()
const feedback = useFeedback()
const library = useLibrary()
const pane = ref<'edit' | 'preview'>('edit')
const publishOpen = ref(false)
const compareOpen = ref(false)
const note = ref('')
const publishedVersion = ref<number>()
const publishError = ref('')
const canPublish = computed(() => session.active && !publishing.value && !conflict.value && !conflictPending.value)
const visibleInRead = computed(() => {
  const tree = library.trees.manage
  const summary = tree.documents.find(item => item.id === props.doc.id)
  return summary?.visibleInRead !== false && directoryPath(tree.directories, props.doc.directoryId).every(folder => folder.visibleInRead !== false)
})

function openPublish() {
  note.value = ''
  publishError.value = ''
  publishOpen.value = true
}
async function submit() {
  publishError.value = ''
  try {
    const result = await publish(note.value)
    if (result) {
      publishOpen.value = false
      publishedVersion.value = result.version.versionNo
      feedback.success(result.created ? `文档发布成功 · V${publishedVersion.value}` : `当前已是发布版 V${publishedVersion.value}`)
    } else if (!session.active || conflict.value || conflictPending.value) {
      publishOpen.value = false
    } else {
      publishError.value = error.value || '请先完成输入并成功保存草稿。'
    }
  } catch (cause) {
    if (!session.active) publishOpen.value = false
    publishError.value = recoveringPublication.value ? '尚未确认发布结果，请重试核对服务器状态。' :
      errorMessage(cause, '发布失败，请重试。草稿仍可继续编辑。')
  }
}
async function reloadDraft() {
  if (!window.confirm('确定用其他标签页的最新草稿替换当前输入吗？')) return
  useLatest(false)
  compareOpen.value = false
}
function saveMerged() {
  if (!window.confirm('确定将当前编辑内容保存为合并后的草稿吗？')) return
  useLatest(true)
  compareOpen.value = false
}
</script>

<template>
  <div class="page editor-page">
    <nav class="breadcrumbs" aria-label="当前位置"><RouterLink to="/manage">管理</RouterLink><ChevronRight :size="13" /><RouterLink :to="{ name: 'manage', query: doc.directoryId ? { folder: doc.directoryId } : {} }">返回所属目录</RouterLink><ChevronRight :size="13" /><strong>编辑文档</strong></nav>
    <header class="page-heading"><div><h1>编辑文档</h1><div class="editor-meta"><Tag class="tag" :class="{ 'tag-accent': server.status !== 'PUBLISHED' }">{{ documentStatus(server.status) }}</Tag><span role="status">{{ status }}</span></div></div>
      <div class="action-row">
        <RouterLink class="button" :to="{ name: 'history', params: { id: doc.id } }"><History :size="17" />版本历史</RouterLink>
        <UiButton class="button" :disabled="saving || publishing || blocked" @click="saveManually"><Save :size="16" />{{ error ? '重试保存' : '保存草稿' }}</UiButton>
        <UiButton class="button primary" :disabled="!canPublish" @click="openPublish"><Upload :size="16" />{{ recoveringPublication ? '核对发布状态' : '发布' }}</UiButton>
      </div>
    </header>
    <div v-if="publishedVersion" class="notice">
      <RouterLink v-if="visibleInRead" class="text-button" :to="{ name: 'read', params: { id: doc.id } }">查看发布版 V{{ publishedVersion }} <ArrowUpRight :size="15" /></RouterLink>
      <span v-else>已发布 V{{ publishedVersion }}，当前在阅读端隐藏。</span>
    </div>
    <div v-if="conflict" class="notice conflict-notice"><p role="alert">此草稿已在其他标签页中更新。自动保存已暂停，当前输入已保留。</p>
      <div class="action-row"><UiButton class="button" @click="compareOpen = true">对照最新草稿</UiButton><UiButton class="button" @click="reloadDraft">重新加载草稿</UiButton><UiButton class="button primary" @click="saveMerged">保存合并内容</UiButton></div>
    </div>
    <div v-else-if="conflictPending" class="notice conflict-notice"><p>发现草稿版本冲突，当前输入已保留。</p><UiButton class="button" :disabled="!session.active || checkingConflict" @click="loadConflict">{{ checkingConflict ? '正在读取…' : '读取最新草稿' }}</UiButton></div>
    <label class="field editor-title">文档标题<Input v-model:value="title" :disabled="publishing" required :aria-invalid="!!error && !title.trim()" aria-describedby="draft-error" @compositionstart="composing = true" @compositionend="composing = false" /></label>
    <p v-if="error" id="draft-error" class="error" role="alert">{{ error }}</p>
    <div class="editor-tabs" aria-label="切换编辑区域">
      <UiButton class="button" :aria-pressed="pane === 'edit'" @click="pane = 'edit'"><Pencil :size="15" />编辑</UiButton>
      <UiButton class="button" :aria-pressed="pane === 'preview'" @click="pane = 'preview'"><Eye :size="16" />预览</UiButton>
    </div>
    <div class="editor-grid" :data-pane="pane">
      <section class="editor-pane"><h2><Pencil :size="15" /> Markdown</h2><MarkdownEditor v-model="markdown" :disabled="publishing" @composing="composing = $event" /></section>
      <section class="preview-pane"><h2><Eye :size="16" /> 实时预览</h2><div class="preview-body">
        <MarkdownBody v-if="markdown.trim()" :source="markdown" /><p v-else class="muted">输入 Markdown 后，这里会显示预览。</p>
      </div></section>
    </div>
    <DialogTransition>
      <AppDialog v-if="publishOpen" v-slot="{ dismiss }" title="发布文档" variant="form" :description="visibleInRead ? '发布后，此版本会出现在阅读目录和搜索结果中。' : '发布会生成新版本，文档在阅读端继续隐藏。'" :dismissible="!publishing" @close="publishOpen = false">
        <form class="dialog-form stack" @submit.prevent="submit">
          <p v-if="recoveringPublication">将核对草稿和最近发布版本。</p>
          <label v-else class="field">发布说明（可选）<Textarea v-model:value="note" data-autofocus :rows="3" :disabled="publishing" placeholder="简要描述这次更新" /></label>
          <p v-if="publishError" class="error" role="alert">{{ publishError }}</p>
          <div class="dialog-actions"><UiButton class="button" type="button" :disabled="publishing" @click="dismiss">取消</UiButton><UiButton type="submit" class="button primary" :disabled="publishing || !session.active">{{ publishing ? '正在处理…' : recoveringPublication ? '核对发布状态' : '确认发布' }}</UiButton></div>
        </form>
      </AppDialog>
    </DialogTransition>
    <DialogTransition>
      <AppDialog v-if="compareOpen && conflict" v-slot="{ dismiss }" title="其他标签页的最新草稿" description="对照下面的标题和正文，在编辑器中手动合并后保存。" @close="compareOpen = false">
        <div class="dialog-form"><strong>{{ conflict.title }}</strong><pre class="conflict-copy">{{ conflict.markdown }}</pre><UiButton class="button" @click="dismiss">返回编辑</UiButton></div>
      </AppDialog>
    </DialogTransition>
  </div>
</template>
