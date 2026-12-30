<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { BookOpen, LayoutGrid, LogOut, Menu, Moon, Search, Sun, UserRound } from '@lucide/vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import AppDialog from './components/AppDialog.vue'
import AccountAvatar from './components/AccountAvatar.vue'
import DialogTransition from './components/DialogTransition.vue'
import DirectoryNav from './components/DirectoryNav.vue'
import FeedbackToast from './components/FeedbackToast.vue'
import LoginForm from './components/LoginForm.vue'
import SearchDialog from './components/SearchDialog.vue'
import { errorMessage } from './api/http'
import { logout } from './router'
import { useLibrary } from './stores/library'
import { useFeedback } from './stores/feedback'
import { useTheme } from './stores/preferences'
import { useSession } from './stores/session'
import UiButton from './components/UiButton.vue'

const route = useRoute()
const router = useRouter()
const library = useLibrary()
const feedback = useFeedback()
const session = useSession()
const theme = useTheme()
const themeIcon = computed(() => theme.theme === 'dark' ? Moon : Sun)
const themeLabel = computed(() => theme.theme === 'dark' ? '切换到浅色主题' : '切换到深色主题')
const manage = computed(() => route.path.startsWith('/manage'))
const searchOpen = ref(false)
const drawerOpen = ref(false)
const accountMenu = ref<HTMLDetailsElement>()
const searchButton = ref<InstanceType<typeof UiButton>>()
const loadState = ref<'loading' | 'error' | 'ready'>('loading')
const treeError = ref('')
const logoutError = ref('')
const reauthOpen = ref(false)
const listPage = computed(() => route.name === 'home' || route.name === 'manage')
let loadingSequence = 0

async function load() {
  const sequence = ++loadingSequence
  loadState.value = 'loading'
  treeError.value = ''
  try {
    await library.refresh(manage.value ? 'manage' : 'read')
    if (sequence === loadingSequence) loadState.value = 'ready'
  } catch (cause) {
    if (sequence !== loadingSequence) return
    treeError.value = errorMessage(cause, '无法加载目录，请重试。')
    loadState.value = 'error'
  }
}
watch([() => session.active, manage, () => route.name], ([active, , name], [previousActive, previousManage, previousName]) => {
  if (active) {
    if (name !== 'login' && (!previousActive || previousManage !== manage.value || previousName !== name || loadState.value !== 'ready')) void load()
  } else {
    loadingSequence++
    library.clearCache()
    searchOpen.value = false
    drawerOpen.value = false
    if (session.expired && name !== 'edit' && name !== 'login') {
      void router.replace({ name: 'login', query: { redirect: route.fullPath } })
    }
  }
}, { immediate: true })

watch(() => route.path, async () => {
  drawerOpen.value = false
  reauthOpen.value = false
  logoutError.value = ''
  accountMenu.value?.removeAttribute('open')
  await nextTick()
  if (!route.hash) document.getElementById('main-content')?.focus({ preventScroll: true })
})

async function signOut() {
  accountMenu.value?.removeAttribute('open')
  logoutError.value = ''
  try { if (await logout()) feedback.success('已退出登录') }
  catch (cause) { logoutError.value = errorMessage(cause, '退出失败，请重试。') }
}

function shortcuts(event: KeyboardEvent) {
  if (!session.active || event.isComposing) return
  if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey) && !document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) {
    event.preventDefault()
    searchButton.value?.focus()
    searchOpen.value = true
  }
  if (event.key === 'Escape' && accountMenu.value?.open) {
    accountMenu.value.open = false
    accountMenu.value.querySelector('summary')?.focus()
  }
}
function dismissMenus(event: PointerEvent) {
  const menu = accountMenu.value
  if (menu?.open && !menu.contains(event.target as Node)) menu.open = false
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
        <UiButton class="icon-button mobile-only" aria-label="打开目录" :aria-expanded="drawerOpen" @click="drawerOpen = true"><Menu :size="21" /></UiButton>
        <RouterLink to="/" class="brand" aria-label="知序 · 知识库首页">
          <img class="brand-mark" src="/favicon.svg" alt="" />
          <span>知序<span class="brand-subtitle">个人知识库</span></span>
        </RouterLink>
      </div>
      <UiButton ref="searchButton" class="top-search" aria-label="搜索文档" aria-keyshortcuts="Control+k Meta+k" :disabled="!session.active" @click="searchOpen = true"><Search :size="17" /><span>搜索文档…</span><kbd>Ctrl K</kbd></UiButton>
      <div class="topbar-actions">
        <nav class="section-nav" aria-label="工作区">
          <RouterLink to="/" :class="{ 'section-active': !manage && route.name !== 'profile' }"><BookOpen :size="16" /><span>阅读</span></RouterLink>
          <RouterLink to="/manage" :class="{ 'section-active': manage }"><LayoutGrid :size="16" /><span>管理</span></RouterLink>
        </nav>
        <span class="header-separator"></span>
        <UiButton class="icon-button theme-toggle" :aria-label="themeLabel" :title="themeLabel" @click="theme.toggleTheme">
          <component :is="themeIcon" :size="18" aria-hidden="true" />
        </UiButton>
        <details v-if="session.active" ref="accountMenu" class="header-menu">
          <summary class="avatar" aria-label="账号菜单"><AccountAvatar :src="session.avatarUrl" :name="session.user?.displayName ?? undefined" /></summary>
          <div class="popover account-popover">
            <span>{{ session.displayName }}</span>
            <RouterLink class="popover-link" :to="{ name: 'profile' }" @click="accountMenu?.removeAttribute('open')"><UserRound :size="15" />个人管理</RouterLink>
            <UiButton @click="signOut"><LogOut :size="15" />退出登录</UiButton>
          </div>
        </details>
      </div>
    </header>
    <aside class="workspace-sidebar"><DirectoryNav :manage="manage" /></aside>
    <main id="main-content" class="workspace-main" tabindex="-1">
      <div v-if="session.expired && route.name === 'edit'" class="notice" role="alert">
        登录已过期，编辑内容仍保留在当前页面。可先复制正文，再重新登录。
        <UiButton class="button" @click="reauthOpen = true">重新登录</UiButton>
      </div>
      <p v-if="logoutError" class="notice error" role="alert">{{ logoutError }}</p>
      <div v-if="listPage && loadState !== 'ready'" class="page page-status">
        <p v-if="loadState === 'loading'" role="status">正在加载知识库…</p>
        <template v-else><h1>无法打开知识库</h1><p>{{ treeError }}</p><UiButton class="button primary" @click="load">重试</UiButton></template>
      </div>
      <RouterView v-else v-slot="{ Component }"><component :is="Component" :key="route.path" /></RouterView>
    </main>
    <DialogTransition><SearchDialog v-if="searchOpen" @close="searchOpen = false" /></DialogTransition>
    <DialogTransition>
      <AppDialog v-if="drawerOpen" title="文档目录" variant="drawer" @close="drawerOpen = false">
        <DirectoryNav :manage="manage" @navigate="drawerOpen = false" />
      </AppDialog>
    </DialogTransition>
    <DialogTransition>
      <AppDialog v-if="reauthOpen" title="重新登录" variant="form" description="登录后即可继续保存当前草稿。" @close="reauthOpen = false">
        <LoginForm class="dialog-form" @authenticated="reauthOpen = false" />
      </AppDialog>
    </DialogTransition>
  </div>
  <FeedbackToast />
</template>
