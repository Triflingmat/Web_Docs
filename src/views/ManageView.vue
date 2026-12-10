<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, ChevronRight, FilePlus2, FileText, Folder, FolderPlus, Upload } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import AppDialog from '../components/AppDialog.vue'
import DialogTransition from '../components/DialogTransition.vue'
import ManageActions from '../components/ManageActions.vue'
import { api } from '../api'
import { ApiError, errorMessage } from '../api/http'
import type { Directory } from '../api/types'
import { directoryPath, documentStatus } from '../lib/library'
import type { DocumentLink } from '../lib/library'
import { useFeedback } from '../stores/feedback'
import { useLibrary } from '../stores/library'

type ResourceAction = 'rename' | 'visibility' | 'delete'
type Mode = 'folder' | 'document' | 'import' | ResourceAction
type Target = { resource: 'directories'; item: Directory } | { resource: 'documents'; item: DocumentLink }

const library = useLibrary()
const feedback = useFeedback()
const route = useRoute()
const router = useRouter()
const tree = computed(() => library.trees.manage)
const selected = computed(() => tree.value.directories.find(folder => folder.id === route.query.folder))
const location = computed(() => selected.value?.id ?? null)
const folders = computed(() => tree.value.directories.filter(folder => folder.parentId === location.value))
const docs = computed(() => tree.value.documents.filter(doc => doc.directoryId === location.value))
const path = computed(() => directoryPath(tree.value.directories, location.value))
const hiddenByParent = computed(() => path.value.some(folder => folder.visibleInRead === false))
const directoryOptions = computed(() => tree.value.directories.map(folder => ({
  id: folder.id, label: directoryPath(tree.value.directories, folder.id).map(item => item.name).join(' / '),
})).sort((a, b) => a.label.localeCompare(b.label, 'zh-CN')))

const modal = ref<Mode>()
const action = ref<Target>()
const targetDirectory = ref('')
const title = ref('')
const file = ref<File>()
const titleInput = ref<HTMLInputElement>()
const fileInput = ref<HTMLInputElement>()
const error = ref('')
const fileError = ref('')
const submitting = ref(false)

const isConfirm = computed(() => modal.value === 'delete' || modal.value === 'visibility')
const isDirectoryName = computed(() => modal.value === 'folder' || modal.value === 'rename')
const actionName = computed(() => action.value?.resource === 'directories' ? action.value.item.name : action.value?.item.title)
const actionKind = computed(() => action.value?.resource === 'directories' ? '目录' : '文档')
const showing = computed(() => action.value?.item.visibleInRead === false)
const modalTitle = computed(() => ({
  folder: '新建目录',
  document: '新建文档',
  import: '导入 Markdown',
  rename: '编辑目录',
  delete: '删除' + actionKind.value,
  visibility: (showing.value ? '在阅读端显示' : '从阅读端隐藏') + actionKind.value,
})[modal.value ?? 'folder'])
const confirmDescription = computed(() => {
  if (modal.value === 'delete') {
    return actionKind.value === '目录' ? '空目录可以删除，此操作无法撤销。' : '草稿、发布版本和历史记录将一并删除，此操作无法撤销。'
  }
  if (showing.value) return '已有发布版本的内容将在可见的上级目录中显示。'
  return actionKind.value === '目录' ? '此目录及下级内容将从阅读目录和搜索结果中隐藏。' : '此文档将从阅读目录和搜索结果中隐藏。'
})
const submitLabel = computed(() => {
  if (submitting.value) return '正在处理…'
  if (modal.value === 'rename') return '保存名称'
  if (modal.value === 'delete') return '确认删除'
  if (modal.value === 'visibility') return showing.value ? '确认显示' : '确认隐藏'
  return modalTitle.value
})

function open(mode: Mode, resource?: Target) {
  modal.value = mode
  action.value = resource
  targetDirectory.value = location.value ?? ''
  title.value = mode === 'rename' && resource?.resource === 'directories' ? resource.item.name : ''
  error.value = ''
  fileError.value = ''
  file.value = undefined
}
function close() {
  if (!submitting.value) modal.value = undefined
}
function selectFile(event: Event) {
  file.value = (event.target as HTMLInputElement).files?.[0]
  fileError.value = ''
  if (file.value && !/\.md$/i.test(file.value.name)) fileError.value = '请选择扩展名为 .md 的文件。'
  else if (file.value && file.value.size > 512 * 1024) fileError.value = '文件超过 512 KiB，请缩小后重新选择。'
}
function visibilityLabel(visibleInRead?: boolean, draftOnly = false, parentHidden = hiddenByParent.value) {
  if (visibleInRead === false) return '阅读端已隐藏'
  if (parentHidden) return '随上级隐藏'
  return draftOnly ? '发布后可显示' : '允许阅读端显示'
}
function refreshTrees() {
  void Promise.allSettled([library.refresh('manage'), library.refresh('read')])
}
async function applyAction(mode: ResourceAction, target: Target, name: string) {
  if (mode === 'rename' && target.resource === 'directories') {
    const folder = await api.renameDirectory(target.item.id, name)
    library.updateDirectory(folder)
    feedback.success('目录名称已更新')
  } else if (mode === 'visibility') {
    const visibility = await api.updateReadVisibility(target.resource, target.item.id, showing.value)
    library.applyVisibility(target.resource, visibility)
    feedback.success(visibility.visibleInRead ? '已开启阅读端显示' : '已从阅读端隐藏')
  } else if (mode === 'delete') {
    await api.deleteResource(target.resource, target.item.id)
    library.remove(target.resource, target.item.id)
    feedback.success(actionKind.value + '删除成功')
    if (target.resource === 'directories' && route.query.folder === target.item.id) {
      await router.replace({ name: 'manage', query: target.item.parentId ? { folder: target.item.parentId } : {} })
    }
  }
  modal.value = undefined
  refreshTrees()
}
async function submit() {
  const mode = modal.value
  if (!mode || submitting.value) return
  error.value = ''
  const name = title.value.trim()
  if (!name && mode !== 'import' && !isConfirm.value) {
    error.value = '请输入名称。'
    titleInput.value?.focus()
    return
  }
  if (mode === 'import' && (!file.value || fileError.value)) {
    fileError.value ||= '请选择要导入的 Markdown 文件。'
    fileInput.value?.focus()
    return
  }
  submitting.value = true
  try {
    if (mode === 'rename' || mode === 'visibility' || mode === 'delete') {
      if (action.value) await applyAction(mode, action.value, name)
      return
    }
    if (mode === 'folder') {
      const folder = await api.createDirectory(targetDirectory.value || null, name)
      library.updateDirectory(folder)
      void library.refresh('manage').catch(() => {})
      modal.value = undefined
      feedback.success('目录创建成功')
      await router.push({ name: 'manage', query: { folder: folder.id } })
    } else {
      const doc = mode === 'import' && file.value
        ? await api.importDocument(targetDirectory.value || null, name, file.value)
        : await api.createDocument(targetDirectory.value || null, name)
      library.updateDraft(doc)
      void library.refresh('manage').catch(() => {})
      modal.value = undefined
      feedback.success(mode === 'import' ? 'Markdown 导入成功，已创建草稿' : '文档创建成功，已建立草稿')
      await router.push({ name: 'edit', params: { id: doc.id } })
    }
  } catch (cause) {
    if (cause instanceof ApiError && action.value && (
      cause.status === 405 || cause.status === 501 ||
      (cause.status === 404 && !['DIRECTORY_NOT_FOUND', 'DOCUMENT_NOT_FOUND'].includes(cause.code))
    )) {
      error.value = '当前后端尚未提供此接口。接口接入后即可保存该操作。'
    } else if (cause instanceof ApiError && cause.uncertain) {
      const refreshed = await library.refresh('manage').then(() => true, () => false)
      error.value = refreshed ? '未能确认操作结果。目录已刷新，请先检查当前状态。' : '未能确认操作结果。请先刷新目录再检查当前状态。'
    } else if (mode === 'import' && cause instanceof ApiError &&
      (cause.field('file') || ['INVALID_FILE_EXTENSION', 'INVALID_FILE_ENCODING', 'PAYLOAD_TOO_LARGE'].includes(cause.code))) {
      fileError.value = cause.field('file') || cause.message
      fileInput.value?.focus()
    } else {
      error.value = errorMessage(cause, '操作失败，请重试。')
      titleInput.value?.focus()
    }
  } finally { submitting.value = false }
}
</script>

<template>
  <div class="page manage-page">
    <nav class="breadcrumbs" aria-label="当前位置"><RouterLink to="/manage">管理</RouterLink><ChevronRight :size="13" /><RouterLink to="/manage">根目录</RouterLink>
      <template v-for="folder in path" :key="folder.id"><ChevronRight :size="13" /><RouterLink :to="{ name: 'manage', query: { folder: folder.id } }">{{ folder.name }}</RouterLink></template>
    </nav>
    <header class="page-heading">
      <div>
        <h1>{{ selected?.name ?? '管理知识库' }}</h1>
        <p v-if="selected"><span class="tag">{{ visibilityLabel(selected.visibleInRead, false, path.slice(0, -1).some(folder => folder.visibleInRead === false)) }}</span></p>
        <p v-else>整理目录、创建文档并管理发布状态。</p>
      </div>
      <div class="action-row">
        <ManageActions v-if="selected" resource="directories" label="操作当前目录" :visible="selected.visibleInRead !== false"
          @choose="open($event, { resource: 'directories', item: selected })" />
        <button class="button" @click="open('folder')"><FolderPlus :size="17" />新建目录</button>
        <button class="button" @click="open('import')"><Upload :size="17" />导入 Markdown</button>
        <button class="button primary" @click="open('document')"><FilePlus2 :size="17" />新建文档</button>
      </div>
    </header>
    <section v-if="folders.length" class="manage-section">
      <div class="section-heading"><h2>目录</h2><span>{{ folders.length }} 项</span></div>
      <div class="folder-grid">
        <div v-for="folder in folders" :key="folder.id" class="folder-card">
          <RouterLink class="folder-card-link" :to="{ name: 'manage', query: { folder: folder.id } }">
            <Folder :size="20" />
            <span><strong>{{ folder.name }}</strong><small class="muted">{{ visibilityLabel(folder.visibleInRead) }}</small></span>
          </RouterLink>
          <ManageActions resource="directories" :label="'操作目录 ' + folder.name" :visible="folder.visibleInRead !== false"
            @choose="open($event, { resource: 'directories', item: folder })" />
        </div>
      </div>
    </section>
    <section class="manage-section">
      <div class="section-heading"><h2>文档</h2><span>{{ docs.length }} 篇</span></div>
      <template v-if="docs.length">
        <div class="document-table-label" aria-hidden="true"><span>名称</span><span>发布状态</span><span>阅读可见性</span><span>操作</span></div>
        <ul class="document-table">
          <li v-for="doc in docs" :key="doc.id" class="document-row">
            <RouterLink class="document-link" :to="{ name: 'edit', params: { id: doc.id } }">
              <FileText :size="17" /><strong>{{ doc.title }}</strong>
            </RouterLink>
            <span class="tag" :class="{ 'tag-accent': doc.status !== 'PUBLISHED' }">{{ documentStatus(doc.status) }}</span>
            <span class="document-visibility muted">{{ visibilityLabel(doc.visibleInRead, doc.status === 'DRAFT_ONLY') }}</span>
            <ManageActions resource="documents" :label="'操作文档 ' + doc.title" :visible="doc.visibleInRead !== false"
              @choose="open($event, { resource: 'documents', item: doc })" />
          </li>
        </ul>
      </template>
      <div v-else class="empty-state"><FileText :size="26" /><h3>当前目录没有文档</h3><p>可以新建文档或导入已有的 Markdown 文件。</p></div>
    </section>
    <DialogTransition>
      <AppDialog v-if="modal" v-slot="{ dismiss }" :title="modalTitle" variant="form" :dismissible="!submitting" @close="close">
        <form class="dialog-form stack" novalidate @submit.prevent="submit">
          <template v-if="isConfirm">
            <p class="manage-target">{{ actionName }}</p>
            <p class="muted">{{ confirmDescription }}</p>
          </template>
          <template v-else>
            <label v-if="modal !== 'rename'" class="field">
              {{ modal === 'folder' ? '父目录' : '所属目录' }}
              <span class="select-control">
                <select v-model="targetDirectory" class="directory-select" :disabled="submitting">
                  <option value="">根目录</option>
                  <option v-for="folder in directoryOptions" :key="folder.id" :value="folder.id">{{ folder.label }}</option>
                </select>
                <ChevronDown :size="16" aria-hidden="true" />
              </span>
            </label>
            <label class="field">
              <span>{{ isDirectoryName ? '目录名称' : '文档标题' }} <span v-if="modal === 'import'" class="muted">（可选）</span></span>
              <input ref="titleInput" v-model="title" data-autofocus :required="modal !== 'import'" :disabled="submitting"
                :aria-invalid="!!error" :aria-describedby="error ? 'management-error' : undefined"
                :placeholder="modal === 'import' ? '留空时使用文件名' : '输入名称'" @input="error = ''">
            </label>
            <label v-if="modal === 'import'" class="field">
              Markdown 文件
              <input ref="fileInput" type="file" accept=".md" required :disabled="submitting" :aria-invalid="!!fileError"
                :aria-describedby="fileError ? 'file-help file-error' : 'file-help'" @change="selectFile">
              <small id="file-help">UTF-8 编码，单个 .md 文件，最大 512 KiB。</small>
            </label>
          </template>
          <p v-if="fileError" id="file-error" class="error" role="alert">{{ fileError }}</p>
          <p v-if="error" id="management-error" class="error" role="alert">{{ error }}</p>
          <div class="dialog-actions">
            <button type="button" class="button" :data-autofocus="isConfirm ? '' : undefined" :disabled="submitting" @click="dismiss">取消</button>
            <button class="button primary" :class="{ danger: modal === 'delete' }" :disabled="submitting">{{ submitLabel }}</button>
          </div>
        </form>
      </AppDialog>
    </DialogTransition>
  </div>
</template>
