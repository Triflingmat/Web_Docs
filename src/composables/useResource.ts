import { onScopeDispose, ref, shallowRef } from 'vue'
import { ApiError } from '../api/http'

export function useResource<T>(fetchResource: (signal: AbortSignal) => Promise<T>) {
  const value = shallowRef<T>()
  const loading = ref(true)
  const error = shallowRef<unknown>()
  let request: AbortController | undefined

  async function load() {
    request?.abort()
    const controller = new AbortController()
    request = controller
    loading.value = true
    error.value = undefined
    value.value = undefined
    try {
      const result = await fetchResource(controller.signal)
      if (!controller.signal.aborted) value.value = result
    } catch (cause) {
      if (!controller.signal.aborted) error.value = cause
    } finally { if (!controller.signal.aborted) loading.value = false }
  }

  onScopeDispose(() => request?.abort())
  return { value, loading, error, load }
}

export const notFound = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.status === 400)
