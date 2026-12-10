export type DirectoryId = string | null
export interface Directory { id: string; parentId: DirectoryId; name: string }
export interface Content { title: string; markdown: string }
export interface Version extends Content { number: number; publishedAt: string; note: string }
export interface DocumentRecord {
  id: string
  directoryId: DirectoryId
  draft: Content
  revision: number
  updatedAt: string
  versions: Version[]
}
export interface Library { directories: Directory[]; documents: DocumentRecord[] }

export const currentVersion = (doc: DocumentRecord) => doc.versions[0]
export const sameContent = (a: Content, b: Content) => a.title === b.title && a.markdown === b.markdown
export function documentStatus(doc: DocumentRecord) {
  const published = currentVersion(doc)
  if (!published) return '仅草稿'
  return sameContent(published, doc.draft) ? '已发布' : '有未发布修改'
}

export function directoryPath(directories: Directory[], id: DirectoryId): Directory[] {
  const path: Directory[] = []
  while (id) {
    const directory = directories.find(item => item.id === id)
    if (!directory) break
    path.unshift(directory)
    id = directory.parentId
  }
  return path
}

export const formatDate = (value: string) => new Intl.DateTimeFormat('zh-CN', {
  year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date(value)).replaceAll('/', '.')
