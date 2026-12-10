<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowLeft, ChevronRight, ListTree, Pencil } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import AppDialog from '../components/AppDialog.vue'
import DialogTransition from '../components/DialogTransition.vue'
import MarkdownBody from '../components/MarkdownBody.vue'
import { currentVersion, directoryPath, formatDate } from '../lib/library'
import { renderMarkdown } from '../lib/markdown'
import { useLibrary } from '../stores/library'

const library = useLibrary()
const route = useRoute()
const router = useRouter()
const doc = computed(() => library.published.find(item => item.id === route.params.id))
const version = computed(() => doc.value && currentVersion(doc.value))
const path = computed(() => directoryPath(library.data.directories, doc.value?.directoryId ?? null))
const outline = computed(() => version.value ? renderMarkdown(version.value.markdown).headings : [])
const outlineOpen = ref(false)

function focusHeading(id: string, behavior: ScrollBehavior) {
  const section = document.getElementById(id)
  section?.focus({ preventScroll: true })
  section?.scrollIntoView({ block: 'start', behavior })
}

watch([() => route.hash, version], async ([hash], [previousHash]) => {
  if (!hash.startsWith('#heading-')) return
  await nextTick()
  if (route.hash === hash) focusHeading(hash.slice(1), previousHash !== undefined && previousHash !== hash ? 'smooth' : 'instant')
}, { immediate: true, flush: 'post' })

async function jump(id: string) {
  outlineOpen.value = false
  if (route.hash !== '#' + id) await router.push({ hash: '#' + id })
  else {
    await nextTick()
    focusHeading(id, 'smooth')
  }
}
</script>

<template>
  <div v-if="doc && version" class="page read-page">
    <div class="breadcrumbs"><RouterLink to="/">首页</RouterLink><template v-for="folder in path" :key="folder.id"><ChevronRight :size="13" /><span>{{ folder.name }}</span></template><ChevronRight :size="13" /><strong>{{ version.title }}</strong></div>
    <div class="read-grid">
      <article class="read-article">
        <header class="document-header">
          <h1>{{ version.title }}</h1>
          <div class="document-meta"><span class="tag">V{{ version.number }}</span><span>发布于 {{ formatDate(version.publishedAt) }}</span>
            <RouterLink class="button" :to="{ name: 'edit', params: { id: doc.id } }"><Pencil :size="15" />编辑文档</RouterLink>
            <button v-if="outline.length" class="button outline-trigger" @click="outlineOpen = true"><ListTree :size="16" />页内大纲</button>
          </div>
        </header>
        <MarkdownBody v-if="version.markdown.trim()" :source="version.markdown" />
        <p v-else class="muted">此文档暂无正文。</p>
        <footer class="article-footer"><RouterLink class="text-button" to="/"><ArrowLeft :size="16" />返回知识库首页</RouterLink></footer>
      </article>
      <aside v-if="outline.length" class="outline-panel">
        <nav aria-label="页内大纲"><div class="outline-title"><ListTree :size="17" /> 页内大纲</div>
          <a v-for="heading in outline" :key="heading.id" :href="'#' + heading.id" :data-level="heading.level" :class="{ 'outline-active': route.hash === '#' + heading.id }" @click.prevent="jump(heading.id)">{{ heading.text || '无标题' }}</a>
        </nav>
      </aside>
    </div>
    <DialogTransition>
      <AppDialog v-if="outlineOpen" title="页内大纲" variant="drawer" @close="outlineOpen = false">
        <nav class="drawer-outline" aria-label="页内大纲"><a v-for="heading in outline" :key="heading.id" :href="'#' + heading.id" :data-level="heading.level" @click.prevent="jump(heading.id)">{{ heading.text || '无标题' }}</a></nav>
      </AppDialog>
    </DialogTransition>
  </div>
  <div v-else class="page page-status"><h1>找不到这篇文档</h1><p>请从阅读目录选择一篇已发布的文档。</p><RouterLink class="button primary" to="/">返回首页</RouterLink></div>
</template>
