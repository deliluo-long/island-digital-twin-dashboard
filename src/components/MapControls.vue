<script setup>
import { Box, Cloud, Columns2, Image, Layers3, Moon, Orbit, Pause, Play, Sun, Waypoints } from 'lucide-vue-next'
import { LAYERS } from '../data/dashboard'

defineProps({
  layers: { type: Object, required: true },
  compareActive: { type: Boolean, default: false },
  cruising: { type: Boolean, default: false },
  isNight: { type: Boolean, default: false },
  hasTianditu: { type: Boolean, default: false }
})

defineEmits(['toggle-layer', 'toggle-compare', 'toggle-cruise', 'toggle-daylight'])

const layerIcons = { model: Box, points: Cloud, imagery: Image, overlay: Waypoints }
</script>

<template>
  <div class="map-controls">
    <div class="control-strip layer-strip" aria-label="三维图层">
      <span class="control-caption">
        <Layers3 :size="14" :stroke-width="1.6" aria-hidden="true" />
        图层
      </span>
      <button
        v-for="layer in LAYERS"
        :key="layer.id"
        type="button"
        class="layer-button"
        :class="{ active: layers[layer.id], unavailable: layer.id === 'imagery' && !hasTianditu }"
        :aria-pressed="Boolean(layers[layer.id])"
        :title="layer.id === 'imagery' && !hasTianditu ? '天地图 key 未配置：点击查看降级说明' : `${layer.label} · ${layer.hint}`"
        @click="$emit('toggle-layer', layer.id)"
      >
        <component :is="layerIcons[layer.id]" :size="14" :stroke-width="1.65" aria-hidden="true" />
        <span>{{ layer.label }}</span>
        <i aria-hidden="true"></i>
      </button>
    </div>

    <div class="control-strip action-strip" aria-label="场景控制">
      <button
        type="button"
        class="action-button"
        :class="{ active: compareActive }"
        :aria-pressed="compareActive"
        title="卷帘：左侧激光点云 / 右侧实景模型"
        @click="$emit('toggle-compare')"
      >
        <Columns2 :size="14" :stroke-width="1.65" aria-hidden="true" />
        <span>卷帘对比</span>
      </button>
      <button
        type="button"
        class="action-button"
        :class="{ active: cruising }"
        :aria-pressed="cruising"
        title="自动环岛巡航：按住拖动或滚轮会退出巡航"
        @click="$emit('toggle-cruise')"
      >
        <component :is="cruising ? Pause : Play" :size="14" :stroke-width="1.65" aria-hidden="true" />
        <span>{{ cruising ? '停止巡航' : '自动巡航' }}</span>
      </button>
      <button
        type="button"
        class="action-button icon-action"
        :class="{ active: isNight }"
        :aria-pressed="isNight"
        :title="isNight ? '切到日间光照' : '切到夜间光照'"
        @click="$emit('toggle-daylight')"
      >
        <component :is="isNight ? Moon : Sun" :size="14" :stroke-width="1.65" aria-hidden="true" />
        <span>{{ isNight ? '夜间' : '日间' }}</span>
      </button>
      <span class="orbit-glyph" aria-hidden="true"><Orbit :size="17" :stroke-width="1.15" /></span>
    </div>
  </div>
</template>
