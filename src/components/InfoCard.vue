<script setup>
import { LocateFixed, X } from 'lucide-vue-next'

defineProps({
  poi: { type: Object, required: true },
  screen: { type: Object, default: null },
  cardStyle: { type: Object, default: () => ({}) }
})
defineEmits(['close'])
</script>

<template>
  <aside class="poi-card" :style="cardStyle" role="dialog" aria-label="三维标绘点信息卡" aria-live="polite">
    <div class="poi-card-glow" aria-hidden="true"></div>
    <header class="poi-card-head">
      <span class="poi-code"><LocateFixed :size="12" :stroke-width="1.7" aria-hidden="true" />{{ poi.code }}</span>
      <span class="poi-status"><i></i>{{ poi.status }}</span>
      <button type="button" class="poi-close" aria-label="关闭点位信息卡" @click="$emit('close')">
        <X :size="16" :stroke-width="1.6" />
      </button>
    </header>
    <div class="poi-card-title">
      <div>
        <p>{{ poi.category }} / SAMPLE POINT</p>
        <h3>{{ poi.name }}</h3>
      </div>
      <span class="poi-index">示例标绘</span>
    </div>
    <div class="poi-reading">
      <span>{{ poi.metricLabel }}</span>
      <strong>{{ poi.metricValue }}</strong>
    </div>
    <p class="poi-summary">{{ poi.summary }}</p>
    <dl class="poi-meta">
      <template v-for="[label, value] in poi.meta" :key="label">
        <dt>{{ label }}</dt>
        <dd>{{ value }}</dd>
      </template>
    </dl>
    <div v-if="screen" class="poi-coordinates">
      <span>{{ screen.lon.toFixed(6) }}°E</span>
      <i></i>
      <span>{{ screen.lat.toFixed(6) }}°N</span>
      <small v-if="screen.height !== null">{{ Math.round(screen.height) }} m</small>
    </div>
  </aside>
</template>
