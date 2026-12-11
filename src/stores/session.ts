import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { api } from '../api'
import { ApiError, onSessionExpired, resetSessionRequests } from '../api/http'
import type { Credentials, CurrentUser } from '../api/types'

export const useSession = defineStore('session', () => {
  const user = shallowRef<CurrentUser>()
  const expired = shallowRef(false)
  const active = computed(() => !!user.value)
  const displayName = computed(() => user.value?.displayName?.trim() || '未设置用户名')
  const avatarUrl = computed(() => {
    const value = user.value?.avatarUrl
    return value && /^\/api\/v1\/auth\/avatar(?:\?v=[\w-]+)?$/.test(value) ? value : ''
  })
  let checked = false
  let checking: Promise<boolean> | undefined

  onSessionExpired(() => {
    if (!checked || !active.value) return
    resetSessionRequests()
    user.value = undefined
    expired.value = true
  })

  function ensure() {
    if (checked) return Promise.resolve(active.value)
    checking ??= api.me().then(account => {
      user.value = account
      checked = true
      return true
    }).catch((error: unknown) => {
      if (!(error instanceof ApiError) || error.status !== 401) throw error
      checked = true
      return false
    }).finally(() => { checking = undefined })
    return checking
  }

  async function signIn(credentials: Credentials) {
    await api.signIn(credentials)
    user.value = await api.me()
    checked = true
    expired.value = false
  }

  async function signOut() {
    try { await api.signOut() }
    catch (error) { if (!(error instanceof ApiError) || error.status !== 401) throw error }
    user.value = undefined
    checked = true
    expired.value = false
  }

  function updateUser(value: CurrentUser) {
    if (active.value) user.value = value
  }

  return { user, displayName, avatarUrl, active, expired, ensure, signIn, signOut, updateUser }
})
