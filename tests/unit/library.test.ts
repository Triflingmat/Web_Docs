import { describe, expect, it } from 'vitest'
import { directoryPath, documentStatus, flattenTree } from '../../src/lib/library'

describe('知识库目录和状态', () => {
  it('保留服务端草稿状态和当前阅读标题', () => {
    const { documents } = flattenTree([
      { type: 'DOCUMENT', id: 'draft', title: '草稿标题', status: 'PENDING_CHANGES' },
      { type: 'DOCUMENT', id: 'published', title: '发布标题' },
    ])
    expect(documentStatus(documents[0]?.status)).toBe('有未发布修改')
    expect(documentStatus('PUBLISHED')).toBe('已发布')
    expect(documentStatus('DRAFT_ONLY')).toBe('仅草稿')
    expect(documents[1]).toMatchObject({ title: '发布标题', directoryId: null })
  })

  it('展开嵌套目录并从根目录开始返回完整路径', () => {
    const { directories, documents } = flattenTree([
      { type: 'DIRECTORY', id: 'root', name: '父目录', children: [
        { type: 'DIRECTORY', id: 'child', name: '子目录', children: [
          { type: 'DOCUMENT', id: 'doc', title: '文档' },
        ] },
      ] },
    ])
    expect(directoryPath(directories, documents[0]!.directoryId).map(item => item.name)).toEqual(['父目录', '子目录'])
    expect(directoryPath(directories, null)).toEqual([])
  })
})
