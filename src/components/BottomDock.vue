<script setup>
import { computed } from 'vue'
import { CAMERA_PRESETS } from '../data/dashboard'

const props = defineProps({
  activePreset: { type: String, default: 'overview' },
  hour: { type: Number, default: 14 },
  imageryActive: { type: Boolean, default: false }
})
defineEmits(['update:activePreset', 'update:hour'])

const hourText = computed(() => `${String(props.hour).padStart(2, '0')}:00`)
const progress = computed(() => `${(props.hour / 23) * 100}%`)
</script>

<template>
  <footer class="bottom-dock">
    <div class="dock-legend">
      <div class="legend-inline">
        <span><i class="legend-dot legend-dot--model"></i>实景模型</span>
        <span><i class="legend-dot legend-dot--points"></i>激光点云</span>
        <span><i class="legend-dot legend-dot--poi"></i>示例标绘</span>
        <span><i class="legend-dot legend-dot--alert"></i>关注信号</span>
      </div>
      <p class="dock-source">
        3DTiles 1.0 / WGS84 / ECEF
        <b>·</b>
        底图 天地图 {{ imageryActive ? '已启用' : '待配置' }}
      </p>
    </div>

    <div class="dock-presets" role="tablist" aria-label="镜头视角预设">
      <span class="dock-label">镜头</span>
      <button
        v-for="preset in CAMERA_PRESETS"
        :key="preset.id"
        type="button"
        role="tab"
        :aria-selected="activePreset === preset.id"
        :class="{ active: activePreset === preset.id }"
        :title="preset.hint"
        @click="$emit('update:activePreset', preset.id)"
      >
        <span>{{ preset.label }}</span>
        <small>{{ preset.en }}</small>
      </button>
    </div>

    <div class="dock-time">
      <div class="time-head">
        <span>场景光照</span>
        <strong>{{ hourText }}</strong>
      </div>
      <input
        type="range"
        min="0"
        max="23"
        step="1"
        :value="hour"
        :style="{ '--time-progress': progress }"
        aria-label="场景光照时间"
        @input="$emit('update:hour', Number($event.target.value))"
      />
      <div class="time-ticks" aria-hidden="true">
        <i v-for="tick in [0, 6, 12, 18, 23]" :key="tick" :style="{ left: `${(tick / 23) * 100}%` }"></i>
      </div>
      <div class="time-labels" aria-hidden="true">
        <span>00</span><span>06</span><span>12</span><span>18</span><span>23</span>
      </div>
    </div>
  </footer>
</template>
