import type { CsrfToken, ErrorBody } from './types'

const PREFIX = '/api/v1'
const TIMEOUT_MS = 15000

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly traceId?: string
  readonly fields: NonNullable<ErrorBody['fieldErrors']>

  constructor(status: number, body: ErrorBody) {
    super(body.message)
    this.status = status
    this.code = body.code
    this.traceId = body.traceId
    this.fields = body.fieldErrors ?? []
  }

  get uncertain() { return this.status === 0 || this.status === 502 || this.status === 503 || this.status === 504 }

  field(name: string) { return this.fields.find(item => item.field === name)?.message }
}

export function errorMessage(error: unknown, fallback: string) {
  if (!(error instanceof ApiError)) return fallback
  return error.fields.map(item => item.message).join(' ') || error.message
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: FormData | URLSearchParams | Record<string, unknown>
  signal?: AbortSignal
  public?: boolean
  responseType?: 'blob'
}

let csrfRequest: Promise<CsrfToken> | undefined
let onExpired: (() => void) | undefined
let sessionVersion = 0

export function onSessionExpired(callback: () => void) { onExpired = callback }
export function clearCsrf() { csrfRequest = undefined }
export function resetSessionRequests() { sessionVersion++; clearCsrf() }
export function refreshCsrf() {
  if (csrfRequest) return csrfRequest
  const pending = request<CsrfToken>('/auth/csrf', { public: true })
  csrfRequest = pending
  void pending.catch(() => { if (csrfRequest === pending) clearCsrf() })
  return pending
}

async function readError(response: Response): Promise<ApiError> {
  const body: Partial<ErrorBody> | null = await response.json().catch(() => null)
  return new ApiError(response.status, {
    code: body?.code || 'HTTP_ERROR',
    message: body?.message || (response.status >= 500 ? '知识库服务暂时不可用，请稍后重试。' : '请求失败，请重试。'),
    traceId: body?.traceId,
    fieldErrors: body?.fieldErrors,
  })
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const version = sessionVersion
  const method = options.method ?? 'GET'
  const headers = new Headers({ Accept: options.responseType === 'blob' ? 'text/markdown, application/json' : 'application/json' })
  let body: BodyInit | undefined
  if (method !== 'GET') {
    const csrf = await refreshCsrf()
    headers.set(csrf.headerName, csrf.token)
    if (options.body instanceof FormData || options.body instanceof URLSearchParams) body = options.body
    else if (options.body) {
      headers.set('Content-Type', 'application/json')
      body = JSON.stringify(options.body)
    }
  }
  const deadline = AbortSignal.timeout(TIMEOUT_MS)
  const signal = options.signal ? AbortSignal.any([deadline, options.signal]) : deadline

  try {
    const response = await fetch(PREFIX + path, { method, headers, body, signal, credentials: 'same-origin', cache: 'no-store' })
    if (response.ok) {
      if (response.status === 204) return undefined as T
      if (options.responseType === 'blob') {
        if (!/^text\/markdown(?:;|$)/i.test(response.headers.get('Content-Type') ?? '')) {
          throw new ApiError(response.status, { code: 'INVALID_EXPORT', message: '服务未返回 Markdown 文件。' })
        }
        return await response.blob() as T
      }
      return await response.json() as T
    }
    const error = await readError(response)
    if (error.status === 401 && !options.public && version === sessionVersion) onExpired?.()
    if (error.code === 'CSRF_INVALID' && version === sessionVersion) {
      clearCsrf()
      if (!options.public) {
        try { await request('/auth/me', { public: true }) }
        catch (cause) {
          if (cause instanceof ApiError && cause.status === 401) {
            if (version === sessionVersion) onExpired?.()
            throw cause
          }
        }
      }
      // The user retries the write with a fresh token. Never replay a mutation automatically.
      if (version === sessionVersion) void refreshCsrf().catch(() => {})
      throw new ApiError(403, { code: error.code, message: '会话验证令牌已失效，请重新提交。', traceId: error.traceId })
    }
    throw error
  } catch (error) {
    options.signal?.throwIfAborted()
    if (error instanceof ApiError) throw error
    throw new ApiError(0, {
      code: deadline.aborted ? 'TIMEOUT' : 'CONNECTION_ERROR',
      message: deadline.aborted ? '请求超时，请稍后重试。' : '未能获取知识库服务响应，请检查连接后重试。',
    })
  }
}
