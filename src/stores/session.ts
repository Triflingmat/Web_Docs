import { computed, shallowRef } from 'vue'
import { defineStore } from 'pinia'
import { api } from '../api'
import { ApiError, onSessionExpired, resetSessionRequests } from '../api/http'
import type { Credentials } from '../api/types'

export const useSession = defineStore('session', () => {
  const username = shallowRef('')
  const expired = shallowRef(false)
  const active = computed(() => !!username.value)
  let checked = false
  let checking: Promise<boolean> | undefined

  onSessionExpired(() => {
    if (!checked || !active.value) return
    resetSessionRequests()
    username.value = ''
    expired.value = true
  })

  function ensure() {
    if (checked) return Promise.resolve(active.value)
    checking ??= api.me().then(user => {
      username.value = user.username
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
    username.value = credentials.username
    checked = true
    expired.value = false
  }

  async function signOut() {
    try { await api.signOut() }
    catch (error) { if (!(error instanceof ApiError) || error.status !== 401) throw error }
    username.value = ''
    checked = true
    expired.value = false
  }

  return { username, active, expired, ensure, signIn, signOut }
})
