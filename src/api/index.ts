import { resetSessionRequests, refreshCsrf, request } from './http'
import type {
  Content, Credentials, CurrentUser, Directory, DirectoryId, DraftDocument, ManagedResource, Page,
  PasswordUpdate, ProfileUpdate, Publication, PublishedDocument, ReadVisibility, SearchHit, TreeNode, TreeView, VersionDetail, VersionSummary,
  WritingActivity,
} from './types'

const documentPath = (id: string) => '/documents/' + encodeURIComponent(id)
const versionPath = (id: string, versionNo: number) => documentPath(id) + '/versions/' + versionNo
const managedPath = (resource: ManagedResource, id: string) => '/' + resource + '/' + encodeURIComponent(id)
const pagination = (page: number, size: number) => ({ page: String(page), size: String(size) })

export const api = {
  async signIn(credentials: Credentials) {
    await request<void>('/auth/login', {
      method: 'POST', public: true,
      body: new URLSearchParams({ username: credentials.username, password: credentials.password }),
    })
    resetSessionRequests()
    void refreshCsrf().catch(() => {})
  },
  me: () => request<CurrentUser>('/auth/me', { public: true }),
  updateProfile: (body: ProfileUpdate) => request<CurrentUser>('/auth/profile', { method: 'PATCH', body: { ...body } }),
  updatePassword: (body: PasswordUpdate) => request<void>('/auth/password', { method: 'PUT', body: { ...body } }),
  uploadAvatar(file: File) {
    const body = new FormData()
    body.append('file', file)
    return request<CurrentUser>('/auth/avatar', { method: 'POST', body })
  },
  async signOut() {
    await request<void>('/auth/logout', { method: 'POST' })
    resetSessionRequests()
  },
  tree: (view: TreeView, signal?: AbortSignal) => request<{ items: TreeNode[] }>('/tree?view=' + view, { signal }),
  writingActivity: (signal?: AbortSignal) => request<WritingActivity>('/documents/writing-activity', { signal }),
  createDirectory: (parentId: DirectoryId, name: string) =>
    request<Directory>('/directories', { method: 'POST', body: { parentId, name } }),
  renameDirectory: (id: string, name: string) =>
    request<Directory>(managedPath('directories', id), { method: 'PATCH', body: { name } }),
  moveDirectory: (id: string, parentId: DirectoryId, name: string) =>
    request<Directory>(managedPath('directories', id) + '/location', { method: 'PATCH', body: { parentId, name } }),
  deleteResource: (resource: ManagedResource, id: string) =>
    request<void>(managedPath(resource, id), { method: 'DELETE' }),
  updateReadVisibility: (resource: ManagedResource, id: string, visibleInRead: boolean) =>
    request<ReadVisibility>(managedPath(resource, id) + '/visibility', { method: 'PATCH', body: { visibleInRead } }),
  createDocument: (directoryId: DirectoryId, title: string) =>
    request<DraftDocument>('/documents', { method: 'POST', body: { directoryId, title } }),
  importDocument(directoryId: DirectoryId, title: string, file: File) {
    const body = new FormData()
    body.append('file', file)
    if (directoryId) body.append('directoryId', directoryId)
    if (title) body.append('title', title)
    return request<DraftDocument>('/documents/import', { method: 'POST', body })
  },
  published: (id: string, signal?: AbortSignal) => request<PublishedDocument>(documentPath(id), { signal }),
  draft: (id: string, signal?: AbortSignal) => request<DraftDocument>(documentPath(id) + '/draft', { signal }),
  exportDocument: (id: string) => request<Blob>(documentPath(id) + '/export', { responseType: 'blob' }),
  save: (id: string, draftRevision: number, content: Content) =>
    request<DraftDocument>(documentPath(id) + '/draft', { method: 'PUT', body: { ...content, draftRevision } }),
  publish: (id: string, draftRevision: number, changeNote?: string) =>
    request<Publication>(documentPath(id) + '/publish', { method: 'POST', body: { draftRevision, changeNote } }),
  versions: (id: string, page: number, size: number, signal?: AbortSignal) =>
    request<Page<VersionSummary>>(documentPath(id) + '/versions?' + new URLSearchParams(pagination(page, size)), { signal }),
  version: (id: string, versionNo: number, signal?: AbortSignal) =>
    request<VersionDetail>(versionPath(id, versionNo), { signal }),
  exportVersion: (id: string, versionNo: number) =>
    request<Blob>(versionPath(id, versionNo) + '/export', { responseType: 'blob' }),
  restore: (id: string, versionNo: number, draftRevision: number) =>
    request<DraftDocument>(versionPath(id, versionNo) + '/restore', { method: 'POST', body: { draftRevision } }),
  search: (q: string, page: number, size: number, signal?: AbortSignal) =>
    request<Page<SearchHit>>('/search?' + new URLSearchParams({ q, ...pagination(page, size) }), { signal }),
}
