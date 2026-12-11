<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, watch } from 'vue'
import { ArrowDown, ArrowUp, CornerDownLeft, FileText, Search } from '@lucide/vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { errorMessage } from '../api/http'
import type { Page, SearchHit } from '../api/types'
import AppDialog from './AppDialog.vue'
import { Input } from 'ant-design-vue'
import UiButton from './UiButton.vue'

const emit = defineEmits<{ close: [] }>()
const router = useRouter()
const input = ref('')
const composing = ref(false)
const result = ref<Page<SearchHit>>()
const requestedPage = ref(1)
const active = ref(0)
const pending = ref(false)
const error = ref('')
const list = ref<HTMLElement>()
const size = 20
const query = computed(() => input.value.trim())
const tooLong = computed(() => Array.from(query.value).length > 100)
const visible = computed(() => result.value?.items ?? [])
const showResults = computed(() => !pending.value && !error.value && visible.value.length > 0)
let timer: ReturnType<typeof setTimeout> | undefined
let request: AbortController | undefined

function cancelSearch() {
  clearTimeout(timer)
  request?.abort()
}

async function search(page: number) {
  cancelSearch()
  if (!query.value || tooLong.value || composing.value) return
  requestedPage.value = page
  const controller = new AbortController()
  request = controller
  error.value = ''
  pending.value = true
  try {
    const response = await api.search(query.value, page, size, controller.signal)
    if (controller.signal.aborted) return
    result.value = response
    active.value = 0
  } catch (cause) {
    if (!controller.signal.aborted) error.value = errorMessage(cause, '搜索失败，请重试。')
  } finally { if (!controller.signal.aborted) pending.value = false }
}

watch([input, composing], () => {
  cancelSearch()
  if (composing.value) return
  result.value = undefined
  active.value = 0
  error.value = ''
  pending.value = !!query.value && !tooLong.value
  if (pending.value) timer = setTimeout(() => { void search(1) }, 250)
}, { flush: 'sync' })
onScopeDispose(cancelSearch)

function go(id: string) {
  emit('close')
  void router.push({ name: 'read', params: { id } })
}
function keyboard(event: KeyboardEvent) {
  if (composing.value || event.isComposing || !showResults.value) return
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
</script>

<template>
  <AppDialog title="搜索知识库" variant="search" @close="emit('close')">
    <div class="search-input">
      <Search :size="20" />
      <Input v-model:value="input" data-autofocus aria-label="搜索已发布文档" placeholder="搜索标题或正文…" role="combobox"
        aria-autocomplete="list" aria-controls="search-results" :aria-expanded="showResults"
        :aria-activedescendant="showResults ? 'search-result-' + active : undefined"
        @compositionstart="composing = true" @compositionend="composing = false" @keydown="keyboard" />
    </div>
    <p v-if="tooLong" class="dialog-message error" role="alert">搜索词最多 100 个字符，请缩短后重试。</p>
    <p v-else-if="pending" class="dialog-message" role="status">正在搜索…</p>
    <div v-else-if="error" class="dialog-message"><p class="error" role="alert">{{ error }}</p><UiButton class="button" @click="search(requestedPage)">重试</UiButton></div>
    <p v-else-if="!query" class="dialog-message">输入关键词以搜索已发布文档。</p>
    <p v-else-if="!visible.length" class="dialog-message" role="status">没有找到相关文档，试试其他关键词。</p>
    <ul v-show="showResults" id="search-results" :key="result?.page" ref="list" class="search-results" role="listbox" aria-label="搜索结果">
      <li v-for="(item, index) in visible" :id="'search-result-' + index" :key="item.id" role="option"
        :aria-selected="active === index" @pointermove="active = index" @click="go(item.id)">
        <FileText :size="18" /><div><strong>{{ item.title }}</strong><small>{{ item.breadcrumb.map(folder => folder.name).join(' / ') || '根目录' }}</small><p v-if="item.snippet">{{ item.snippet }}</p></div>
      </li>
    </ul>
    <div v-if="result && result.total > size" class="pagination">
      <UiButton class="button" :disabled="pending || result.page <= 1" @click="search(result.page - 1)">上一页</UiButton>
      <span>第 {{ result.page }} 页</span>
      <UiButton class="button" :disabled="pending || result.page * size >= result.total" @click="search(result.page + 1)">下一页</UiButton>
    </div>
    <div class="search-footer"><span><ArrowUp :size="13" /><ArrowDown :size="13" /> 选择</span><span><CornerDownLeft :size="13" /> 打开</span><span><kbd>Esc</kbd> 关闭</span></div>
  </AppDialog>
</template>
