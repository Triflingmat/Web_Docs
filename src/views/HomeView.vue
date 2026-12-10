<script setup lang="ts">
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Braces, FileText, Folder, LibraryBig } from '@lucide/vue'
import { computed } from 'vue'
import AnimatedDisclosure from '../components/AnimatedDisclosure.vue'
import { useRoute, useRouter } from 'vue-router'
import { currentVersion, directoryPath, formatDate } from '../lib/library'
import { startId } from '../lib/seed'
import { useLibrary } from '../stores/library'

const store = useLibrary()
const route = useRoute()
const router = useRouter()

const docs = computed(() => [...store.published].sort((a, b) => currentVersion(b)!.publishedAt.localeCompare(currentVersion(a)!.publishedAt)))
const start = computed(() => docs.value.find(doc => doc.id === startId) ?? docs.value[0])
const rootPaths = computed(() => new Map(docs.value.map(doc => [doc.id, directoryPath(store.data.directories, doc.directoryId)])))
const categories = computed(() => store.data.directories.filter(folder => !folder.parentId).map((folder, index) => ({
  ...folder, icon: [BookOpen, Braces, LibraryBig][index % 3],
  documents: docs.value.filter(doc => rootPaths.value.get(doc.id)?.[0]?.id === folder.id),
})).filter(folder => folder.documents.length))
const rootDocs = computed(() => docs.value.filter(doc => !doc.directoryId))
const filtered = computed(() => categories.value.find(folder => folder.id === route.query.category))


function choose(id: string) {
  void router.push({ name: 'home', query: route.query.category === id ? {} : { category: id } })
}
</script>

<template>
  <div class="page home-page">
    <div class="breadcrumbs"><span>阅读空间</span><span aria-hidden="true">/</span><strong>首页</strong></div>
    <section class="home-hero">
      <div class="hero-content">
        <div class="hero-tag"><span></span> {{ docs.length }} 篇已发布文档</div>
        <h1>个人知识库<span>.</span></h1>
        <p>在一个地方浏览笔记、写作指南和参考资料。</p>
        <RouterLink v-if="start" class="button primary" :to="{ name: 'read', params: { id: start.id } }">阅读{{ start.id === startId ? '快速入门' : '最新文档' }} <ArrowRight :size="17" /></RouterLink>
        <RouterLink v-else class="button primary" to="/manage">前往管理 <ArrowRight :size="17" /></RouterLink>
      </div>
      <div class="hero-art" aria-hidden="true"><div class="art-grid"><i class="art-square"></i><i class="art-orbit"></i><i class="art-lines"></i><i class="art-dot"></i></div></div>
    </section>
    <div v-if="docs.length" class="home-columns">
      <section aria-labelledby="categories-heading">
        <div class="section-heading"><h2 id="categories-heading">浏览目录</h2><span>{{ categories.length }} 个目录</span></div>
        <div class="category-list">
          <template v-for="folder in categories" :key="folder.id">
            <button class="category-row" :aria-expanded="filtered?.id === folder.id" @click="choose(folder.id)">
              <span class="category-icon"><component :is="folder.icon" :size="20" /></span>
              <span class="category-title"><strong>{{ folder.name }}</strong><small>{{ folder.documents.length }} 篇文档</small></span>
              <ArrowDown v-if="filtered?.id === folder.id" :size="17" /><ArrowUpRight v-else :size="17" />
            </button>
            <AnimatedDisclosure :open="filtered?.id === folder.id">
              <ul class="category-documents" :aria-label="folder.name">
                <li v-for="doc in folder.documents" :key="doc.id"><RouterLink :to="{ name: 'read', params: { id: doc.id } }"><FileText :size="16" />{{ currentVersion(doc)?.title }}</RouterLink></li>
              </ul>
            </AnimatedDisclosure>
          </template>
          <RouterLink v-for="doc in rootDocs" :key="doc.id" class="category-row" :to="{ name: 'read', params: { id: doc.id } }">
            <span class="category-icon"><FileText :size="20" /></span><strong class="category-title">{{ currentVersion(doc)?.title }}</strong><ArrowUpRight :size="17" />
          </RouterLink>
        </div>
      </section>
      <section aria-labelledby="recent-heading">
        <div class="section-heading"><h2 id="recent-heading">最近更新</h2></div>
        <ul class="recent-list">
          <li v-for="doc in docs.slice(0, 4)" :key="doc.id">
            <RouterLink :to="{ name: 'read', params: { id: doc.id } }">
              <FileText :size="15" /><span>{{ currentVersion(doc)?.title }}</span><time :datetime="currentVersion(doc)?.publishedAt">{{ formatDate(currentVersion(doc)!.publishedAt) }}</time>
            </RouterLink>
          </li>
        </ul>
      </section>
    </div>
    <section v-else class="empty-state"><Folder :size="27" /><h2>暂无已发布文档</h2><p>在管理区创建并发布文档后，即可在这里阅读。</p></section>
  </div>
</template>
