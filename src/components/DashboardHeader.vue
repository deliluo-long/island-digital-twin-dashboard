<script setup>
import { computed } from 'vue'
import { Clock3, MapPin, Radio } from 'lucide-vue-next'
import { OBSERVATORY } from '../data/dashboard'

const props = defineProps({
  now: { type: Date, required: true },
  telemetry: { type: Object, default: () => ({ cameraHeight: 0 }) },
  hasTianditu: { type: Boolean, default: false }
})

const timeText = computed(() =>
  new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).format(props.now)
)

const dateText = computed(() =>
  new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short'
  })
    .format(props.now)
    .replace(/\//g, '.')
)

const altitudeText = computed(() => {
  const height = props.telemetry?.cameraHeight || 0
  if (height >= 1000) return `${(height / 1000).toFixed(2)} km`
  return `${Math.round(height)} m`
})
</script>

<template>
  <header class="topbar">
    <div class="brand-block">
      <div class="brand-mark">
        <img src="/favicon.svg" alt="" />
        <span class="brand-orbit" aria-hidden="true"></span>
      </div>
      <div class="brand-copy">
        <div class="brand-line">
          <span class="brand-name">{{ OBSERVATORY.codename }}</span>
          <span class="brand-caption">项目代号</span>
        </div>
        <span class="brand-sub">{{ OBSERVATORY.station }}</span>
      </div>
    </div>

    <div class="title-lockup">
      <span class="title-rule title-rule-left" aria-hidden="true"></span>
      <div class="title-copy">
        <p class="title-overline">海岛实景 · 三维数字孪生观察站</p>
        <h1>{{ OBSERVATORY.name }}</h1>
      </div>
      <span class="title-rule title-rule-right" aria-hidden="true"></span>
    </div>

    <div class="header-meta">
      <div class="meta-item clock-item">
        <Clock3 :size="15" :stroke-width="1.6" aria-hidden="true" />
        <div>
          <span class="meta-label">现场时钟</span>
          <strong class="clock-value">{{ timeText }}</strong>
        </div>
        <span class="clock-date">{{ dateText }}</span>
      </div>
      <div class="meta-separator" aria-hidden="true"></div>
      <div class="meta-item location-item">
        <MapPin :size="15" :stroke-width="1.6" aria-hidden="true" />
        <div>
          <span class="meta-label">区域基准点</span>
          <strong class="coord-value">
            {{ OBSERVATORY.anchor.lat.toFixed(4) }}°N
            <i>/</i>
            {{ OBSERVATORY.anchor.lon.toFixed(4) }}°E
          </strong>
        </div>
      </div>
      <div class="meta-separator" aria-hidden="true"></div>
      <div class="system-pill">
        <span class="system-pulse" aria-hidden="true"></span>
        <div>
          <span class="meta-label"><Radio :size="11" aria-hidden="true" /> 系统状态</span>
          <strong>{{ hasTianditu ? '全链路在线' : '实景链路在线' }}</strong>
        </div>
        <span class="altitude-chip">视点 {{ altitudeText }}</span>
      </div>
    </div>
  </header>
</template>
