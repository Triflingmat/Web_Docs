<script setup lang="ts">
import { Chart } from '@antv/g2'
import { ref, watch } from 'vue'

const props = defineProps<{ words: { text: string; value: number }[] }>()
const container = ref<HTMLDivElement>()
const rendered = ref(false)

watch([container, () => props.words], async ([element, words], _, onCleanup) => {
  rendered.value = false
  if (!element || !words.length) return

  const chart = new Chart({
    container: element,
    width: element.clientWidth,
    height: element.clientHeight,
  })
  const resize = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = element
    if (width && height) void chart.changeSize(width, height)
  })
  let disposed = false
  onCleanup(() => {
    disposed = true
    resize.disconnect()
    chart.destroy()
  })

  chart.options({
    type: 'wordCloud',
    layout: { spiral: 'rectangular', fontSize: [16, 48] },
    data: words,
    encode: { text: 'text', value: 'value', color: 'text' },
    legend: false,
    tooltip: false,
    animate: false,
  })
  resize.observe(element)
  await chart.render()
  if (!disposed) rendered.value = true
}, { flush: 'post' })
</script>

<template>
  <div ref="container" class="word-cloud" :data-rendered="rendered" role="img" aria-label="文档目录和菜单词云" />
</template>

<style scoped>
.word-cloud {
  width: 100%;
  height: 100%;
}
</style>
