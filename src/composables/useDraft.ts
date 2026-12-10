import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import type { Content, DocumentRecord } from '../lib/library'
import { sameContent } from '../lib/library'
import { DraftConflict, useLibrary } from '../stores/library'

export function useDraft(doc: DocumentRecord) {
  const library = useLibrary()
  const title = ref(doc.draft.title)
  const markdown = ref(doc.draft.markdown)
  const revision = ref(doc.revision)
  const saved = ref({ ...doc.draft })
  const current = computed<Content>(() => ({ title: title.value.trim(), markdown: markdown.value }))
  const dirty = computed(() => !sameContent(current.value, saved.value))
  const saving = ref(false)
  const publishing = ref(false)
  const composing = ref(false)
  const error = ref('')
  const conflict = ref<DocumentRecord>()
  const status = computed(() => conflict.value ? '草稿版本冲突' : saving.value ? '正在保存' : error.value ? '保存失败' : dirty.value ? '有未保存修改' : '已保存')
  let timer: ReturnType<typeof setTimeout> | undefined
  let inFlight: Promise<boolean> | undefined
  let disposed = false

  async function persist() {
    if (saving.value || composing.value || conflict.value || disposed) return false
    saving.value = true
    error.value = ''
    try {
      while (dirty.value && !composing.value && !disposed) {
        const snapshot = current.value
        if (!snapshot.title) { error.value = '填写文档标题后即可保存。'; return false }
        const result = await library.save(doc.id, revision.value, snapshot)
        revision.value = result.revision
        saved.value = snapshot
      }
      return !dirty.value
    } catch (cause) {
      if (cause instanceof DraftConflict) conflict.value = cause.latest
      else error.value = '保存遇到问题，请重试。'
      return false
    } finally { saving.value = false }
  }

  async function save() {
    clearTimeout(timer)
    if (inFlight) return inFlight
    inFlight = persist()
    try { return await inFlight }
    finally { inFlight = undefined }
  }

  watch([current, composing], () => {
    clearTimeout(timer)
    if (dirty.value && !composing.value && !saving.value && !publishing.value && !conflict.value) {
      timer = setTimeout(() => { void save() }, 800)
    }
  }, { flush: 'sync' })

  function useLatest(keepBuffer: boolean) {
    const latest = conflict.value
    if (!latest) return
    revision.value = latest.revision
    saved.value = { ...latest.draft }
    if (!keepBuffer) { title.value = latest.draft.title; markdown.value = latest.draft.markdown }
    conflict.value = undefined
    error.value = ''
    if (keepBuffer) void save()
  }

  async function publish(note: string) {
    if (publishing.value || conflict.value) return
    publishing.value = true
    try {
      if (!await save() || !current.value.title) return
      const result = await library.publish(doc.id, revision.value, note.trim())
      revision.value = result.revision

      return result.version
    } catch (cause) {
      if (cause instanceof DraftConflict) conflict.value = cause.latest
      else throw cause
    } finally { publishing.value = false }
  }

  async function canLeave() {
    if (publishing.value) return false
    if (inFlight) await inFlight
    if (!dirty.value || window.confirm('还有未保存的修改。确定离开编辑页吗？')) {
      clearTimeout(timer)
      return true
    }
    return false
  }
  function beforeUnload(event: BeforeUnloadEvent) {
    if (!dirty.value && !saving.value && !publishing.value) return
    event.preventDefault()
    event.returnValue = true
  }
  function shortcut(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && !event.isComposing) {
      event.preventDefault()
      if (!publishing.value) void save()
    }
  }
  onBeforeRouteLeave(canLeave)
  onBeforeRouteUpdate((to, from) => to.params.id === from.params.id || canLeave())
  onMounted(() => {
    window.addEventListener('keydown', shortcut)
    window.addEventListener('beforeunload', beforeUnload)
  })
  onBeforeUnmount(() => {
    disposed = true
    clearTimeout(timer)
    window.removeEventListener('keydown', shortcut)
    window.removeEventListener('beforeunload', beforeUnload)
  })
  return { title, markdown, composing, saving, publishing, error, status, conflict, save, useLatest, publish }
}


