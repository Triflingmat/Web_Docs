import { randomUUID } from 'node:crypto'
import type { BrowserContext } from '@playwright/test'
import type { Content, CurrentUser, Directory, DirectoryId, DraftDocument, TreeNode, VersionDetail } from '../../src/api/types'
import { directoryPath, sameContent } from '../../src/lib/library'

const guides = '333888f0-ac3c-4ef4-aaa1-d396c4211001'
export const starterId = '333888f0-ac3c-4ef4-aaa1-d396c4212001'
export const testCredentials = {
  username: process.env.KB_E2E_USERNAME || 'fixture-user',
  password: process.env.KB_E2E_PASSWORD || 'fixture-password',
}
export const starterDocs = [
  { title: '快速入门', markdown: '## 工作区概览\n\n### 保存草稿\n\n样例正文。' },
  { title: 'Markdown 写作指南', markdown: '## 写作\n\n表格与代码。' },
  { title: 'TypeScript 常用模式', markdown: '## 工具类型\n\n样例正文。' },
]

export async function installApiFixture(context: BrowserContext) {
  const directories: Directory[] = [{ id: guides, parentId: null, name: '使用指南' }]
  const drafts = new Map<string, DraftDocument>()
  const versions = new Map<string, VersionDetail[]>()
  const documentVisibility = new Map<string, boolean>()
  let publicationCount = 0
  let signedIn = false
  const user: CurrentUser = { username: testCredentials.username, displayName: '知识库管理员', avatarUrl: null }
  let password = testCredentials.password
  let avatar: File | undefined
  let token = randomUUID()
  const date = () => new Date().toISOString()
  const latest = (id: string) => versions.get(id)?.[0]
  function readable(draft: DraftDocument) {
    return documentVisibility.get(draft.id) !== false && directoryPath(directories, draft.directoryId).every(dir => dir.visibleInRead !== false)
  }
  const create = (id: string, directoryId: DirectoryId, content: Content): DraftDocument =>
    ({ ...content, id, directoryId, draftRevision: 1, publishedVersionNo: null, status: 'DRAFT_ONLY', updatedAt: date() })
  function publish(draft: DraftDocument, note: string | null) {
    const previous = latest(draft.id)
    if (previous && sameContent(previous, draft)) return { version: previous, created: false, draftRevision: draft.draftRevision }
    const version: VersionDetail = {
      id: draft.id, directoryId: draft.directoryId, title: draft.title, markdown: draft.markdown,
      versionNo: (previous?.versionNo ?? 0) + 1, publishedAt: date(), publishedBy: testCredentials.username, changeNote: note,
    }
    versions.set(draft.id, [version, ...versions.get(draft.id) ?? []])
    publicationCount++
    draft.publishedVersionNo = version.versionNo
    draft.draftRevision++
    draft.status = 'PUBLISHED'
    return { version, created: true, draftRevision: draft.draftRevision }
  }
  for (const [index, content] of starterDocs.entries()) {
    const id = index === 0 ? starterId : randomUUID()
    const draft = create(id, guides, content)
    drafts.set(id, draft)
    publish(draft, null)
  }

  function tree(parentId: DirectoryId, manage: boolean): TreeNode[] {
    const items: TreeNode[] = []
    for (const dir of directories.filter(item => item.parentId === parentId)) {
      if (!manage && dir.visibleInRead === false) continue
      const children = tree(dir.id, manage)
      if (manage || children.length) items.push({ type: 'DIRECTORY', id: dir.id, name: dir.name, children, visibleInRead: dir.visibleInRead })
    }
    for (const draft of drafts.values()) {
      if (draft.directoryId !== parentId) continue
      const version = latest(draft.id)
      if (manage) items.push({ type: 'DOCUMENT', id: draft.id, title: draft.title, status: draft.status, visibleInRead: documentVisibility.get(draft.id) })
      else if (version) items.push({ type: 'DOCUMENT', id: draft.id, title: version.title })
    }
    return items
  }

  await context.route('**/api/v1/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.slice('/api/v1'.length)
    const method = request.method()
    const json = (value: unknown, status = 200) => route.fulfill({ status, json: value })
    const problem = (status: number, code: string, message: string) => json({ code, message }, status)
    const page = Number(url.searchParams.get('page') ?? 1)
    const size = Number(url.searchParams.get('size') ?? 20)
    const paginate = <T>(items: T[]) => ({ items: items.slice((page - 1) * size, page * size), total: items.length, page, size })

    if (path === '/auth/csrf') return json({ headerName: 'X-CSRF-TOKEN', token })
    if (method !== 'GET' && request.headers()['x-csrf-token'] !== token) return problem(403, 'CSRF_INVALID', 'CSRF 令牌已失效。')
    if (path === '/auth/login') {
      const credentials = new URLSearchParams(request.postData() ?? '')
      if (credentials.get('username') !== user.username || credentials.get('password') !== password) {
        return problem(401, 'INVALID_CREDENTIALS', '账号或密码不匹配。')
      }
      signedIn = true
      token = randomUUID()
      return route.fulfill({ status: 204 })
    }
    if (!signedIn) return problem(401, 'UNAUTHENTICATED', '请先登录。')
    if (path === '/auth/me') return json(user)
    if (path === '/auth/profile' && method === 'PATCH') {
      const data = request.postDataJSON()
      if (data.username !== user.username && data.currentPassword !== password) {
        return problem(400, 'CURRENT_PASSWORD_INVALID', '当前密码不匹配。')
      }
      user.username = data.username
      user.displayName = data.displayName
      return json(user)
    }
    if (path === '/auth/password' && method === 'PUT') {
      const data = request.postDataJSON()
      if (data.currentPassword !== password) return problem(400, 'CURRENT_PASSWORD_INVALID', '当前密码不匹配。')
      password = data.newPassword
      return route.fulfill({ status: 204 })
    }
    if (path === '/auth/avatar') {
      if (method === 'POST') {
        const multipart = new Request(url, { method, headers: request.headers(), body: new Uint8Array(request.postDataBuffer()!) })
        const file = (await multipart.formData()).get('file')
        if (!(file instanceof File)) return problem(400, 'INVALID_AVATAR', '请选择图片。')
        avatar = file
        user.avatarUrl = '/api/v1/auth/avatar?v=' + randomUUID()
        return json(user)
      }
      if (avatar) return route.fulfill({ contentType: avatar.type, body: Buffer.from(await avatar.arrayBuffer()) })
      return problem(404, 'AVATAR_NOT_FOUND', '尚未上传头像。')
    }
    if (path === '/auth/logout') {
      signedIn = false
      token = randomUUID()
      return route.fulfill({ status: 204 })
    }
    if (path === '/tree') return json({ items: tree(null, url.searchParams.get('view') === 'manage') })
    if (path === '/documents/writing-activity') {
      const timeZone = 'Asia/Shanghai'
      const endDate = new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date())
      const start = new Date(endDate + 'T00:00:00Z')
      start.setUTCDate(start.getUTCDate() + 1)
      start.setUTCFullYear(start.getUTCFullYear() - 1)
      // The fixture creates and publishes its documents on the day the test runs.
      const totalDocuments = publicationCount
      const writingDays = Number(totalDocuments > 0)
      return json({
        startDate: start.toISOString().slice(0, 10), endDate, timeZone, totalDocuments,
        writingDays, consecutiveDays: writingDays,
        days: writingDays ? [{ date: endDate, documentCount: totalDocuments }] : [],
      })
    }
    if (path === '/directories') {
      const values = request.postDataJSON()
      if (directories.some(dir => dir.parentId === values.parentId && dir.name === values.name)) return problem(409, 'DIRECTORY_NAME_CONFLICT', '同级目录已存在。')
      const directory = { ...values, id: randomUUID() }
      directories.push(directory)
      return json(directory, 201)
    }
    const directoryMatch = /^\/directories\/([^/]+)(\/visibility|\/location)?$/.exec(path)
    if (directoryMatch) {
      const directory = directories.find(item => item.id === directoryMatch[1])
      if (!directory) return problem(404, 'DIRECTORY_NOT_FOUND', '目录不存在。')
      if (method === 'DELETE') {
        if (directories.some(item => item.parentId === directory.id) || [...drafts.values()].some(item => item.directoryId === directory.id)) {
          return problem(409, 'DIRECTORY_NOT_EMPTY', '目录仍有内容，请先清空。')
        }
        directories.splice(directories.indexOf(directory), 1)
        return route.fulfill({ status: 204 })
      }
      if (directoryMatch[2] === '/visibility') {
        const { visibleInRead } = request.postDataJSON()
        directory.visibleInRead = visibleInRead
        return json({ id: directory.id, visibleInRead })
      }
      const { name, parentId: requestedParent } = request.postDataJSON()
      const parentId: DirectoryId = directoryMatch[2] === '/location' ? requestedParent : directory.parentId
      if (parentId && !directories.some(dir => dir.id === parentId)) return problem(404, 'PARENT_DIRECTORY_NOT_FOUND', '父目录不存在。')
      if (directoryPath(directories, parentId).some(dir => dir.id === directory.id)) return problem(409, 'DIRECTORY_MOVE_CYCLE', '不能移入自身或下级目录。')
      if (directories.some(dir => dir !== directory && dir.parentId === parentId && dir.name === name)) {
        return problem(409, 'DIRECTORY_NAME_CONFLICT', '同级目录已存在。')
      }
      directory.name = name
      directory.parentId = parentId
      return json(directory)
    }
    if (path === '/documents' || path === '/documents/import') {
      let directoryId: DirectoryId, title: string, markdown = ''
      if (path.endsWith('/import')) {
        const multipart = new Request(url, { method, headers: request.headers(), body: new Uint8Array(request.postDataBuffer()!) })
        const form = await multipart.formData()
        const file = form.get('file') as File
        directoryId = form.get('directoryId') as DirectoryId
        title = (form.get('title') as string | null) ?? file.name.slice(0, -3)
        try { markdown = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()) }
        catch { return problem(400, 'INVALID_FILE_ENCODING', '文件必须使用 UTF-8 编码。') }
      } else {
        const data = request.postDataJSON()
        directoryId = data.directoryId
        title = data.title
      }
      const draft = create(randomUUID(), directoryId, { title, markdown })
      drafts.set(draft.id, draft)
      return json(draft, 201)
    }
    if (path === '/search') {
      const query = (url.searchParams.get('q') ?? '').toLowerCase()
      return json(paginate([...versions.values()].map(items => items[0]!).filter(version =>
        readable(drafts.get(version.id)!) && (version.title + '\n' + version.markdown).toLowerCase().includes(query),
      ).map(version => ({
        id: version.id, title: version.title, snippet: version.markdown.slice(0, 160),
        versionNo: version.versionNo, publishedAt: version.publishedAt,
        breadcrumb: directoryPath(directories, version.directoryId).map(({ id, name }) => ({ id, name })),
      }))))
    }

    const [, resource, id, operation, versionNo, action] = path.split('/')
    const draft = id && drafts.get(id)
    if (resource !== 'documents' || !id || !draft) return problem(404, 'DOCUMENT_NOT_FOUND', '文档不存在。')
    const history = versions.get(id) ?? []
    const selected = history.find(item => item.versionNo === Number(versionNo))
    if (method === 'GET') {
      if (operation === 'draft') return json(draft)
      if (operation === 'export') return route.fulfill({ contentType: 'text/markdown; charset=utf-8', body: draft.markdown })
      if (operation === 'versions' && !versionNo) return json(paginate(history))
      if (operation === 'versions' && action === 'export' && selected) {
        return route.fulfill({ contentType: 'text/markdown; charset=utf-8', body: selected.markdown })
      }
      if (operation === 'versions') return selected ? json(selected) : problem(404, 'VERSION_NOT_FOUND', '版本不存在。')
      return history[0] && readable(draft) ? json(history[0]) : problem(404, 'DOCUMENT_NOT_PUBLISHED', '文档尚未发布或已隐藏。')
    }
    if (method === 'DELETE' && !operation) {
      drafts.delete(id)
      versions.delete(id)
      documentVisibility.delete(id)
      return route.fulfill({ status: 204 })
    }
    if (method === 'PATCH' && operation === 'visibility') {
      const { visibleInRead } = request.postDataJSON()
      documentVisibility.set(id, visibleInRead)
      return json({ id, visibleInRead })
    }
    const data = request.postDataJSON()
    if (data.draftRevision !== draft.draftRevision) return problem(409, 'DRAFT_CONFLICT', '草稿已被更新。')
    if (operation === 'publish') {
      if (!draft.markdown.trim()) return problem(400, 'EMPTY_DOCUMENT', '请填写正文。')
      return json(publish(draft, data.changeNote ?? null))
    }
    const source: Content | undefined = operation === 'draft' ? data : action === 'restore' ? selected : undefined
    if (!source) return problem(404, 'VERSION_NOT_FOUND', '版本不存在。')
    if (!sameContent(source, draft)) {
      draft.title = source.title
      draft.markdown = source.markdown
      draft.draftRevision++
      draft.updatedAt = date()
    }
    const version = history[0]
    draft.status = !version ? 'DRAFT_ONLY' : sameContent(version, draft) ? 'PUBLISHED' : 'PENDING_CHANGES'
    return json(draft)
  })
}
