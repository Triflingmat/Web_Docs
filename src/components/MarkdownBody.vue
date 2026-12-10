<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { renderMarkdown } from '../lib/markdown'

const props = defineProps<{ source: string }>()
const rendered = computed(() => renderMarkdown(props.source))
const router = useRouter()
const route = useRoute()

function followLink(event: MouseEvent) {
  const anchor = (event.target as Element).closest('a')
  const href = anchor?.getAttribute('href')
  if (!href || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  if (href.startsWith('/') || href.startsWith('#')) {
    event.preventDefault()
    if (href.startsWith('#') && (route.name !== 'read' || decodeURIComponent(href) === route.hash)) {
      const root = event.currentTarget as HTMLElement
      const id = decodeURIComponent(href.slice(1))
      const heading = root.querySelector<HTMLElement>('#' + CSS.escape(id))
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    } else {
      void router.push(href)
    }
  }
}
</script>

<template>
  <div class="markdown" @click="followLink" v-html="rendered.html"></div>
</template>
