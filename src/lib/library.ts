import type { Content, Directory, DirectoryId, DocumentStatus, TreeNode } from '../api/types'

export interface DocumentLink {
  id: string
  directoryId: DirectoryId
  title: string
  status?: DocumentStatus
  visibleInRead?: boolean
}
export interface Library { directories: Directory[]; documents: DocumentLink[] }

export const emptyLibrary = (): Library => ({ directories: [], documents: [] })
export function flattenTree(nodes: TreeNode[]): Library {
  const library = emptyLibrary()
  function visit(items: TreeNode[], parentId: DirectoryId) {
    for (const node of items) {
      if (node.type === 'DIRECTORY') {
        library.directories.push({ id: node.id, parentId, name: node.name, visibleInRead: node.visibleInRead })
        visit(node.children, node.id)
      } else {
        library.documents.push({ id: node.id, directoryId: parentId, title: node.title, status: node.status, visibleInRead: node.visibleInRead })
      }
    }
  }
  visit(nodes, null)
  return library
}

export const sameContent = (a: Content, b: Content) => a.title === b.title && a.markdown === b.markdown
export const documentStatus = (status?: DocumentStatus) => status ? ({
  DRAFT_ONLY: '仅草稿', PUBLISHED: '已发布', PENDING_CHANGES: '有未发布修改',
})[status] : ''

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
