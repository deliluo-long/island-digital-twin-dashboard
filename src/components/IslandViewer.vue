<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Columns2, RefreshCw } from 'lucide-vue-next'
import { IslandScene, hasTiandituKey } from '../core/IslandScene'
import { POIS } from '../data/dashboard'

const props = defineProps({
  layers: { type: Object, required: true },
  activePreset: { type: String, default: 'overview' },
  cruising: { type: Boolean, default: false },
  sceneHour: { type: Number, default: 14 },
  compareLeft: { type: Number, default: 0 },
  selectedId: { type: String, default: '' },
  tiandituKey: { type: String, default: '' }
})

const emit = defineEmits([
  'select-point',
  'cruising-change',
  'markers',
  'notice',
  'point-state',
  'compare-state',
  'viewer-size',
  'telemetry',
  'ready',
  'error',
  'update:compareLeft'
])

const poiMap = Object.fromEntries(POIS.map((poi) => [poi.id, poi]))
const shellEl = ref(null)
const primaryEl = ref(null)
const overlayEl = ref(null)
const compareStageEl = ref(null)
const markerState = ref({ items: [], visible: true, width: 0, height: 0 })
const stageSize = ref({ width: 0, height: 0 })
const loading = ref(true)
const fatalError = ref('')
const progress = ref({ percent: 6, label: '准备视角矩阵', remaining: null })
const compareState = ref({ loading: false, ready: false })

let scene = null
let draggingCompare = false

const visibleMarkers = computed(() => markerState.value.items.filter((item) => item.visible))

function applyViewport(size) {
  stageSize.value = size
}

function handleProgress(payload) {
  progress.value = { ...progress.value, ...payload }
}

function handleError(error) {
  const message = error?.message || String(error)
  fatalError.value = message
  loading.value = false
  emit('error', message)
}

function handleReady() {
  loading.value = false
  progress.value = { ...progress.value, percent: 100, label: '实景模型已落位' }
  emit('ready')
}

function handleMarkers(payload) {
  markerState.value = payload
  emit('markers', payload)
}

function updateCompareFromPointer(event) {
  const rect = shellEl.value.getBoundingClientRect()
  const pct = Math.max(10, Math.min(90, ((event.clientX - rect.left) / rect.width) * 100))
  emit('update:compareLeft', Number(pct.toFixed(2)))
}

function stopCompareDrag() {
  draggingCompare = false
  window.removeEventListener('pointermove', onCompareDrag)
  window.removeEventListener('pointerup', stopCompareDrag)
  window.removeEventListener('pointercancel', stopCompareDrag)
}

function onCompareDrag(event) {
  if (draggingCompare) updateCompareFromPointer(event)
}

function startCompareDrag(event) {
  event.preventDefault()
  draggingCompare = true
  updateCompareFromPointer(event)
  window.addEventListener('pointermove', onCompareDrag)
  window.addEventListener('pointerup', stopCompareDrag)
  window.addEventListener('pointercancel', stopCompareDrag)
}

function reloadScene() {
  window.location.reload()
}

async function applyLayers(layerState) {
  if (!scene) return
  for (const [id, enabled] of Object.entries(layerState)) {
    if (id === 'imagery' && enabled && !hasTiandituKey(props.tiandituKey)) continue
    try {
      const accepted = await scene.setLayer(id, Boolean(enabled))
      if (!accepted && enabled) {
        emit('notice', '尚未配置天地图 key，当前继续显示本地暗色海洋基底')
      }
    } catch (error) {
      if (id === 'points') {
        emit('point-state', { loading: false, ready: false, error: error?.message || String(error) })
      }
    }
  }
}

onMounted(async () => {
  await nextTick()
  scene = new IslandScene(
    {
      shell: shellEl.value,
      primary: primaryEl.value,
      overlay: overlayEl.value,
      getCompareStage: () => compareStageEl.value
    },
    {
      getTiandituKey: () => props.tiandituKey,
      onProgress: handleProgress,
      onReady: handleReady,
      onError: handleError,
      onMarkers: handleMarkers,
      onCruiseChange: (active) => emit('cruising-change', active),
      onTelemetry: (value) => emit('telemetry', value),
      onPointState: (value) => emit('point-state', value),
      onCompareState: (value) => {
        compareState.value = value
        emit('compare-state', value)
      },
      onNotice: (message) => emit('notice', message),
      onViewportResize: applyViewport
    }
  )

  window.__islandScene = scene

  try {
    await scene.init()
    await applyLayers(props.layers)
    scene.applyPreset(props.activePreset, 0)
    scene.setSelectedPoi(props.selectedId)
    scene.setHour(props.sceneHour)
    if (props.cruising) scene.setCruising(true)
    if (props.compareLeft > 0) {
      await nextTick()
      await scene.setCompare(props.compareLeft)
    }
  } catch (error) {
    handleError(error)
  }
})

watch(
  () => props.layers,
  async (layerState) => {
    if (!scene) return
    await applyLayers(layerState)
  },
  { deep: true }
)

watch(
  () => props.cruising,
  (active) => {
    scene?.setCruising(active)
  }
)

watch(
  () => props.sceneHour,
  (hour) => {
    scene?.setHour(hour)
  }
)

watch(
  () => props.selectedId,
  (id) => {
    scene?.setSelectedPoi(id || '')
  }
)

watch(
  () => props.compareLeft,
  async (value) => {
    if (!scene) return
    if (value > 0) {
      await nextTick()
      await scene.setCompare(value)
    } else {
      scene.setCompare(0)
    }
  }
)

onBeforeUnmount(() => {
  stopCompareDrag()
  if (window.__islandScene === scene) delete window.__islandScene
  scene?.destroy()
  scene = null
})

defineExpose({
  focusPoint: (id) => scene?.focusPoi(id),
  applyPreset: (name, duration = 1.6) => scene?.applyPreset(name, duration),
  getScene: () => scene
})
</script>

<template>
  <div ref="shellEl" class="island-stage" data-testid="island-stage">
    <div ref="primaryEl" class="cesium-host"></div>
    <canvas ref="overlayEl" class="three-overlay" aria-hidden="true"></canvas>

    <div
      class="compare-clip"
      :class="{ visible: compareLeft > 0 }"
      :style="{ width: `${compareLeft}%` }"
      aria-hidden="true"
    >
      <div
        ref="compareStageEl"
        class="compare-stage"
        :style="{ width: `${stageSize.width}px`, height: `${stageSize.height}px` }"
      ></div>
    </div>

    <template v-if="compareLeft > 0">
      <div
        class="compare-divider"
        :style="{ left: `${compareLeft}%` }"
        role="separator"
        aria-orientation="vertical"
        aria-label="点云与实景卷帘对比，拖动调整分界"
        @pointerdown="startCompareDrag"
      >
        <span class="compare-tag compare-tag--left">激光点云</span>
        <span class="compare-tag compare-tag--right">实景模型</span>
        <span class="compare-grip"><Columns2 :size="16" :stroke-width="1.7" aria-hidden="true" /></span>
      </div>
      <div v-if="compareState.loading" class="compare-loading">
        正在加载点云卷帘层…
      </div>
    </template>

    <button
      v-for="marker in visibleMarkers"
      :key="marker.id"
      type="button"
      class="poi-anchor"
      :class="{ active: selectedId === marker.id, 'label-left': poiMap[marker.id]?.labelSide === 'left' }"
      :style="{ left: `${marker.x}px`, top: `${marker.y}px` }"
      :aria-label="`查看 ${poiMap[marker.id]?.name || marker.id} 标绘点信息`"
      @click.stop="$emit('select-point', marker.id)"
    >
      <span class="poi-anchor-ring" aria-hidden="true"></span>
      <span class="poi-anchor-label">
        <small>{{ poiMap[marker.id]?.code }}</small>
        <span>{{ poiMap[marker.id]?.name }}</span>
      </span>
    </button>

    <Transition name="veil">
      <div v-if="loading || fatalError" class="loading-veil" :class="{ 'is-error': fatalError }">
        <div class="loading-sonar" aria-hidden="true">
          <span></span><span></span><span></span>
          <i></i>
        </div>
        <p class="loading-kicker">{{ fatalError ? 'SCENE INTERRUPTED' : 'CALIBRATING ABYSS' }}</p>
        <h2>{{ fatalError ? '三维场景未能就位' : '正在校准海岛的三维坐标' }}</h2>
        <p v-if="!fatalError" class="loading-label">{{ progress.label }}</p>
        <p v-else class="loading-error">{{ fatalError }}</p>
        <template v-if="!fatalError">
          <div class="loading-progress">
            <i :style="{ width: `${progress.percent}%` }"></i>
          </div>
          <div class="loading-meta">
            <span>ECEF → ENU</span>
            <span>{{ progress.percent }}%</span>
          </div>
        </template>
        <button v-else type="button" class="loading-retry" @click="reloadScene">
          <RefreshCw :size="14" :stroke-width="1.7" aria-hidden="true" />
          重新加载场景
        </button>
        <p v-if="!fatalError" class="loading-hint">真实地球 · WGS84 · 3D Tiles 1.0</p>
        <p v-else class="loading-hint">请确认本地 3DTiles 目录存在且可由 Vite 的 /tiles 服务读取。</p>
      </div>
    </Transition>
  </div>
</template>
