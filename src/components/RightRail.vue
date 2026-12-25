<script setup>
import { computed, ref } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import BaseChart from './BaseChart.vue'
import PanelShell from './PanelShell.vue'
import { ALERTS, POI_CATEGORIES, VISIT_SERIES } from '../data/dashboard'

const props = defineProps({
  collapsed: { type: Boolean, default: false },
  selectedPointId: { type: String, default: '' }
})
defineEmits(['toggle', 'select-alert'])

const visitsRange = ref('week')

const tooltip = {
  backgroundColor: 'rgba(2, 21, 29, 0.96)',
  borderColor: 'rgba(103, 230, 233, 0.42)',
  borderWidth: 1,
  padding: [8, 10],
  textStyle: { color: '#dff8f7', fontSize: 11 },
  extraCssText: 'box-shadow: 0 12px 28px rgba(0,0,0,.34); border-radius: 2px;'
}
const axisLabel = { color: '#719ca4', fontSize: 9, fontFamily: 'Bahnschrift, sans-serif' }
const splitLine = { lineStyle: { color: 'rgba(117, 205, 211, 0.11)', type: 'dashed' } }

const facilityOption = computed(() => ({
  animationDuration: 800,
  tooltip: { ...tooltip, trigger: 'item', formatter: '{b}<br/><b>{c} 个</b> · {d}%' },
  series: [
    {
      type: 'pie',
      radius: ['56%', '82%'],
      center: ['50%', '50%'],
      startAngle: 108,
      avoidLabelOverlap: true,
      padAngle: 2.4,
      itemStyle: { borderRadius: 2, borderColor: '#071f29', borderWidth: 2 },
      label: { show: false },
      labelLine: { show: false },
      emphasis: { scaleSize: 4 },
      data: POI_CATEGORIES.map((item) => ({
        name: item.name,
        value: item.value,
        itemStyle: { color: item.color }
      }))
    }
  ]
}))

const visitsOption = computed(() => {
  const data = VISIT_SERIES[visitsRange.value]
  return {
    animationDuration: 650,
    tooltip: {
      ...tooltip,
      trigger: 'axis',
      axisPointer: { lineStyle: { color: 'rgba(125,234,235,.45)', type: 'dashed' } }
    },
    legend: {
      top: 0,
      right: 0,
      itemWidth: 7,
      itemHeight: 5,
      icon: 'roundRect',
      textStyle: { color: '#94c4c8', fontSize: 9 },
      data: ['访问量', '承载量']
    },
    grid: { left: 4, right: 8, top: 28, bottom: 3, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: data.categories,
      axisLabel: { ...axisLabel, fontSize: 8, interval: visitsRange.value === 'week' ? 0 : 1 },
      axisTick: { show: false },
      axisLine: { lineStyle: { color: 'rgba(129, 211, 217, .18)' } }
    },
    yAxis: {
      type: 'value',
      splitNumber: 3,
      axisLabel: { ...axisLabel, formatter: (v) => (v >= 1000 ? `${v / 1000}k` : v) },
      splitLine,
      axisLine: { show: false }
    },
    series: [
      {
        name: '访问量',
        type: 'line',
        smooth: 0.4,
        showSymbol: false,
        symbol: 'circle',
        symbolSize: 5,
        data: data.visits,
        lineStyle: { width: 2, color: '#74eee8', shadowColor: 'rgba(89, 227, 231, .4)', shadowBlur: 7 },
        itemStyle: { color: '#c6ffef', borderColor: '#0a2730', borderWidth: 2 },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(86, 229, 229, .28)' },
              { offset: 1, color: 'rgba(86, 229, 229, 0)' }
            ]
          }
        }
      },
      {
        name: '承载量',
        type: 'line',
        smooth: 0.35,
        showSymbol: false,
        data: data.capacity,
        lineStyle: { width: 1.3, color: '#ffc27b', type: 'dashed', opacity: 0.85 },
        itemStyle: { color: '#ffc27b' }
      }
    ]
  }
})
</script>

<template>
  <aside class="rail right-rail" :class="{ 'is-collapsed': collapsed }" aria-label="设施、访问与告警">
    <div class="rail-scroll">
      <PanelShell title="监测网络" kicker="FIELD NETWORK" code="B.01">
        <div class="facility-layout">
          <div class="chart-box chart-box--donut">
            <BaseChart :option="facilityOption" aria-label="设施与景点监测点分类环形图" />
            <div class="donut-center" aria-hidden="true">
              <strong>07</strong>
              <span>示例点位</span>
            </div>
          </div>
          <div class="facility-list">
            <div v-for="item in POI_CATEGORIES" :key="item.name" class="facility-row">
              <span class="facility-dot" :style="{ background: item.color, boxShadow: `0 0 10px ${item.color}66` }"></span>
              <span class="facility-name">{{ item.name }}</span>
              <span class="facility-rule"></span>
              <strong>{{ item.value }}</strong>
            </div>
          </div>
          <p class="facility-note">点击告警可联动定位中央标绘点</p>
        </div>
      </PanelShell>

      <PanelShell title="访问与承载" kicker="VISITOR FLOW" code="B.02">
        <template #actions>
          <div class="segmented segmented--dark" role="tablist" aria-label="访问量时间范围">
            <button
              v-for="range in ['week', 'day']"
              :key="range"
              type="button"
              role="tab"
              :aria-selected="visitsRange === range"
              :class="{ active: visitsRange === range }"
              @click="visitsRange = range"
            >
              {{ VISIT_SERIES[range].label }}
            </button>
          </div>
        </template>
        <div class="chart-box chart-box--visits">
          <BaseChart :option="visitsOption" :aria-label="`海岛访问量与承载量${VISIT_SERIES[visitsRange].label}折线图`" />
        </div>
        <div class="chart-footnote">示例数据，待接后端</div>
      </PanelShell>

      <PanelShell title="实时告警" kicker="LIVE SIGNALS" code="B.03" class="alerts-panel">
        <template #actions>
          <span class="alert-count"><i></i>{{ ALERTS.length }} 条示例</span>
        </template>
        <div class="alert-list" role="list">
          <button
            v-for="alert in ALERTS"
            :key="alert.id"
            type="button"
            class="alert-row"
            :class="[`level-${alert.level}`, { active: selectedPointId === alert.pointId }]"
            role="listitem"
            @click="$emit('select-alert', alert)"
          >
            <span class="alert-rail" aria-hidden="true"></span>
            <span class="alert-symbol" aria-hidden="true">
              <span></span>
            </span>
            <span class="alert-copy">
              <span class="alert-top">
                <span class="alert-level">{{ alert.levelLabel }}</span>
                <time>{{ alert.time }}</time>
              </span>
              <strong>{{ alert.title }}</strong>
              <span class="alert-detail">{{ alert.location }} · {{ alert.detail }}</span>
            </span>
            <ChevronRight class="alert-chevron" :size="14" :stroke-width="1.6" aria-hidden="true" />
          </button>
        </div>
        <div class="chart-footnote alert-foot">示例数据，待接后端 · 点击定位三维标绘</div>
      </PanelShell>
    </div>
    <button
      type="button"
      class="rail-toggle rail-toggle--right"
      :aria-label="collapsed ? '展开右侧数据面板' : '收起右侧数据面板'"
      :title="collapsed ? '展开右侧数据面板' : '收起右侧数据面板'"
      @click="$emit('toggle')"
    >
      <component :is="collapsed ? ChevronLeft : ChevronRight" :size="15" :stroke-width="1.7" />
    </button>
  </aside>
</template>
