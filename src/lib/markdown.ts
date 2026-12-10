import MarkdownIt from 'markdown-it'
import DOMPurify from 'dompurify'
import type { Token } from 'markdown-it'

const parser = new MarkdownIt({ html: false })
export interface Heading { id: string; text: string; level: number }
const slug = (text: string) => text.normalize('NFKC').toLowerCase().trim()
  .replace(/[^\p{L}\p{N}\p{M}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'section'
const decode = (value: string) => {
  try { return decodeURIComponent(value) } catch { return value }
}

function headingText(tokens: Token[] = []): string {
  return tokens.map(token => token.type === 'softbreak' ? ' ' : token.children ? headingText(token.children) : token.content).join('')
}

export function renderMarkdown(source: string) {
  const env = {}
  const tokens = parser.parse(source, env)
  const headings: Heading[] = []
  const used = new Set<string>()
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'heading_open') continue
    const text = headingText(tokens[index + 1]?.children ?? [])
    const base = `heading-${slug(text)}`
    let id = base
    for (let suffix = 2; used.has(id); suffix++) id = `${base}-${suffix}`
    used.add(id)
    token.attrSet('id', id)
    token.attrSet('tabindex', '-1')
    const level = Number(token.tag.slice(1))
    if (level >= 2 && level <= 4) headings.push({ id, text, level })
  }
  for (const token of tokens) {
    for (const child of token.children ?? []) {
      if (child.type === 'link_open') {
        const href = String(child.attrGet('href') ?? '')
        if (href.startsWith('#')) {
          const fragment = decode(href.slice(1))
          const id = used.has(fragment) ? fragment : `heading-${slug(fragment)}`
          child.attrSet('href', '#' + encodeURIComponent(id))
        } else if (/^https:\/\/[^/\\]/i.test(href)) {
          child.attrSet('rel', 'noopener noreferrer')
          child.attrSet('target', '_blank')
        } else if (!/^\/(?:docs\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})?(?:#[^\\]*)?$/i.test(href)) {
          child.attrs = null
        }
      }
      if (child.type === 'image') {
        const src = String(child.attrGet('src') ?? '')
        if (/^https:\/\/[^/\\]/i.test(src)) {
          child.attrSet('loading', 'lazy')
          child.attrSet('referrerpolicy', 'no-referrer')
        } else {
          child.type = 'text'
          child.content = `[${headingText(child.children ?? []) || '图片'}：请使用可访问的 HTTPS 图片地址]`
        }
      }
    }
  }
  const html = DOMPurify.sanitize(parser.renderer.render(tokens, parser.options, env), {
    ALLOWED_TAGS: ['h1','h2','h3','h4','h5','h6','p','ul','ol','li','blockquote','table','thead','tbody','tr','th','td','a','em','strong','s','pre','code','img','hr','br'],
    ALLOWED_ATTR: ['id','tabindex','href','rel','target','src','alt','title','loading','referrerpolicy','start','class'],
    ALLOW_DATA_ATTR: false,
  })
  return { html, headings }
}

