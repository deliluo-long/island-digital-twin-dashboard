<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts'

const props = defineProps({
  option: { type: Object, required: true },
  ariaLabel: { type: String, default: '' }
})

const chartEl = ref(null)
let chart
let resizeObserver

onMounted(async () => {
  await nextTick()
  chart = echarts.init(chartEl.value, null, { renderer: 'canvas' })
  chart.setOption(props.option)
  resizeObserver = new ResizeObserver(() => chart?.resize({ animation: { duration: 180 } }))
  resizeObserver.observe(chartEl.value)
})

watch(
  () => props.option,
  (option) => {
    chart?.setOption(option, { notMerge: true })
  },
  { deep: true }
)

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  chart?.dispose()
  chart = null
})
</script>

<template>
  <div ref="chartEl" class="chart-root" role="img" :aria-label="ariaLabel"></div>
</template>
