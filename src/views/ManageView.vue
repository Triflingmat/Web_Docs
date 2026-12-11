<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ChevronRight, FilePlus2, FileText, Folder, FolderPlus, Upload } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import DirectorySelect from '../components/DirectorySelect.vue'
import ManageActions from '../components/ManageActions.vue'
import { api } from '../api'
import { ApiError, errorMessage } from '../api/http'
import type { Directory, DirectoryId, ResourceAction } from '../api/types'
import { controlStyles } from '../lib/antdv'
import { downloadMarkdown } from '../lib/download'
import { directoryPath, documentStatus } from '../lib/library'
import type { DocumentLink } from '../lib/library'
import { useFeedback } from '../stores/feedback'
import { useLibrary } from '../stores/library'
import { useTheme } from '../stores/preferences'
import { ConfigProvider, Form, FormItem, Input, Modal, StyleProvider, Tag, theme } from 'ant-design-vue'
import UiButton from '../components/UiButton.vue'

type Mode = 'folder' | 'document' | 'import' | ResourceAction
type Target = { resource: 'directories'; item: Directory } | { resource: 'documents'; item: DocumentLink }

const library = useLibrary()
const feedback = useFeedback()
const route = useRoute()
const router = useRouter()
const preference = useTheme()
const modalTheme = computed(() => ({ algorithm: preference.theme === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm }))
const tree = computed(() => library.trees.manage)
const selected = computed(() => tree.value.directories.find(folder => folder.id === route.query.folder))
const location = computed(() => selected.value?.id ?? null)
const folders = computed(() => tree.value.directories.filter(folder => folder.parentId === location.value))
const docs = computed(() => tree.value.documents.filter(doc => doc.directoryId === location.value))
const path = computed(() => directoryPath(tree.value.directories, location.value))
const hiddenByParent = computed(() => path.value.some(folder => folder.visibleInRead === false))

const modal = ref<Mode>()
const modalOpen = ref(false)
let initialFocusPending = false
const heading = ref<HTMLHeadingElement>()
const action = ref<Target>()
const fields = reactive<{ directory: DirectoryId; title: string; file?: File }>({
  directory: null,
  title: '',
})
const titleInput = ref<{ focus: () => void }>()
const cancelButton = ref<InstanceType<typeof UiButton>>()
const fileInput = ref<HTMLInputElement>()
const error = ref('')
const fileError = ref('')
const submitting = ref(false)
const exportError = ref('')
const exportBusy = ref(false)

watch(location, () => {
  if (!modalOpen.value) heading.value?.focus({ preventScroll: true })
}, { flush: 'post' })

const isConfirm = computed(() => modal.value === 'delete' || modal.value === 'visibility')
const isDirectoryName = computed(() => modal.value === 'folder' || modal.value === 'rename')
const editedDirectory = computed(() => modal.value === 'rename' && action.value?.resource === 'directories' ? action.value.item : undefined)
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
  if (modal.value === 'rename') return '保存修改'
  if (modal.value === 'delete') return '确认删除'
  if (modal.value === 'visibility') return showing.value ? '确认显示' : '确认隐藏'
  return modalTitle.value
})

function open(mode: Mode, resource?: Target) {
  modal.value = mode
  action.value = resource
  fields.directory = editedDirectory.value ? editedDirectory.value.parentId : location.value
  fields.title = editedDirectory.value?.name ?? ''
  error.value = ''
  fileError.value = ''
  fields.file = undefined
  initialFocusPending = true
  modalOpen.value = true
}
function focusInitialControl(event: FocusEvent) {
  if (!modalOpen.value || !initialFocusPending) return
  initialFocusPending = false
  if (event.target instanceof HTMLElement && !event.target.closest('.ant-modal-content')) {
    (isConfirm.value ? cancelButton.value : titleInput.value)?.focus()
  }
}
function close() {
  if (!submitting.value) modalOpen.value = false
}
function afterClose() {
  if (!modalOpen.value) modal.value = undefined
}
function selectFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  fields.file = file
  fileError.value = ''
  if (file && !/\.md$/i.test(file.name)) fileError.value = '请选择扩展名为 .md 的文件。'
  else if (file && file.size > 512 * 1024) fileError.value = '文件超过 512 KiB，请缩小后重新选择。'
}
function visibilityLabel(visibleInRead?: boolean, draftOnly = false, parentHidden = hiddenByParent.value) {
  if (visibleInRead === false) return '阅读端已隐藏'
  if (parentHidden) return '随上级隐藏'
  return draftOnly ? '发布后可显示' : '允许阅读端显示'
}
function refreshTrees() {
  void Promise.allSettled([library.refresh('manage'), library.refresh('read')])
}
async function exportDocument(doc: DocumentLink) {
  if (exportBusy.value) return
  exportError.value = ''
  exportBusy.value = true
  try {
    downloadMarkdown(await api.exportDocument(doc.id), doc.title)
    feedback.success('Markdown 下载已开始')
  } catch (cause) {
    exportError.value = cause instanceof ApiError && ([405, 501].includes(cause.status) ||
      (cause.status === 404 && ['HTTP_ERROR', 'NOT_FOUND'].includes(cause.code)))
      ? '当前服务尚未接入文档导出接口。'
      : errorMessage(cause, '无法导出文档，请重试。')
  } finally { exportBusy.value = false }
}
async function applyAction(mode: ResourceAction, target: Target, name: string, parentId: DirectoryId) {
  if (mode === 'rename' && target.resource === 'directories') {
    const moving = parentId !== target.item.parentId
    const folder = moving
      ? await api.moveDirectory(target.item.id, parentId, name)
      : await api.renameDirectory(target.item.id, name)
    library.updateDirectory(folder)
    feedback.success(moving ? '目录已移动' : '目录名称已更新')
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
  modalOpen.value = false
  refreshTrees()
}
async function submit() {
  const mode = modal.value
  if (!mode || !modalOpen.value || submitting.value) return
  error.value = ''
  const { title, directory, file } = fields
  const name = title.trim()
  if (!name && mode !== 'import' && !isConfirm.value) {
    error.value = '请输入名称。'
    titleInput.value?.focus()
    return
  }
  if (mode === 'import' && (!file || fileError.value)) {
    fileError.value ||= '请选择要导入的 Markdown 文件。'
    fileInput.value?.focus()
    return
  }
  const editing = editedDirectory.value
  const moving = editing && directory !== editing.parentId
  if (moving && directory && directoryPath(tree.value.directories, directory).some(folder => folder.id === editing.id)) {
    error.value = '请选择自身及下级目录之外的父目录。'
    return
  }
  submitting.value = true
  try {
    if (mode === 'rename' || mode === 'visibility' || mode === 'delete') {
      if (action.value) await applyAction(mode, action.value, name, directory)
      return
    }
    if (mode === 'folder') {
      const folder = await api.createDirectory(directory, name)
      library.updateDirectory(folder)
      void library.refresh('manage').catch(() => {})
      modalOpen.value = false
      feedback.success('目录创建成功')
      await router.push({ name: 'manage', query: { folder: folder.id } })
    } else {
      const doc = mode === 'import' && file
        ? await api.importDocument(directory, name, file)
        : await api.createDocument(directory, name)
      library.updateDraft(doc)
      void library.refresh('manage').catch(() => {})
      modalOpen.value = false
      feedback.success(mode === 'import' ? 'Markdown 导入成功，已创建草稿' : '文档创建成功，已建立草稿')
      await router.push({ name: 'edit', params: { id: doc.id } })
    }
  } catch (cause) {
    if (cause instanceof ApiError && action.value && (
      cause.status === 405 || cause.status === 501 ||
      (cause.status === 404 && !['DIRECTORY_NOT_FOUND', 'DOCUMENT_NOT_FOUND', 'PARENT_DIRECTORY_NOT_FOUND'].includes(cause.code))
    )) {
      error.value = moving ? '当前后端尚未提供移动目录接口。' : '当前后端尚未提供此接口。接口接入后即可保存该操作。'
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
    <div :key="location ?? 'root'" class="manage-folder-content">
      <nav class="breadcrumbs" aria-label="当前位置"><RouterLink to="/manage">管理</RouterLink><ChevronRight :size="13" /><RouterLink to="/manage">根目录</RouterLink>
        <template v-for="folder in path" :key="folder.id"><ChevronRight :size="13" /><RouterLink :to="{ name: 'manage', query: { folder: folder.id } }">{{ folder.name }}</RouterLink></template>
      </nav>
      <header class="page-heading">
        <div>
          <h1 ref="heading" tabindex="-1">{{ selected?.name ?? '管理知识库' }}</h1>
          <p v-if="selected"><Tag class="tag">{{ visibilityLabel(selected.visibleInRead, false, path.slice(0, -1).some(folder => folder.visibleInRead === false)) }}</Tag></p>
          <p v-else>整理目录、创建文档并管理发布状态。</p>
        </div>
        <div class="action-row">
          <ManageActions v-if="selected" resource="directories" label="操作当前目录" :visible="selected.visibleInRead !== false"
            @choose="open($event, { resource: 'directories', item: selected })" />
          <UiButton class="button" @click="open('folder')"><FolderPlus :size="17" />新建目录</UiButton>
          <UiButton class="button" @click="open('import')"><Upload :size="17" />导入 Markdown</UiButton>
          <UiButton class="button primary" @click="open('document')"><FilePlus2 :size="17" />新建文档</UiButton>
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
        <p v-if="exportError" class="notice error" role="alert">{{ exportError }}</p>
        <template v-if="docs.length">
          <div class="document-table-label" aria-hidden="true"><span>名称</span><span>发布状态</span><span>阅读可见性</span><span>操作</span></div>
          <ul class="document-table">
            <li v-for="doc in docs" :key="doc.id" class="document-row">
              <RouterLink class="document-link" :to="{ name: 'edit', params: { id: doc.id } }">
                <FileText :size="17" /><strong>{{ doc.title }}</strong>
              </RouterLink>
              <Tag class="tag" :class="{ 'tag-accent': doc.status !== 'PUBLISHED' }">{{ documentStatus(doc.status) }}</Tag>
              <span class="document-visibility muted">{{ visibilityLabel(doc.visibleInRead, doc.status === 'DRAFT_ONLY') }}</span>
              <ManageActions resource="documents" :label="'操作文档 ' + doc.title" :visible="doc.visibleInRead !== false"
                :export-busy="exportBusy" @export="exportDocument(doc)" @choose="open($event, { resource: 'documents', item: doc })" />
            </li>
          </ul>
        </template>
        <div v-else class="empty-state"><FileText :size="26" /><h3>当前目录没有文档</h3><p>可以新建文档或导入已有的 Markdown 文件。</p></div>
      </section>
    </div>
    <StyleProvider v-if="modal" :transformers="[]">
      <ConfigProvider :theme="modalTheme">
        <Modal :open="modalOpen" :title="modalTitle" class="manage-dialog" centered
          :wrap-props="{ 'aria-modal': modalOpen ? 'true' : undefined, 'aria-hidden': !modalOpen, inert: !modalOpen, onFocusin: focusInitialControl }"
          :closable="!submitting" :keyboard="!submitting"
          :mask-closable="!submitting" @cancel="close" @after-close="afterClose">
          <Form id="manage-resource" name="manage-resource" layout="vertical" :model="fields" :required-mark="false"
            :colon="false" novalidate @finish="submit">
            <template v-if="isConfirm">
              <p class="manage-target">{{ actionName }}</p>
              <p class="muted">{{ confirmDescription }}</p>
            </template>
            <template v-else>
              <FormItem name="directory" :label="isDirectoryName ? '父目录' : '所属目录'" html-for="manage-target-directory">
                <StyleProvider :transformers="controlStyles">
                  <DirectorySelect id="manage-target-directory" v-model="fields.directory" :directories="tree.directories"
                    :excluded-directory-id="editedDirectory?.id" :disabled="submitting" />
                </StyleProvider>
              </FormItem>
              <FormItem name="title">
                <template #label>
                  {{ isDirectoryName ? '目录名称' : '文档标题' }} <span v-if="modal === 'import'" class="muted">（可选）</span>
                </template>
                <StyleProvider :transformers="controlStyles">
                  <Input ref="titleInput" v-model:value="fields.title" class="manage-field-control" :required="modal !== 'import'" :disabled="submitting"
                    :aria-invalid="!!error" :aria-describedby="error ? 'management-error' : undefined"
                    :placeholder="modal === 'import' ? '留空时使用文件名' : '输入名称'" @input="error = ''" />
                </StyleProvider>
              </FormItem>
              <FormItem v-if="modal === 'import'" name="file" label="Markdown 文件" html-for="manage-file">
                <input id="manage-file" ref="fileInput" class="manage-field-control" type="file" accept=".md" required :disabled="submitting" :aria-invalid="!!fileError"
                  :aria-describedby="fileError ? 'file-help file-error' : 'file-help'" @change="selectFile">
                <template #extra><small id="file-help">UTF-8 编码，单个 .md 文件，最大 512 KiB。</small></template>
              </FormItem>
            </template>
            <p v-if="fileError" id="file-error" class="error" role="alert">{{ fileError }}</p>
            <p v-if="error" id="management-error" class="error" role="alert">{{ error }}</p>
          </Form>
          <template #footer>
            <StyleProvider :transformers="controlStyles">
              <UiButton ref="cancelButton" class="button" :disabled="submitting" @click="close">取消</UiButton>
              <UiButton type="submit" form="manage-resource" class="button primary" :class="{ danger: modal === 'delete' }" :disabled="submitting">{{ submitLabel }}</UiButton>
            </StyleProvider>
          </template>
        </Modal>
      </ConfigProvider>
    </StyleProvider>
  </div>
</template>
