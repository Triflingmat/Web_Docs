<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowUpRight, ChevronRight, Eye, History, Pencil, Save, Upload } from '@lucide/vue'
import AppDialog from './AppDialog.vue'
import DialogTransition from './DialogTransition.vue'
import MarkdownBody from './MarkdownBody.vue'
import MarkdownEditor from './MarkdownEditor.vue'
import { useDraft } from '../composables/useDraft'
import { currentVersion, documentStatus } from '../lib/library'
import type { DocumentRecord } from '../lib/library'

const props = defineProps<{ doc: DocumentRecord }>()
const { title, markdown, composing, saving, publishing, status, error, conflict, save, useLatest, publish } = useDraft(props.doc)
const pane = ref<'edit' | 'preview'>('edit')
const publishOpen = ref(false)
const compareOpen = ref(false)
const note = ref('')
const resultMessage = ref('')
const publishError = ref('')
const version = computed(() => currentVersion(props.doc))

function openPublish() {
  note.value = ''
  publishError.value = ''
  publishOpen.value = true
}
async function submit() {
  publishError.value = ''
  const existing = version.value?.number
  try {
    const result = await publish(note.value)
    if (result) {
      publishOpen.value = false
      resultMessage.value = result.number === existing ? `正文与当前发布版一致（V${result.number}）。` : `已发布 V${result.number}。`
    } else if (conflict.value) {
      publishOpen.value = false
    } else {
      publishError.value = error.value || '请先完成输入并成功保存草稿。'
    }
  } catch { publishError.value = '发布失败，请重试。草稿仍可继续编辑。' }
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
    <header class="page-heading"><div><h1>编辑文档</h1><div class="editor-meta"><span class="tag" :class="{ 'tag-accent': documentStatus(doc) !== '已发布' }">{{ documentStatus(doc) }}</span><span role="status">{{ status }}</span></div></div>
      <div class="action-row">
        <RouterLink class="button" :to="{ name: 'history', params: { id: doc.id } }"><History :size="17" />版本历史</RouterLink>
        <button class="button" :disabled="saving || publishing || !!conflict" @click="save"><Save :size="16" />{{ error ? '重试保存' : '保存草稿' }}</button>
        <button class="button primary" :disabled="publishing || !!conflict" @click="openPublish"><Upload :size="16" />发布</button>
      </div>
    </header>
    <div v-if="resultMessage" class="notice" role="status">{{ resultMessage }} <RouterLink class="text-button" :to="{ name: 'read', params: { id: doc.id } }">查看发布版 <ArrowUpRight :size="15" /></RouterLink></div>
    <div v-if="conflict" class="notice conflict-notice"><p role="alert">此草稿已在其他标签页中更新。自动保存已暂停，当前输入已保留。</p>
      <div class="action-row"><button class="button" @click="compareOpen = true">对照最新草稿</button><button class="button" @click="reloadDraft">重新加载草稿</button><button class="button primary" @click="saveMerged">保存合并内容</button></div>
    </div>
    <label class="field editor-title">文档标题<input v-model="title" :disabled="publishing" required :aria-invalid="!!error && !title.trim()" aria-describedby="draft-error" @compositionstart="composing = true" @compositionend="composing = false"></label>
    <p v-if="error" id="draft-error" class="error" role="alert">{{ error }}</p>
    <div class="editor-tabs" aria-label="切换编辑区域">
      <button class="button" :aria-pressed="pane === 'edit'" @click="pane = 'edit'"><Pencil :size="15" />编辑</button>
      <button class="button" :aria-pressed="pane === 'preview'" @click="pane = 'preview'"><Eye :size="16" />预览</button>
    </div>
    <div class="editor-grid" :data-pane="pane">
      <section class="editor-pane"><h2><Pencil :size="15" /> Markdown</h2><MarkdownEditor v-model="markdown" :disabled="publishing" @composing="composing = $event" /></section>
      <section class="preview-pane"><h2><Eye :size="16" /> 实时预览</h2><div class="preview-body">
        <MarkdownBody v-if="markdown.trim()" :source="markdown" /><p v-else class="muted">输入 Markdown 后，这里会显示预览。</p>
      </div></section>
    </div>
    <DialogTransition>
      <AppDialog v-if="publishOpen" v-slot="{ dismiss }" title="发布文档" description="发布后，此版本会出现在阅读目录和搜索结果中。" :dismissible="!publishing" @close="publishOpen = false">
        <form class="dialog-form stack" @submit.prevent="submit">
          <label class="field">发布说明（可选）<textarea v-model="note" data-autofocus rows="3" :disabled="publishing" placeholder="简要描述这次更新"></textarea></label>
          <p v-if="publishError" class="error" role="alert">{{ publishError }}</p>
          <div class="dialog-actions"><button class="button" type="button" :disabled="publishing" @click="dismiss">取消</button><button class="button primary" :disabled="publishing">{{ publishing ? '正在发布…' : '确认发布' }}</button></div>
        </form>
      </AppDialog>
    </DialogTransition>
    <DialogTransition>
      <AppDialog v-if="compareOpen && conflict" v-slot="{ dismiss }" title="其他标签页的最新草稿" description="对照下面的标题和正文，在编辑器中手动合并后保存。" @close="compareOpen = false">
        <div class="dialog-form"><strong>{{ conflict.draft.title }}</strong><pre class="conflict-copy">{{ conflict.draft.markdown }}</pre><button class="button" @click="dismiss">返回编辑</button></div>
      </AppDialog>
    </DialogTransition>
  </div>
</template>
