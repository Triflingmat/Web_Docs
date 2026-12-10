import { defineStore } from 'pinia'
import { computed, shallowRef } from 'vue'
import { currentVersion, sameContent } from '../lib/library'
import type { Content, DirectoryId, DocumentRecord, Library } from '../lib/library'
import { readLibrary, updateLibrary } from '../lib/storage'
import { useSession } from './preferences'

export class DraftConflict extends Error {
  readonly latest: DocumentRecord
  constructor(latest: DocumentRecord) {
    super('此草稿已在其他标签页中更新。')
    this.latest = latest
  }
}
function requireDocument(data: Library, id: string, revision: number) {
  const doc = data.documents.find(item => item.id === id)
  if (!doc) throw new Error('找不到此文档。')
  if (doc.revision !== revision) throw new DraftConflict(doc)
  return doc
}

export const useLibrary = defineStore('library', () => {
  const data = shallowRef<Library>({ directories: [], documents: [] })
  const published = computed(() => data.value.documents.filter(doc => currentVersion(doc)))
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('web-doc-library') : undefined
  let readGeneration = 0

  async function refresh() {
    const generation = ++readGeneration
    const latest = await readLibrary()
    if (generation === readGeneration) data.value = latest
  }

  channel?.addEventListener('message', () => {
    if (useSession().active) void refresh().catch(console.error)
  })

  function clearCache() {
    readGeneration++
    data.value = { directories: [], documents: [] }
  }

  async function write<T>(update: (library: Library) => T) {
    const { data: latest, result } = await updateLibrary(update)
    readGeneration++
    data.value = latest
    channel?.postMessage('updated')
    return result
  }

  function createDirectory(parentId: DirectoryId, name: string) {
    return write(library => {
      const normalized = name.trim()
      if (!normalized) throw new Error('请输入目录名称。')
      if (library.directories.some(item => item.parentId === parentId && item.name === normalized)) {
        throw new Error('同级目录已使用这个名称，请修改后重试。')
      }
      const directory = { id: crypto.randomUUID(), parentId, name: normalized }
      library.directories.push(directory)
      return directory
    })
  }

  function createDocument(directoryId: DirectoryId, draft: Content) {
    return write(library => {
      const doc = { id: crypto.randomUUID(), directoryId, draft, revision: 1, updatedAt: new Date().toISOString(), versions: [] }
      library.documents.push(doc)
      return doc
    })
  }

  function save(id: string, revision: number, draft: Content) {
    return write(library => {
      const doc = requireDocument(library, id, revision)
      doc.draft = draft
      doc.revision++
      doc.updatedAt = new Date().toISOString()
      return doc
    })
  }

  function publish(id: string, revision: number, note: string) {
    return write(library => {
      const doc = requireDocument(library, id, revision)
      const previous = currentVersion(doc)
      if (previous && sameContent(doc.draft, previous)) return { version: previous, revision: doc.revision }
      const version = { ...doc.draft, number: (previous?.number ?? 0) + 1, note, publishedAt: new Date().toISOString() }
      doc.versions.unshift(version)
      doc.revision++
      return { version, revision: doc.revision }
    })
  }

  return { data, published, refresh, clearCache, createDirectory, createDocument, save, publish }
})



