<script setup>
import { computed, ref } from 'vue'
import { ChevronLeft, ChevronRight, Droplets, Thermometer, Waves, Wind } from 'lucide-vue-next'
import BaseChart from './BaseChart.vue'
import PanelShell from './PanelShell.vue'
import {
  ELEVATION_BINS,
  ENV_SERIES,
  ENV_SNAP,
  TILE_METRICS
} from '../data/dashboard'

defineProps({
  collapsed: { type: Boolean, default: false }
})
defineEmits(['toggle'])

const activeEnvTab = ref('wind')

const envTabs = [
  { id: 'wind', label: '风场', icon: Wind },
  { id: 'tide', label: '潮汐', icon: Waves },
  { id: 'climate', label: '温湿度', icon: Thermometer }
]

const formatWan = (value) =>
  `${(value / 10000).toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} 万`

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

const elevationOption = computed(() => ({
  animationDuration: 850,
  animationEasing: 'cubicOut',
  tooltip: { ...tooltip, trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => `${v}%` },
  grid: { left: 4, right: 5, top: 26, bottom: 3, containLabel: true },
  xAxis: {
    type: 'category',
    data: ELEVATION_BINS.labels,
    axisLabel: { ...axisLabel, interval: 0, fontSize: 8 },
    axisTick: { show: false },
    axisLine: { lineStyle: { color: 'rgba(129, 211, 217, .18)' } }
  },
  yAxis: {
    type: 'value',
    max: 30,
    splitNumber: 3,
    axisLabel: { ...axisLabel, formatter: '{value}%' },
    splitLine,
    axisLine: { show: false }
  },
  series: [
    {
      type: 'bar',
      data: ELEVATION_BINS.values,
      barWidth: '42%',
      showBackground: true,
      backgroundStyle: { color: 'rgba(84, 170, 178, .065)' },
      itemStyle: {
        borderRadius: [2, 2, 0, 0],
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: '#b5f8e9' },
            { offset: 0.46, color: '#4bcdd4' },
            { offset: 1, color: 'rgba(34, 114, 128, .3)' }
          ]
        }
      },
      label: { show: true, position: 'top', color: '#b4dedf', fontSize: 8, distance: 3 },
      emphasis: { itemStyle: { color: '#e0fff6' } }
    }
  ]
}))

const windOption = computed(() => ({
  animationDuration: 700,
  tooltip: { ...tooltip, trigger: 'item', formatter: (p) => `${p.name}<br/><b>${p.value}%</b> 风向频率（示例）` },
  radar: {
    center: ['50%', '54%'],
    radius: '66%',
    splitNumber: 3,
    indicator: [
      { name: 'N', max: 70 },
      { name: 'NE', max: 70 },
      { name: 'E', max: 70 },
      { name: 'SE', max: 70 },
      { name: 'S', max: 70 },
      { name: 'SW', max: 70 },
      { name: 'W', max: 70 },
      { name: 'NW', max: 70 }
    ],
    axisName: { color: '#83c8cd', fontSize: 9, fontFamily: 'Bahnschrift, sans-serif' },
    splitLine: { lineStyle: { color: 'rgba(114, 220, 226, .16)' } },
    splitArea: { areaStyle: { color: ['rgba(26, 102, 116, .04)', 'rgba(26, 102, 116, .015)'] } },
    axisLine: { lineStyle: { color: 'rgba(114, 220, 226, .15)' } }
  },
  series: [
    {
      type: 'radar',
      symbol: 'circle',
      symbolSize: 3,
      lineStyle: { width: 1.5, color: '#6cebe6' },
      itemStyle: { color: '#dcfff7' },
      areaStyle: { color: 'rgba(80, 224, 224, .22)' },
      data: [{ value: ENV_SERIES.windRose, name: '东南风 142°' }]
    }
  ]
}))

const tideOption = computed(() => ({
  animationDuration: 750,
  tooltip: {
    ...tooltip,
    trigger: 'axis',
    axisPointer: { lineStyle: { color: 'rgba(125,234,235,.45)', type: 'dashed' } },
    valueFormatter: (v) => `${v} m`
  },
  grid: { left: 3, right: 8, top: 18, bottom: 2, containLabel: true },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: ENV_SERIES.hours,
    axisLabel: { ...axisLabel, interval: 2, fontSize: 8 },
    axisTick: { show: false },
    axisLine: { lineStyle: { color: 'rgba(129, 211, 217, .18)' } }
  },
  yAxis: {
    type: 'value',
    min: 0,
    max: 2.8,
    splitNumber: 3,
    axisLabel: { ...axisLabel, formatter: '{value}' },
    splitLine,
    axisLine: { show: false }
  },
  series: [
    {
      type: 'line',
      smooth: 0.42,
      showSymbol: false,
      data: ENV_SERIES.tide,
      lineStyle: { width: 1.8, color: '#70ede8', shadowColor: 'rgba(89,227,231,.45)', shadowBlur: 7 },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0,
          y: 0,
          x2: 0,
          y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(88, 227, 230, .34)' },
            { offset: 1, color: 'rgba(75, 188, 190, 0)' }
          ]
        }
      }
    }
  ]
}))

const climateOption = computed(() => ({
  animationDuration: 750,
  tooltip: {
    ...tooltip,
    trigger: 'axis',
    axisPointer: { lineStyle: { color: 'rgba(125,234,235,.45)', type: 'dashed' } }
  },
  legend: {
    top: 0,
    right: 0,
    itemWidth: 6,
    itemHeight: 6,
    icon: 'circle',
    textStyle: { color: '#9bc8cd', fontSize: 9 },
    data: ['气温 °C', '湿度 %']
  },
  grid: { left: 4, right: 10, top: 24, bottom: 2, containLabel: true },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: ENV_SERIES.hours,
    axisLabel: { ...axisLabel, interval: 2, fontSize: 8 },
    axisTick: { show: false },
    axisLine: { lineStyle: { color: 'rgba(129, 211, 217, .18)' } }
  },
  yAxis: [
    { type: 'value', min: 14, max: 30, splitNumber: 3, axisLabel: { ...axisLabel }, splitLine, axisLine: { show: false } },
    { type: 'value', min: 60, max: 100, splitNumber: 3, axisLabel: { ...axisLabel, formatter: '{value}%' }, splitLine: { show: false }, axisLine: { show: false } }
  ],
  series: [
    {
      name: '气温 °C',
      type: 'line',
      smooth: 0.38,
      showSymbol: false,
      data: ENV_SERIES.temperature,
      lineStyle: { width: 1.8, color: '#ffc57d' },
      itemStyle: { color: '#ffc57d' },
      areaStyle: { color: 'rgba(255, 189, 113, .08)' }
    },
    {
      name: '湿度 %',
      type: 'line',
      smooth: 0.38,
      showSymbol: false,
      yAxisIndex: 1,
      data: ENV_SERIES.humidity,
      lineStyle: { width: 1.6, color: '#72e9e5' },
      itemStyle: { color: '#72e9e5' }
    }
  ]
}))

const activeEnvOption = computed(() => (
  activeEnvTab.value === 'wind' ? windOption.value : activeEnvTab.value === 'tide' ? tideOption.value : climateOption.value
))
</script>

<template>
  <aside class="rail left-rail" :class="{ 'is-collapsed': collapsed }" aria-label="海岛本底与环境监测">
    <div class="rail-scroll">
      <PanelShell title="海岛本底" kicker="ISLAND BASELINE" code="A.01">
        <div class="metric-grid">
          <div class="metric-cell">
            <span class="metric-label">重建包络</span>
            <strong class="metric-value">{{ TILE_METRICS.footprintAreaKm2.toFixed(3) }}<small>km²</small></strong>
            <span class="metric-foot">区域范围 {{ TILE_METRICS.regionAreaKm2.toFixed(2) }} km²</span>
          </div>
          <div class="metric-cell">
            <span class="metric-label">激光点云</span>
            <strong class="metric-value">{{ formatWan(TILE_METRICS.pointCount) }}<small>点</small></strong>
            <span class="metric-foot">{{ TILE_METRICS.pointTiles }} 个点云切片</span>
          </div>
          <div class="metric-cell">
            <span class="metric-label">模型三角面</span>
            <strong class="metric-value">{{ formatWan(TILE_METRICS.highestLodTriangles) }}<small>面</small></strong>
            <span class="metric-foot">LOD-0 最高细节</span>
          </div>
          <div class="metric-cell">
            <span class="metric-label">实景精度</span>
            <strong class="metric-value metric-value--text">LOD 0–2<small>3 级</small></strong>
            <span class="metric-foot">{{ TILE_METRICS.tileCount }} 个 b3dm 瓦片</span>
          </div>
        </div>
        <div class="datum-rows">
          <div class="datum-row">
            <span class="datum-key">经度 E</span>
            <span class="datum-rule"></span>
            <span class="datum-value">{{ TILE_METRICS.bounds.west.toFixed(4) }}° — {{ TILE_METRICS.bounds.east.toFixed(4) }}°</span>
          </div>
          <div class="datum-row">
            <span class="datum-key">纬度 N</span>
            <span class="datum-rule"></span>
            <span class="datum-value">{{ TILE_METRICS.bounds.south.toFixed(4) }}° — {{ TILE_METRICS.bounds.north.toFixed(4) }}°</span>
          </div>
        </div>
        <div class="metric-tags">
          <span>3D Tiles 1.0</span>
          <span>WGS84 / ECEF</span>
          <span>无 Draco</span>
        </div>
      </PanelShell>

      <PanelShell title="地貌高程" kicker="TERRAIN PROFILE" code="A.02">
        <div class="chart-meta-line">
          <span>模型包络高程分布</span>
          <em>示例数据，待接后端</em>
        </div>
        <div class="chart-box chart-box--terrain">
          <BaseChart :option="elevationOption" aria-label="海岛模型高程分布柱状图" />
        </div>
      </PanelShell>

      <PanelShell title="环境监测" kicker="COASTAL TELEMETRY" code="A.03">
        <template #actions>
          <div class="env-tabs" role="tablist" aria-label="环境监测视图">
            <button
              v-for="tab in envTabs"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="activeEnvTab === tab.id"
              :class="{ active: activeEnvTab === tab.id }"
              @click="activeEnvTab = tab.id"
            >
              <component :is="tab.icon" :size="12" :stroke-width="1.7" aria-hidden="true" />
              {{ tab.label }}
            </button>
          </div>
        </template>
        <div class="env-snapshot">
          <div class="env-reading">
            <span class="env-reading-label">风速 / 风向</span>
            <strong>{{ ENV_SNAP.windSpeed.toFixed(1) }}<small>m/s</small></strong>
            <span>{{ ENV_SNAP.windDirectionText }} {{ ENV_SNAP.windDirection }}°</span>
          </div>
          <div class="env-reading">
            <span class="env-reading-label">潮位</span>
            <strong>{{ ENV_SNAP.tide.toFixed(2) }}<small>m</small></strong>
            <span class="trend-accent">{{ ENV_SNAP.tideTrend }}</span>
          </div>
          <div class="env-reading">
            <span class="env-reading-label">气温 / 湿度</span>
            <strong>{{ ENV_SNAP.temp.toFixed(1) }}<small>°C</small></strong>
            <span>{{ ENV_SNAP.humidity }}% RH</span>
          </div>
        </div>
        <div class="chart-box chart-box--environment">
          <BaseChart :option="activeEnvOption" :aria-label="`环境监测${envTabs.find((tab) => tab.id === activeEnvTab)?.label}图表`" />
        </div>
        <div class="chart-footnote">示例数据，待接后端</div>
      </PanelShell>
    </div>
    <button
      type="button"
      class="rail-toggle rail-toggle--left"
      :aria-label="collapsed ? '展开左侧数据面板' : '收起左侧数据面板'"
      :title="collapsed ? '展开左侧数据面板' : '收起左侧数据面板'"
      @click="$emit('toggle')"
    >
      <component :is="collapsed ? ChevronRight : ChevronLeft" :size="15" :stroke-width="1.7" />
    </button>
  </aside>
</template>
