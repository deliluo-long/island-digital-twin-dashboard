<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import DashboardHeader from './components/DashboardHeader.vue'
import IslandViewer from './components/IslandViewer.vue'
import LeftRail from './components/LeftRail.vue'
import RightRail from './components/RightRail.vue'
import MapControls from './components/MapControls.vue'
import BottomDock from './components/BottomDock.vue'
import InfoCard from './components/InfoCard.vue'
import {
  OBSERVATORY,
  POIS,
  TIANDITU_KEY_PLACEHOLDER
} from './data/dashboard'
import { hasTiandituKey } from './core/IslandScene'

const viewerRef = ref(null)
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
const activePreset = ref('overview')
const cruising = ref(false)
const sceneHour = ref(14)
const compareLeft = ref(0)
const selectedId = ref('')
const now = ref(new Date())
const telemetry = ref({ cameraHeight: 0, heading: 0, pitch: 0 })
const markerState = ref({ items: [], visible: true, width: 0, height: 0 })
const toast = ref('')
let toastTimer = null
let clockTimer = null

const tiandituKey = (import.meta.env.VITE_TIANDITU_KEY || TIANDITU_KEY_PLACEHOLDER).trim()
const hasTianditu = hasTiandituKey(tiandituKey)

const layerState = ref({
  model: true,
  points: false,
  imagery: hasTianditu,
  overlay: true
})

const isNight = computed(() => sceneHour.value < 6 || sceneHour.value >= 18)
const selectedPoi = computed(() => POIS.find((poi) => poi.id === selectedId.value) || null)
const selectedMarker = computed(() => markerState.value.items.find((item) => item.id === selectedId.value) || null)

function showToast(message, duration = 3200) {
  toast.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toast.value = ''
  }, duration)
}

function toggleLayer(id) {
  if (id === 'imagery' && !hasTianditu) {
    showToast('天地图 key 尚未配置：当前使用本地生成的暗色海洋基底，绝无境外瓦片。请在 .env.local 配置 VITE_TIANDITU_KEY 后重启。', 6200)
    return
  }
  layerState.value = {
    ...layerState.value,
    [id]: !layerState.value[id]
  }
}

function onPointState(state) {
  if (state.loading) showToast('正在加载 3dtiles_las 激光点云切片…', 2600)
  if (state.error) {
    layerState.value = { ...layerState.value, points: false }
    showToast('激光点云加载失败，已保留实景模型视图；可查看 README 的排障说明。', 5200)
  }
  if (state.ready) showToast('激光点云已加载 · 961 个切片 / 529.1 万点', 2300)
}

function onCruisingChange(value) {
  cruising.value = value
}

function toggleCruise() {
  if (!layerState.value.model && !layerState.value.points && !layerState.value.imagery) {
    showToast('请先打开至少一个三维图层，再启动巡航。')
    return
  }
  cruising.value = !cruising.value
}

function toggleDaylight() {
  sceneHour.value = isNight.value ? 14 : 22
}

function toggleCompare() {
  if (compareLeft.value > 0) {
    compareLeft.value = 0
    return
  }
  if (!layerState.value.model) layerState.value = { ...layerState.value, model: true }
  compareLeft.value = 50
}

function selectPoint(id) {
  selectedId.value = id
  if (cruising.value) cruising.value = false
}

function selectAlert(alert) {
  selectedId.value = alert.pointId
  activePreset.value = ''
  if (cruising.value) cruising.value = false
  requestAnimationFrame(() => viewerRef.value?.focusPoint(alert.pointId))
}

function usePreset(name) {
  activePreset.value = name
  viewerRef.value?.applyPreset(name, 1.6)
}

function onMarkers(payload) {
  markerState.value = payload
}

function onNotice(message) {
  showToast(message)
}

function onViewerError(message) {
  showToast(`三维视图异常：${message}`, 5000)
}

const selectedCardStyle = computed(() => {
  const marker = selectedMarker.value
  if (!marker) return {}
  const width = markerState.value.width || window.innerWidth
  const side = (collapsed) => (collapsed ? 36 : Math.max(310, Math.min(410, width * 0.195)))
  const leftBound = side(leftCollapsed.value) + 18
  const rightBound = width - side(rightCollapsed.value) - 18
  const cardWidth = 324
  const cardHeight = 390
  let left = marker.x + 30
  if (left + cardWidth > rightBound) left = marker.x - cardWidth - 30
  left = Math.min(Math.max(left, leftBound), Math.max(leftBound, rightBound - cardWidth))
  let top = marker.y - 175
  top = Math.min(Math.max(top, 104), Math.max(104, window.innerHeight - 92 - cardHeight))
  return { left: `${left}px`, top: `${top}px` }
})

onMounted(() => {
  clockTimer = window.setInterval(() => {
    now.value = new Date()
  }, 1000)
})

onBeforeUnmount(() => {
  window.clearInterval(clockTimer)
  window.clearTimeout(toastTimer)
})
</script>

<template>
  <div
    class="dashboard"
    :class="{
      'left-is-collapsed': leftCollapsed,
      'right-is-collapsed': rightCollapsed,
      'is-night': isNight
    }"
  >
    <IslandViewer
      ref="viewerRef"
      :layers="layerState"
      :active-preset="activePreset"
      :cruising="cruising"
      :scene-hour="sceneHour"
      v-model:compare-left="compareLeft"
      :selected-id="selectedId"
      :tianditu-key="tiandituKey"
      @select-point="selectPoint"
      @cruising-change="onCruisingChange"
      @markers="onMarkers"
      @telemetry="telemetry = $event"
      @point-state="onPointState"
      @notice="onNotice"
      @error="onViewerError"
    />

    <div class="atmosphere-layer" aria-hidden="true"></div>
    <div class="scanline-layer" aria-hidden="true"></div>
    <div class="edge-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>

    <DashboardHeader :now="now" :telemetry="telemetry" :has-tianditu="hasTianditu" />

    <MapControls
      :layers="layerState"
      :compare-active="compareLeft > 0"
      :cruising="cruising"
      :is-night="isNight"
      :has-tianditu="hasTianditu"
      @toggle-layer="toggleLayer"
      @toggle-compare="toggleCompare"
      @toggle-cruise="toggleCruise"
      @toggle-daylight="toggleDaylight"
    />

    <LeftRail :collapsed="leftCollapsed" @toggle="leftCollapsed = !leftCollapsed" />
    <RightRail
      :collapsed="rightCollapsed"
      :selected-point-id="selectedId"
      @toggle="rightCollapsed = !rightCollapsed"
      @select-alert="selectAlert"
    />

    <div class="interaction-hint">
      <span>拖拽旋转</span><i></i><span>滚轮缩放</span><i></i><span>点击光柱查看点位</span>
    </div>

    <BottomDock
      :active-preset="activePreset"
      v-model:hour="sceneHour"
      :imagery-active="layerState.imagery && hasTianditu"
      @update:active-preset="usePreset"
    />

    <Transition name="info-pop">
      <InfoCard
        v-if="selectedPoi && selectedMarker?.visible"
        :poi="selectedPoi"
        :screen="selectedMarker"
        :card-style="selectedCardStyle"
        @close="selectedId = ''"
      />
    </Transition>

    <Transition name="toast-pop">
      <div v-if="toast" class="toast-message" role="status">
        <span class="toast-signal" aria-hidden="true"></span>
        {{ toast }}
      </div>
    </Transition>

    <div class="sr-only" aria-live="polite">
      {{ OBSERVATORY.codename }}海岛三维数字孪生大屏。示例数据待接后端。
    </div>
  </div>
</template>
