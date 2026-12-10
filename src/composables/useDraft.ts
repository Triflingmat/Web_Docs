import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import { api } from '../api'
import { ApiError, errorMessage } from '../api/http'
import type { Content, DraftDocument, Publication } from '../api/types'
import { sameContent } from '../lib/library'
import { useFeedback } from '../stores/feedback'
import { useLibrary } from '../stores/library'
import { useSession } from '../stores/session'

export function useDraft(initial: DraftDocument) {
  const library = useLibrary()
  const feedback = useFeedback()
  const session = useSession()
  const title = ref(initial.title)
  const markdown = ref(initial.markdown)
  const server = shallowRef(initial)
  const current = computed<Content>(() => ({ title: title.value.trim(), markdown: markdown.value.replace(/\r\n?/g, '\n') }))
  const dirty = computed(() => !sameContent(current.value, server.value))
  const saving = ref(false)
  const publishing = ref(false)
  const composing = ref(false)
  const error = ref('')
  const conflict = shallowRef<DraftDocument>()
  const conflictPending = ref(false)
  const checkingConflict = ref(false)
  const recoveringPublication = shallowRef<DraftDocument>()
  const blocked = computed(() => !session.active || !!conflict.value || conflictPending.value || !!recoveringPublication.value)
  const status = computed(() => conflict.value || conflictPending.value ? '草稿版本冲突' : saving.value ? '正在保存' :
    error.value ? '保存失败' : dirty.value ? '有未保存修改' : '已保存')
  let timer: ReturnType<typeof setTimeout> | undefined
  let inFlight: Promise<boolean> | undefined
  let disposed = false

  function confirmDraft(draft: DraftDocument) {
    server.value = draft
    if (session.active) library.updateDraft(draft)
  }

  async function loadConflict() {
    if (checkingConflict.value || !session.active) return
    conflictPending.value = true
    checkingConflict.value = true
    try {
      conflict.value = await api.draft(initial.id)
      conflictPending.value = false
      error.value = ''
    } catch (cause) {
      error.value = errorMessage(cause, '无法获取最新草稿，请重试。')
    } finally { checkingConflict.value = false }
  }

  async function persist() {
    if (composing.value || blocked.value || disposed) return false
    saving.value = true
    error.value = ''
    try {
      while (dirty.value && !composing.value && !disposed) {
        const snapshot = current.value
        if (!snapshot.title) { error.value = '填写文档标题后即可保存。'; return false }
        try {
          const draft = await api.save(initial.id, server.value.draftRevision, snapshot)
          confirmDraft(draft)
          if (sameContent(snapshot, current.value) && !sameContent(snapshot, draft)) {
            title.value = draft.title
            markdown.value = draft.markdown
          }
        } catch (cause) {
          if (cause instanceof ApiError && cause.code === 'DRAFT_CONFLICT') {
            await loadConflict()
            return false
          }
          if (cause instanceof ApiError && cause.uncertain) {
            const latest = await api.draft(initial.id).catch(() => undefined)
            if (latest && sameContent(snapshot, latest)) {
              confirmDraft(latest)
              continue
            }
            if (latest && latest.draftRevision !== server.value.draftRevision) {
              conflict.value = latest
              return false
            }
          }
          throw cause
        }
      }
      return !dirty.value
    } catch (cause) {
      error.value = errorMessage(cause, '保存遇到问题，请重试。')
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

  async function saveManually() {
    if (await save()) feedback.success('草稿保存成功')
  }

  watch([current, composing, () => session.active], () => {
    clearTimeout(timer)
    if (dirty.value && !composing.value && !saving.value && !publishing.value && !blocked.value) {
      timer = setTimeout(() => { void save() }, 800)
    }
  }, { flush: 'sync' })

  function useLatest(keepBuffer: boolean) {
    const latest = conflict.value
    if (!latest) return
    confirmDraft(latest)
    if (!keepBuffer) { title.value = latest.title; markdown.value = latest.markdown }
    conflict.value = undefined
    error.value = ''
    if (keepBuffer) void saveManually()
  }

  function refreshPublishedTrees() {
    if (!session.active) return
    void Promise.allSettled([library.refresh('read'), library.refresh('manage')])
  }

  async function reconcilePublication(attempt: DraftDocument): Promise<Publication | undefined> {
    const [latest, versions] = await Promise.all([api.draft(initial.id), api.versions(initial.id, 1, 1)])
    const version = versions.items[0]
    recoveringPublication.value = undefined
    if (latest.status === 'PUBLISHED' && version?.versionNo === latest.publishedVersionNo && sameContent(attempt, latest)) {
      confirmDraft(latest)
      refreshPublishedTrees()
      return { draftRevision: latest.draftRevision, version, created: version.versionNo !== attempt.publishedVersionNo }
    }
    if (latest.draftRevision !== attempt.draftRevision) {
      conflict.value = latest
      return
    }
    throw new ApiError(409, { code: 'PUBLICATION_NOT_APPLIED', message: '已核对服务器状态，此次发布未生效，可以重新提交。' })
  }

  async function publish(note: string): Promise<Publication | undefined> {
    if (publishing.value || conflict.value || conflictPending.value || !session.active) return
    publishing.value = true
    try {
      if (recoveringPublication.value) return await reconcilePublication(recoveringPublication.value)
      if (!await save() || !current.value.title) return
      const attempt = server.value
      try {
        const result = await api.publish(initial.id, attempt.draftRevision, note.trim() || undefined)
        confirmDraft({ ...attempt, draftRevision: result.draftRevision, publishedVersionNo: result.version.versionNo, status: 'PUBLISHED' })
        refreshPublishedTrees()
        return result
      } catch (cause) {
        if (cause instanceof ApiError && cause.code === 'DRAFT_CONFLICT') { await loadConflict(); return }
        if (cause instanceof ApiError && cause.uncertain) {
          recoveringPublication.value = attempt
          return await reconcilePublication(attempt)
        }
        throw cause
      }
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
      if (!publishing.value) void saveManually()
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
  return { title, markdown, server, composing, saving, publishing, error, status, blocked, conflict, conflictPending, checkingConflict,
    recoveringPublication, loadConflict, saveManually, useLatest, publish }
}
