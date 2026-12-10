import { defineStore } from 'pinia'
import { shallowReactive } from 'vue'
import { api } from '../api'
import type { Directory, DraftDocument, ManagedResource, ReadVisibility, TreeView } from '../api/types'
import { emptyLibrary, flattenTree } from '../lib/library'

export const useLibrary = defineStore('library', () => {
  const trees = shallowReactive({ read: emptyLibrary(), manage: emptyLibrary() })
  const requests: Partial<Record<TreeView, AbortController>> = {}

  async function refresh(view: TreeView) {
    requests[view]?.abort()
    const controller = new AbortController()
    requests[view] = controller
    try {
      const { items } = await api.tree(view, controller.signal)
      if (requests[view] === controller) trees[view] = flattenTree(items)
    } catch (cause) {
      if (!controller.signal.aborted) throw cause
    } finally {
      if (requests[view] === controller) delete requests[view]
    }
  }

  function clearCache() {
    for (const view of ['read', 'manage'] as const) {
      requests[view]?.abort()
      delete requests[view]
      trees[view] = emptyLibrary()
    }
  }

  function updateDirectory(directory: Directory) {
    const tree = trees.manage
    const known = tree.directories.some(item => item.id === directory.id)
    const directories = known ? tree.directories.map(item => item.id === directory.id ? { ...item, ...directory } : item) : [...tree.directories, directory]
    trees.manage = { ...tree, directories }
    const read = trees.read
    trees.read = { ...read, directories: read.directories.map(item => item.id === directory.id ? { ...item, name: directory.name } : item) }
  }

  function updateDraft(draft: DraftDocument) {
    const tree = trees.manage
    const summary = { id: draft.id, directoryId: draft.directoryId, title: draft.title, status: draft.status }
    const known = tree.documents.some(item => item.id === draft.id)
    const documents = known ? tree.documents.map(item => item.id === draft.id ? { ...item, ...summary } : item) : [...tree.documents, summary]
    trees.manage = { ...tree, documents }
  }

  function applyVisibility(resource: ManagedResource, visibility: ReadVisibility) {
    const tree = trees.manage
    if (resource === 'directories') {
      trees.manage = { ...tree, directories: tree.directories.map(item => item.id === visibility.id ? { ...item, ...visibility } : item) }
    } else {
      trees.manage = { ...tree, documents: tree.documents.map(item => item.id === visibility.id ? { ...item, ...visibility } : item) }
    }
  }

  function remove(resource: ManagedResource, id: string) {
    for (const view of ['read', 'manage'] as const) {
      const tree = trees[view]
      trees[view] = resource === 'directories'
        ? { ...tree, directories: tree.directories.filter(item => item.id !== id) }
        : { ...tree, documents: tree.documents.filter(item => item.id !== id) }
    }
  }

  return { trees, refresh, clearCache, updateDirectory, updateDraft, applyVisibility, remove }
})
