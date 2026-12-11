export function downloadMarkdown(blob: Blob, title: string, versionNo?: number) {
  const name = Array.from(title).slice(0, 60).join('')
    .replace(/[<>:"/\\|?*\p{Cc}]/gu, '_').replace(/\.md$/i, '').replace(/^[ .]+|[ .]+$/g, '')
  const fileName = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) ? '_' + name : name
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = (fileName || '文档') + (versionNo === undefined ? '' : '-V' + versionNo) + '.md'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
