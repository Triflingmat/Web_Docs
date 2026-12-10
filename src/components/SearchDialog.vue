<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowDown, ArrowUp, CornerDownLeft, FileText, Search } from '@lucide/vue'
import { useRouter } from 'vue-router'
import { currentVersion, directoryPath } from '../lib/library'
import { useLibrary } from '../stores/library'
import AppDialog from './AppDialog.vue'

const emit = defineEmits<{ close: [] }>()
const library = useLibrary()
const router = useRouter()
const input = ref('')
const query = ref('')
const composing = ref(false)
const page = ref(0)
const active = ref(0)
const pending = ref(false)
const list = ref<HTMLElement>()
const size = 20
const tooLong = computed(() => Array.from(input.value.trim()).length > 100)

watch([input, composing], ([value, isComposing], _, onCleanup) => {
  if (isComposing) return
  const trimmed = value.trim()
  pending.value = !!trimmed && !tooLong.value
  if (!pending.value) { query.value = ''; page.value = 0; return }
  const timer = window.setTimeout(() => {
    query.value = trimmed.toLowerCase()
    page.value = 0
    active.value = 0
    pending.value = false
  }, 250)
  onCleanup(() => clearTimeout(timer))
}, { flush: 'sync' })

const results = computed(() => {
  if (!query.value) return []
  const matches = []
  for (const doc of library.published) {
    const version = currentVersion(doc)!
    const path = directoryPath(library.data.directories, doc.directoryId).map(item => item.name).join(' / ') || '根目录'
    const markdown = version.markdown.replace(/\s+/g, ' ')
    const location = markdown.toLowerCase().indexOf(query.value)
    const titleMatch = version.title.toLowerCase().includes(query.value)
    if (!titleMatch && location < 0) continue
    const start = Math.max(0, location - 25)
    const end = Math.max(start + 110, location + query.value.length + 24)
    const snippet = (start ? '…' : '') + markdown.slice(start, end) + (end < markdown.length ? '…' : '')
    matches.push({ id: doc.id, title: version.title, path, snippet, titleMatch })
  }
  return matches.sort((a, b) => Number(b.titleMatch) - Number(a.titleMatch))
})

const visible = computed(() => results.value.slice(page.value * size, (page.value + 1) * size))
function go(id: string) {
  emit('close')
  void router.push({ name: 'read', params: { id } })
}
function keyboard(event: KeyboardEvent) {
  if (composing.value || event.isComposing || pending.value || !visible.value.length) return
  if (event.key === 'Enter' && visible.value[active.value]) {
    event.preventDefault()
    go(visible.value[active.value]!.id)
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const offset = event.key === 'ArrowDown' ? 1 : -1
    active.value = (active.value + offset + visible.value.length) % visible.value.length
    void nextTick(() => list.value?.children[active.value]?.scrollIntoView({ block: 'nearest' }))
  }
}
function changePage(offset: number) {
  page.value += offset
  active.value = 0
}
</script>

<template>
  <AppDialog title="搜索知识库" variant="search" @close="emit('close')">
    <div class="search-input">
      <Search :size="20" />
      <input v-model="input" data-autofocus aria-label="搜索已发布文档" placeholder="搜索标题或正文…" role="combobox"
        aria-autocomplete="list" aria-controls="search-results" :aria-expanded="!pending && !!visible.length"
        :aria-activedescendant="!pending && visible[active] ? 'search-result-' + active : undefined"
        @compositionstart="composing = true" @compositionend="composing = false" @keydown="keyboard">
    </div>
    <p v-if="tooLong" class="dialog-message error" role="alert">搜索词最多 100 个字符，请缩短后重试。</p>
    <p v-else-if="pending" class="dialog-message" role="status">正在搜索…</p>
    <p v-else-if="!query" class="dialog-message">输入关键词以搜索已发布文档。</p>
    <p v-else-if="!results.length" class="dialog-message" role="status">没有找到相关文档，试试其他关键词。</p>
    <ul v-show="!pending && visible.length" id="search-results" :key="page" ref="list" class="search-results" role="listbox" aria-label="搜索结果">
      <li v-for="(item, index) in visible" :id="'search-result-' + index" :key="item.id" role="option"
        :aria-selected="active === index" @pointermove="active = index" @click="go(item.id)">
        <FileText :size="18" /><div><strong>{{ item.title }}</strong><small>{{ item.path }}</small><p v-if="item.snippet">{{ item.snippet }}</p></div>
      </li>
    </ul>
    <div v-if="!pending && results.length > size" class="pagination">
      <button class="button" :disabled="page === 0" @click="changePage(-1)">上一页</button>
      <span>第 {{ page + 1 }} 页</span>
      <button class="button" :disabled="(page + 1) * size >= results.length" @click="changePage(1)">下一页</button>
    </div>
    <div class="search-footer"><span><ArrowUp :size="13" /><ArrowDown :size="13" /> 选择</span><span><CornerDownLeft :size="13" /> 打开</span><span><kbd>Esc</kbd> 关闭</span></div>
  </AppDialog>
</template>
