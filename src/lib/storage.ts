import type { Library } from './library'
import { initialLibrary } from './seed'

const STORE = 'library'
const KEY = 'content'
let database: Promise<IDBDatabase> | undefined

function openDatabase() {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('web-doc-library', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE).add(initialLibrary(), KEY)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  }).catch((error: unknown) => {
    database = undefined
    throw error
  })
  return database
}

async function transaction<T>(mode: IDBTransactionMode, update: (data: Library) => T) {
  const db = await openDatabase()
  return new Promise<{ data: Library; result: T }>((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const store = tx.objectStore(STORE)
    const request = store.get(KEY)
    let outcome: { data: Library; result: T }
    let failure: unknown
    request.onsuccess = () => {
      try {
        const data = request.result as Library
        outcome = { data, result: update(data) }
        if (mode === 'readwrite') store.put(data, KEY)
      } catch (error) {
        failure = error
        tx.abort()
      }
    }
    tx.oncomplete = () => resolve(outcome)
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('浏览器存储操作已取消。'))
  })
}

export const readLibrary = () => transaction('readonly', () => undefined).then(({ data }) => data)
export const updateLibrary = <T>(update: (data: Library) => T) => transaction('readwrite', update)

