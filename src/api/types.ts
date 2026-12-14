export type DirectoryId = string | null
export type TreeView = 'read' | 'manage'
export type DocumentStatus = 'DRAFT_ONLY' | 'PUBLISHED' | 'PENDING_CHANGES'

export interface Credentials { username: string; password: string }
export interface CurrentUser { username: string; displayName?: string | null; avatarUrl?: string | null }
export interface ProfileUpdate { displayName: string; username: string; currentPassword?: string }
export interface PasswordUpdate { currentPassword: string; newPassword: string }
export type ResourceAction = 'rename' | 'visibility' | 'delete'
export interface CsrfToken { headerName: string; token: string }
export interface FieldError { field: string; message: string }
export interface ErrorBody {
  code: string
  message: string
  traceId?: string
  fieldErrors?: FieldError[]
}

export type ManagedResource = 'directories' | 'documents'
export interface ReadVisibility { id: string; visibleInRead: boolean }
export interface Directory { id: string; parentId: DirectoryId; name: string; visibleInRead?: boolean }
export interface TreeDirectory { type: 'DIRECTORY'; id: string; name: string; children: TreeNode[]; visibleInRead?: boolean }
export interface TreeDocument { type: 'DOCUMENT'; id: string; title: string; status?: DocumentStatus; visibleInRead?: boolean }
export type TreeNode = TreeDirectory | TreeDocument

export interface WritingDay { date: string; documentCount: number }
export interface WritingActivity {
  startDate: string
  endDate: string
  timeZone: string
  totalDocuments: number
  writingDays: number
  consecutiveDays: number
  days: WritingDay[]
}

export interface Content { title: string; markdown: string }
export interface DraftDocument extends Content {
  id: string
  directoryId: DirectoryId
  draftRevision: number
  publishedVersionNo: number | null
  status: DocumentStatus
  updatedAt: string
}
export interface PublishedDocument extends Content {
  id: string
  directoryId: DirectoryId
  versionNo: number
  publishedAt: string
}
export interface VersionSummary {
  versionNo: number
  title: string
  publishedAt: string
  publishedBy: string
  changeNote: string | null
}
export interface VersionDetail extends PublishedDocument {
  publishedBy: string
  changeNote: string | null
}
export interface Publication { draftRevision: number; version: VersionSummary; created: boolean }
export interface Page<T> { items: T[]; page: number; size: number; total: number }
export interface SearchHit {
  id: string
  title: string
  breadcrumb: Pick<Directory, 'id' | 'name'>[]
  snippet: string
  versionNo: number
  publishedAt: string
}
