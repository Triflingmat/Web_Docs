import type { Library } from './library'

const folders = [
  { id: '333888f0-ac3c-4ef4-aaa1-d396c4211001', parentId: null, name: '使用指南' },
  { id: '333888f0-ac3c-4ef4-aaa1-d396c4211002', parentId: null, name: '开发笔记' },
  { id: '333888f0-ac3c-4ef4-aaa1-d396c4211003', parentId: null, name: '参考资料' },
]

const entries = [
  [0, '快速入门', '## 工作区概览\n\n这里是你的个人知识库。你可以按主题整理文档，通过目录浏览，或搜索已发布的内容。\n\n## 创建第一篇文档\n\n1. 打开右上方的 **管理**。\n2. 选择一个目录，点击 **新建文档**。\n3. 在编辑器输入 Markdown，查看实时预览。\n\n### 保存草稿\n\n编辑器会自动保存。也可以使用 `Ctrl / ⌘ + S` 立即保存。\n\n## 发布与更新\n\n点击 **发布** 后，文档会出现在阅读目录和搜索结果中。使用 **版本历史** 可以查看旧版本，并将它恢复为草稿。'],
  [0, 'Markdown 写作指南', '## 标题与排版\n\n用井号组织段落，用双星号为文字添加 **重点**。\n\n> 将较长的文档拆分为可通过大纲定位的小节。\n\n## 表格与代码\n\n| 标记 | 用途 |\n| --- | --- |\n| `##` | 二级标题 |\n| `>` | 引用 |\n\n```ts\nconst message = "你好，知识库"\nconsole.log(message)\n```'],
  [0, '整理文档与目录', '## 规划目录\n\n先按主题分组，再为需要细分的主题建立子目录。\n\n## 导入已有内容\n\n在管理页选择 **导入 Markdown**，将本地 UTF-8 文件保存为草稿。'],
  [1, 'Vue 3 实践笔记', '## 组件状态\n\n用 `ref` 保存可变数据，用 `computed` 表达派生状态。\n\n## 组合式函数\n\n共享具有独立职责的有状态逻辑，例如主题切换或搜索。'],
  [1, 'TypeScript 常用模式', '## 类型收窄\n\n检查判别字段，让 TypeScript 推导联合类型当前的成员。\n\n## 工具类型\n\n`Pick` 用于选取字段，`Partial` 将字段转为可选。'],
  [2, '常用资源与链接', '## 开发参考\n\n- [Vue 官方指南](https://vuejs.org/guide/)\n- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/)\n\n## 写作参考\n\n- [CommonMark](https://commonmark.org/)'],
] as const

export const startId = '333888f0-ac3c-4ef4-aaa1-d396c4212001'
export function initialLibrary(): Library {
  return {
    directories: folders,
    documents: entries.map(([folder, title, markdown], index) => {
      const date = `2026-12-0${8 - index}T04:00:00.000Z`
      return {
        id: `333888f0-ac3c-4ef4-aaa1-d396c421200${index + 1}`,
        directoryId: folders[folder]!.id,
        draft: { title, markdown },
        revision: 1,
        updatedAt: date,
        versions: [{ number: 1, title, markdown, publishedAt: date, note: '初次发布' }],
      }
    }),
  }
}
