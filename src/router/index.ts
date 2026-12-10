import { createRouter, createWebHistory } from 'vue-router'
import { useSession } from '../stores/preferences'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: () => import('../views/LoginView.vue') },
    { path: '/', name: 'home', component: () => import('../views/HomeView.vue') },
    { path: '/docs/:id', name: 'read', component: () => import('../views/ReadView.vue') },
    { path: '/manage', name: 'manage', component: () => import('../views/ManageView.vue') },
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

router.beforeEach(to => {
  const session = useSession()
  const { active } = session
  if (to.name === 'login' && to.query.signedOut === '1' && active) {
    session.signOut()
    return { name: 'login', replace: true }
  }
  if (!active && to.name !== 'login') return { name: 'login', query: { redirect: to.fullPath } }
  if (active && to.name === 'login') return loginDestination(to.query.redirect)
})

