import { createRouter, createWebHistory } from 'vue-router'
import { useSession } from '../stores/session'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('../views/LoginView.vue') },
    { path: '/', name: 'home', component: () => import('../views/HomeView.vue') },
    { path: '/docs/:id', name: 'read', component: () => import('../views/ReadView.vue') },
    { path: '/manage', name: 'manage', component: () => import('../views/ManageView.vue') },
    { path: '/profile', name: 'profile', component: () => import('../views/ProfileView.vue') },
    { path: '/manage/docs/:id/edit', name: 'edit', component: () => import('../views/EditView.vue') },
    { path: '/manage/docs/:id/history', name: 'history', component: () => import('../views/HistoryView.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior(to, from, savedPosition) {
    if (to.path === from.path) return
    if (savedPosition) return savedPosition
    return { top: 0 }
  },
})

export function loginDestination(value: unknown) {
  if (typeof value !== 'string' || !value.startsWith('/') || /^\/[\\/]|\\/.test(value)) return '/'
  const destination = router.resolve(value)
  return destination.name && destination.name !== 'login' && !destination.matched.some(record => record.redirect) ? destination.fullPath : '/'
}

let logoutRequested = false
export async function logout() {
  if (logoutRequested) return false
  logoutRequested = true
  try { return !await router.push({ name: 'login' }) && !useSession().active }
  finally { logoutRequested = false }
}

router.beforeEach(async to => {
  const session = useSession()
  if (to.name === 'login' && logoutRequested) {
    await session.signOut()
    return
  }
  const active = await session.ensure().catch(() => false)
  if (!active && to.name !== 'login') return { name: 'login', query: { redirect: to.fullPath } }
  if (active && to.name === 'login') return loginDestination(to.query.redirect)
})
