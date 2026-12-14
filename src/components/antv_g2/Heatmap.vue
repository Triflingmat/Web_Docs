<script setup lang="ts">
import { Chart } from '@antv/g2'
import { computed, ref, watch } from 'vue'
import type { WritingActivity } from '../../api/types'

const props = defineProps<{ activity: WritingActivity }>()
const calendarHeight = 136
const minChartScale = 0.9
const maxChartScale = 1.5
const cellSize = 9.25
const cellStep = 12.08
const monthGap = 4.5
const colorSteps = [10, 5, 3, 1, 0]
const colors = ['#008024', '#01b328', '#4dd161', '#aff0b4', '#f5f5f5']

function buildCalendar(activity: WritingActivity) {
  // 服务端已按统计时区分日，前端用 UTC 运算避免浏览器时区改变日期。
  const firstDate = new Date(`${activity.startDate}T00:00:00Z`)
  const lastDate = new Date(`${activity.endDate}T00:00:00Z`)
  const counts = new Map(activity.days.map(day => [day.date, day.documentCount]))
  const days: { date: string; count: number; level: number; x: number; x1: number; y: number; y1: number }[] = []
  const months: { label: string; x: number; y: number }[] = []
  let left = 0

  for (let start = new Date(firstDate); start <= lastDate;) {
    const year = start.getUTCFullYear()
    const month = start.getUTCMonth()
    const monthEnd = new Date(Date.UTC(year, month + 1, 0))
    const lastDay = monthEnd <= lastDate ? monthEnd.getUTCDate() : lastDate.getUTCDate()
    const firstDay = start.getUTCDate()
    const offset = (start.getUTCDay() + 6) % 7
    const columns = Math.ceil((offset + lastDay - firstDay + 1) / 7)

    for (let day = firstDay; day <= lastDay; day++) {
      const position = offset + day - firstDay
      const x = left + Math.floor(position / 7) * cellStep
      const y = 11 + (position % 7) * cellStep
      const date = new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10)
      const count = counts.get(date) ?? 0
      const level = colorSteps.find(step => count >= step) ?? 0
      days.push({ date, count, level, x, x1: x + cellSize, y, y1: y + cellSize })
    }

    const monthWidth = (columns - 1) * cellStep + cellSize
    months.push({ label: `${month + 1}月`, x: left + monthWidth / 2, y: 108 })
    left += columns * cellStep + monthGap
    start = new Date(Date.UTC(year, month + 1, 1))
  }

  return { days, months, width: left - monthGap + 30 }
}

const viewport = ref<HTMLDivElement>()
const container = ref<HTMLDivElement>()
const rendered = ref(false)
const calendar = computed(() => buildCalendar(props.activity))
const chartWidth = ref(0)

watch([viewport, container, calendar], async ([scrollArea, element, { days, months, width }], _, onCleanup) => {
  rendered.value = false
  if (!scrollArea || !element) return

  // At phone widths, keep the cells readable and let the calendar scroll.
  const measure = () => {
    const scale = Math.min(maxChartScale, Math.max(minChartScale, scrollArea.clientWidth / width))
    return { scale, width: Math.round(width * scale), height: Math.round(calendarHeight * scale) }
  }
  const size = measure()
  chartWidth.value = size.width

  const chart = new Chart({
    container: element,
    width: size.width,
    height: size.height,
    padding: 0,
    margin: 0,
  })

  chart
    .scale('x', { type: 'linear', domain: [0, width] })
    .scale('y', { type: 'linear', domain: [0, calendarHeight], range: [0, 1] })
    .axis(false)
    .legend(false)
    .interaction('tooltip', { shared: false })

  const cells = chart.rect()
    .data(days)
    .encode('x', 'x')
    .encode('x1', 'x1')
    .encode('y', 'y')
    .encode('y1', 'y1')
    .encode('color', 'level')
    .scale('color', { type: 'ordinal', domain: colorSteps, range: colors })
    .style('radius', 2 * size.scale)
    .tooltip({ title: 'date', items: [{ field: 'count', name: '贡献次数' }] })
    .animate(false)

  const labels = chart.text()
    .data(months)
    .encode('x', 'x')
    .encode('y', 'y')
    .encode('text', 'label')
    .style({
      fill: '#a7afbd',
      fontSize: Math.round(14 * size.scale),
      fontFamily: 'system-ui, sans-serif',
      textAlign: 'center',
      textBaseline: 'middle',
    })
    .tooltip(false)
    .animate(false)

  const resize = new ResizeObserver(() => {
    const next = measure()
    if (!scrollArea.clientWidth || next.width === chartWidth.value) return
    chartWidth.value = next.width
    cells.style('radius', 2 * next.scale)
    labels.style('fontSize', Math.round(14 * next.scale))
    void chart.changeSize(next.width, next.height)
  })
  let disposed = false
  onCleanup(() => {
    disposed = true
    resize.disconnect()
    chart.destroy()
  })
  resize.observe(scrollArea)
  await chart.render()
  if (!disposed) rendered.value = true
}, { flush: 'post' })
</script>

<template>
  <div ref="viewport" class="activity-chart" :data-rendered="rendered">
    <div ref="container" :style="{ width: `${chartWidth}px` }"
      role="img" aria-label="过去一年文档贡献热力图，颜色越深表示当天贡献次数越多" />
  </div>
</template>

<style scoped>
.activity-chart {
  min-width: 0;
  max-width: 100%;
  overflow-x: auto;
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
}
</style>
