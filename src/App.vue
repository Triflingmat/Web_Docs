<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { BookOpen, Layers3, LayoutGrid, LogOut, Menu, Monitor, Moon, Search, Sun } from '@lucide/vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import AppDialog from './components/AppDialog.vue'
import DialogTransition from './components/DialogTransition.vue'
import DirectoryNav from './components/DirectoryNav.vue'
import SearchDialog from './components/SearchDialog.vue'
import { useLibrary } from './stores/library'
import { themes, useSession, useTheme } from './stores/preferences'

const route = useRoute()
const router = useRouter()
const library = useLibrary()
const session = useSession()
const theme = useTheme()
const themeIcon = computed(() => ({ light: Sun, dark: Moon, system: Monitor })[theme.theme])
const manage = computed(() => route.path.startsWith('/manage'))
const searchOpen = ref(false)
const drawerOpen = ref(false)
const themeMenu = ref<HTMLDetailsElement>()
const accountMenu = ref<HTMLDetailsElement>()
const searchButton = ref<HTMLButtonElement>()
const loadState = ref<'loading' | 'error' | 'ready'>('loading')

async function load() {
  loadState.value = 'loading'
  try { await library.refresh(); loadState.value = 'ready' }
  catch { loadState.value = 'error' }
}
watch(() => session.active, active => {
  if (active) void load()
  else { loadState.value = 'loading'; library.clearCache() }
}, { immediate: true })

watch(() => route.path, async () => {
  drawerOpen.value = false
  themeMenu.value?.removeAttribute('open')
  accountMenu.value?.removeAttribute('open')
  await nextTick()
  if (!route.hash) document.getElementById('main-content')?.focus({ preventScroll: true })
})

async function signOut() {
  accountMenu.value?.removeAttribute('open')
  await router.push({ name: 'login', query: { signedOut: '1' } })
}

function shortcuts(event: KeyboardEvent) {
  if (!session.active || event.isComposing) return
  if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey) && !document.querySelector('dialog[open]')) {
    event.preventDefault()
    searchButton.value?.focus()
    searchOpen.value = true
  }
  if (event.key === 'Escape') {
    for (const menu of [themeMenu.value, accountMenu.value]) {
      if (menu?.open) { menu.open = false; menu.querySelector('summary')?.focus() }
    }
  }
}
function dismissMenus(event: PointerEvent) {
  for (const menu of [themeMenu.value, accountMenu.value]) {
    if (menu?.open && !menu.contains(event.target as Node)) menu.open = false
  }
}
onMounted(() => {
  window.addEventListener('keydown', shortcuts)
  window.addEventListener('pointerdown', dismissMenus)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', shortcuts)
  window.removeEventListener('pointerdown', dismissMenus)
})
</script>

<template>
  <RouterView v-if="route.name === 'login'" />
  <div v-else class="workspace">
    <a class="skip-link" href="#main-content">跳至正文</a>
    <header class="topbar">
      <div class="topbar-brand">
        <button class="icon-button mobile-only" aria-label="打开目录" :aria-expanded="drawerOpen" @click="drawerOpen = true"><Menu :size="21" /></button>
        <RouterLink to="/" class="brand" aria-label="知序 · 知识库首页"><span class="brand-mark"><Layers3 :size="20" /></span><span>知序<span class="brand-subtitle">个人知识库</span></span></RouterLink>
      </div>
      <button ref="searchButton" class="top-search" aria-label="搜索文档" aria-keyshortcuts="Control+k Meta+k" @click="searchOpen = true"><Search :size="17" /><span>搜索文档…</span><kbd>Ctrl K</kbd></button>
      <div class="topbar-actions">
        <nav class="section-nav" aria-label="工作区">
          <RouterLink to="/" :class="{ 'section-active': !manage }"><BookOpen :size="16" /><span>阅读</span></RouterLink>
          <RouterLink to="/manage" :class="{ 'section-active': manage }"><LayoutGrid :size="16" /><span>管理</span></RouterLink>
        </nav>
        <span class="header-separator"></span>
        <details ref="themeMenu" class="header-menu">
          <summary class="icon-button" aria-label="主题"><component :is="themeIcon" :size="18" /></summary>
          <div class="popover"><button v-for="option in themes" :key="option.id" :aria-pressed="theme.theme === option.id"
            @click="theme.setTheme(option.id); themeMenu?.removeAttribute('open'); themeMenu?.querySelector('summary')?.focus()">{{ option.label }}</button></div>
        </details>
        <details ref="accountMenu" class="header-menu">
          <summary class="avatar" aria-label="演示账号">D</summary>
          <div class="popover account-popover"><span>演示账号</span><button @click="signOut"><LogOut :size="15" />退出登录</button></div>
        </details>
      </div>
    </header>
    <aside class="workspace-sidebar"><DirectoryNav :manage="manage" /></aside>
    <main id="main-content" class="workspace-main" tabindex="-1">
      <div v-if="loadState !== 'ready'" class="page page-status">
        <p v-if="loadState === 'loading'" role="status">正在加载知识库…</p>
        <template v-else><h1>无法打开知识库</h1><p>浏览器存储暂时不可用。</p><button class="button primary" @click="load">重试</button></template>
      </div>
      <RouterView v-else v-slot="{ Component }"><component :is="Component" :key="route.path" /></RouterView>
    </main>
    <DialogTransition><SearchDialog v-if="searchOpen" @close="searchOpen = false" /></DialogTransition>
    <DialogTransition>
      <AppDialog v-if="drawerOpen" title="文档目录" variant="drawer" @close="drawerOpen = false">
        <DirectoryNav :manage="manage" @navigate="drawerOpen = false" />
      </AppDialog>
    </DialogTransition>
  </div>
</template>
