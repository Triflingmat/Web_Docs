<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowUpRight, ChevronRight, FilePlus2, FileText, Folder, FolderPlus, Upload } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import AppDialog from '../components/AppDialog.vue'
import DialogTransition from '../components/DialogTransition.vue'
import { directoryPath, documentStatus, formatDate } from '../lib/library'
import { useLibrary } from '../stores/library'

const library = useLibrary()
const route = useRoute()
const router = useRouter()
const selected = computed(() => library.data.directories.find(folder => folder.id === route.query.folder))
const location = computed(() => selected.value?.id ?? null)
const folders = computed(() => library.data.directories.filter(folder => folder.parentId === location.value))
const docs = computed(() => library.data.documents.filter(doc => doc.directoryId === location.value).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)))
const path = computed(() => directoryPath(library.data.directories, location.value))
const directoryOptions = computed(() => library.data.directories.map(folder => ({
  ...folder, label: directoryPath(library.data.directories, folder.id).map(item => item.name).join(' / '),
})).sort((a,b) => a.label.localeCompare(b.label, 'zh-CN')))
const modal = ref<'folder' | 'document' | 'import'>()
const modalTitle = computed(() => ({ folder: '新建目录', document: '新建文档', import: '导入 Markdown' })[modal.value ?? 'folder'])
const target = ref('')
const title = ref('')
const file = ref<File>()
const titleInput = ref<HTMLInputElement>()
const fileInput = ref<HTMLInputElement>()
const error = ref('')
const fileError = ref('')
const submitting = ref(false)
const notice = ref('')

function open(mode: NonNullable<typeof modal.value>) {
  modal.value = mode
  target.value = location.value ?? ''
  title.value = ''
  error.value = ''
  fileError.value = ''
  file.value = undefined
  notice.value = ''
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
async function submit() {
  if (!modal.value || submitting.value) return
  error.value = ''
  const name = title.value.trim()
  if (!name && modal.value !== 'import') { error.value = '请输入名称。'; titleInput.value?.focus(); return }
  if (modal.value === 'import' && (!file.value || fileError.value)) {
    fileError.value ||= '请选择要导入的 Markdown 文件。'
    fileInput.value?.focus()
    return
  }
  submitting.value = true
  try {
    if (modal.value === 'folder') {
      const folder = await library.createDirectory(target.value || null, name)
      modal.value = undefined
      notice.value = '已创建目录「' + folder.name + '」。'
      await router.push({ name: 'manage', query: { folder: folder.id } })
    } else {
      let markdown = ''
      if (modal.value === 'import' && file.value) {
        try { markdown = new TextDecoder('utf-8', { fatal: true }).decode(await file.value.arrayBuffer()) }
        catch { fileError.value = '无法读取文件，请将它另存为 UTF-8 后重新选择。'; fileInput.value?.focus(); return }
      }
      const doc = await library.createDocument(target.value || null, { title: name || file.value?.name.replace(/\.md$/i, '').trim() || '未命名文档', markdown })
      modal.value = undefined
      await router.push({ name: 'edit', params: { id: doc.id } })
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : '保存失败，请重试。'
    titleInput.value?.focus()
  } finally { submitting.value = false }
}
</script>

<template>
  <div class="page manage-page">
    <nav class="breadcrumbs" aria-label="当前位置"><RouterLink to="/manage">管理</RouterLink><ChevronRight :size="13" /><RouterLink to="/manage">根目录</RouterLink>
      <template v-for="folder in path" :key="folder.id"><ChevronRight :size="13" /><RouterLink :to="{ name: 'manage', query: { folder: folder.id } }">{{ folder.name }}</RouterLink></template>
    </nav>
    <header class="page-heading"><div><h1>{{ selected?.name ?? '管理知识库' }}</h1><p>{{ selected ? '管理此目录下的子目录和文档。' : '整理目录、创建文档并管理发布状态。' }}</p></div>
      <div class="action-row"><button class="button" @click="open('folder')"><FolderPlus :size="17" />新建目录</button>
        <button class="button" @click="open('import')"><Upload :size="17" />导入 Markdown</button>
        <button class="button primary" @click="open('document')"><FilePlus2 :size="17" />新建文档</button>
      </div>
    </header>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <section v-if="folders.length" class="manage-section"><div class="section-heading"><h2>目录</h2><span>{{ folders.length }} 项</span></div>
      <div class="folder-grid"><RouterLink v-for="folder in folders" :key="folder.id" class="folder-card" :to="{ name: 'manage', query: { folder: folder.id } }"><Folder :size="20" /><strong>{{ folder.name }}</strong><ArrowUpRight :size="16" /></RouterLink></div>
    </section>
    <section class="manage-section"><div class="section-heading"><h2>文档</h2><span>{{ docs.length }} 篇</span></div>
      <template v-if="docs.length"><div class="document-table-label"><span>名称</span><span>状态</span><span>更新时间</span></div>
        <ul class="document-table">
          <li v-for="doc in docs" :key="doc.id"><RouterLink :to="{ name: 'edit', params: { id: doc.id } }">
            <strong><FileText :size="17" />{{ doc.draft.title }}</strong><span class="tag" :class="{ 'tag-accent': documentStatus(doc) !== '已发布' }">{{ documentStatus(doc) }}</span><time :datetime="doc.updatedAt">{{ formatDate(doc.updatedAt) }}</time>
          </RouterLink></li>
        </ul>
      </template>
      <div v-else class="empty-state"><FileText :size="26" /><h3>当前目录没有文档</h3><p>可以新建文档或导入已有的 Markdown 文件。</p></div>
    </section>
    <DialogTransition>
      <AppDialog v-if="modal" v-slot="{ dismiss }" :title="modalTitle" :dismissible="!submitting" @close="close">
        <form class="dialog-form stack" novalidate @submit.prevent="submit">
          <label class="field">{{ modal === 'folder' ? '父目录' : '所属目录' }}<select v-model="target"><option value="">根目录</option><option v-for="folder in directoryOptions" :key="folder.id" :value="folder.id">{{ folder.label }}</option></select></label>
          <label class="field">{{ modal === 'folder' ? '目录名称' : '文档标题' }} <span v-if="modal === 'import'" class="muted">（可选）</span>
            <input ref="titleInput" v-model="title" data-autofocus :required="modal !== 'import'" :aria-invalid="!!error" aria-describedby="creation-error" :placeholder="modal === 'import' ? '留空时使用文件名' : '输入名称'" @input="error = ''">
          </label>
          <p v-if="error" id="creation-error" class="error" role="alert">{{ error }}</p>
          <label v-if="modal === 'import'" class="field">Markdown 文件<input ref="fileInput" type="file" accept=".md" required :aria-invalid="!!fileError" aria-describedby="file-help" @change="selectFile"><small id="file-help">UTF-8 编码，单个 .md 文件，最大 512 KiB。</small></label>
          <p v-if="fileError" class="error" role="alert">{{ fileError }}</p>
          <div class="dialog-actions"><button type="button" class="button" :disabled="submitting" @click="dismiss">取消</button><button class="button primary" :disabled="submitting">{{ submitting ? '正在保存…' : modalTitle }}</button></div>
        </form>
      </AppDialog>
    </DialogTransition>
  </div>
</template>
