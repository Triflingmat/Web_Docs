import { describe, expect, it } from 'vitest'
import { currentVersion, directoryPath, documentStatus } from '../../src/lib/library'
import { initialLibrary } from '../../src/lib/seed'

describe('知识库文档状态', () => {
  it('发布版标题独立于未发布的草稿', () => {
    const document = initialLibrary().documents[0]!
    expect(documentStatus(document)).toBe('已发布')
    document.draft.title = '新标题'
    expect(documentStatus(document)).toBe('有未发布修改')
    expect(currentVersion(document)?.title).toBe('快速入门')
    document.versions = []
    expect(documentStatus(document)).toBe('仅草稿')
  })

  it('从根目录开始返回完整路径', () => {
    const { directories } = initialLibrary()
    const parent = directories[0]!
    const child = { id: 'child', name: '子目录', parentId: parent.id }
    expect(directoryPath([...directories, child], child.id)).toEqual([parent, child])
    expect(directoryPath(directories, null)).toEqual([])
  })
})
