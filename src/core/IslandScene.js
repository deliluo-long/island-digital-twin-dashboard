import * as Cesium from 'cesium'
import * as THREE from 'three'
import { OBSERVATORY, POIS, TILE_METRICS, TIANDITU_KEY_PLACEHOLDER } from '../data/dashboard'

const TILES_BASE = '/tiles'
const MODEL_URL = `${TILES_BASE}/transform_new/3dtiles/tileset.json`
// 任务提示词允许两份点云二选一。3dtiles_las 的 pnts 带约 4.7MB/片的 batch table，
// Cesium 会为每列属性创建顶点 attribute，在 D3D11/ANGLE 下超过 MAX_VERTEX_ATTRIBS。
// 体积更小且不含 batch table 的 nan 版点数相同（5,290,909），更适合 WebGL 点云渲染。
const POINT_URL = `${TILES_BASE}/3dtiles_las_nan/tileset.json`
const TIANDITU_SUBDOMAINS = ['0', '1', '2', '3', '4', '5', '6', '7']

const PRESETS = {
  overview: { heading: Cesium.Math.toRadians(28), pitch: Cesium.Math.toRadians(-34), rangeFactor: 3.15 },
  top: { heading: 0, pitch: Cesium.Math.toRadians(-88.5), rangeFactor: 2.5 },
  low: { heading: Cesium.Math.toRadians(-32), pitch: Cesium.Math.toRadians(-10), rangeFactor: 2.2 },
  coast: { heading: Cesium.Math.toRadians(78), pitch: Cesium.Math.toRadians(-15), rangeFactor: 2.4 }
}

export function hasTiandituKey(key) {
  if (typeof key !== 'string') return false
  const value = key.trim()
  return Boolean(value) && value !== TIANDITU_KEY_PLACEHOLDER && !/请到天地图|占位符|YOUR[_-]?KEY/i.test(value)
}

function viewerOptions() {
  return {
    animation: false,
    timeline: false,
    baseLayerPicker: false,
    geocoder: false,
    homeButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    fullscreenButton: false,
    infoBox: false,
    selectionIndicator: false,
    baseLayer: false,
    terrainProvider: new Cesium.EllipsoidTerrainProvider(),
    useDefaultRenderLoop: false,
    contextOptions: {
      webgl: {
        alpha: false,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance'
      }
    }
  }
}

function seededRandom(seed = 20261225) {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export class IslandScene {
  constructor(elements, callbacks = {}) {
    this.els = elements
    this.callbacks = callbacks
    this.viewer = null
    this.compareViewer = null
    this.compareTileset = null
    this.modelTileset = null
    this.pointTileset = null
    this.imageryLayers = []
    this.baseFallbackLayer = null
    this.gridLayer = null
    this.ready = false
    this.destroyed = false
    this.compareLeft = 0
    this.compareLoading = null
    this.show = { model: true, points: false, imagery: false, overlay: true }
    this.activePreset = 'overview'
    this.sceneHour = 14
    this.cruiseActive = false
    this._cruiseState = null
    this._lastLabelUpdate = 0
    this._lastTelemetryUpdate = 0
    this._lastFrameTime = 0
    this._maxRemaining = 0
    this._modelReadyTimer = null
    this._poiEffects = new Map()
    this._poiPositions = new Map()
    this.poiDiagnostics = {}
    this._boundInteractiveStop = () => {
      if (this.cruiseActive) {
        this.cruiseActive = false
        this.viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY)
        this.callbacks.onCruiseChange?.(false)
      }
    }
    this._tick = this._tick.bind(this)
    this._handleResize = this._handleResize.bind(this)
  }

  async init() {
    try {
      this._tiandituKey = this.callbacks.getTiandituKey?.() || ''
      this._createViewer()
      this.setTiandituKey(this._tiandituKey)
      this._createThreeWorld()
      this._bindInput()
      this._resizeObserver = new ResizeObserver(this._handleResize)
      this._resizeObserver.observe(this.els.shell)
      this._handleResize()
      this._loopHandle = requestAnimationFrame(this._tick)
      await this._loadModel()
    } catch (error) {
      this.callbacks.onError?.(error)
      throw error
    }
  }

  _createViewer() {
    // 天地图浏览器 key 对短时并发较敏感；限制单域并发，避免首屏大量瓦片触发 429。
    if (Cesium.RequestScheduler) {
      Cesium.RequestScheduler.maximumRequestsPerServer = 3
    }
    const viewer = new Cesium.Viewer(this.els.primary, viewerOptions())
    viewer.useDefaultRenderLoop = false
    this.viewer = viewer

    const scene = viewer.scene
    scene.backgroundColor = Cesium.Color.fromCssColorString('#020b12')
    scene.globe.baseColor = Cesium.Color.fromCssColorString('#031c27')
    scene.globe.enableLighting = false
    scene.globe.showGroundAtmosphere = true
    scene.globe.depthTestAgainstTerrain = true
    scene.fog.enabled = true
    scene.fog.density = 0.00012
    scene.fog.minimumBrightness = 0.025
    scene.skyAtmosphere.show = true
    viewer.camera.frustum.fov = Cesium.Math.toRadians(55)
    viewer.camera.frustum.near = 0.5
    viewer.camera.frustum.far = 20000000
    scene.screenSpaceCameraController.minimumZoomDistance = 45
    scene.screenSpaceCameraController.maximumZoomDistance = 35000

    // 未配置天地图 key 时，以本地生成的深海经纬网作纯前端降级背景。
    // 它不请求任何境外瓦片，也不冒充天地图影像。
    this.gridLayer = viewer.imageryLayers.addImageryProvider(
      new Cesium.GridImageryProvider({
        color: Cesium.Color.fromCssColorString('#8be8e8').withAlpha(0.18),
        backgroundColor: Cesium.Color.fromCssColorString('#031c27'),
        glowColor: Cesium.Color.fromCssColorString('#000000').withAlpha(0),
        glowWidth: 0,
        cellAlpha: 0.045,
        lineCount: 2,
        lineThickness: 1
      })
    )
    this.gridLayer.brightness = 0.78

    this.anchorCartesian = Cesium.Cartesian3.fromDegrees(OBSERVATORY.anchor.lon, OBSERVATORY.anchor.lat, 0)
    this.enuToEcef = Cesium.Transforms.eastNorthUpToFixedFrame(this.anchorCartesian)
    this.ecefToEnu = Cesium.Matrix4.inverseTransformation(this.enuToEcef, new Cesium.Matrix4())
    this._scratchView = new Cesium.Matrix4()
    this._scratchArray = new Float32Array(16)
    this._scratchVec3 = new Cesium.Cartesian3()
    this._scratchCarto = new Cesium.Cartographic()

    this._configureLight(this.sceneHour)
  }

  _createThreeWorld() {
    const renderer = new THREE.WebGLRenderer({
      canvas: this.els.overlay,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    })
    renderer.setClearColor(0x000000, 0)
    renderer.autoClear = true
    this.renderer = renderer

    this.threeScene = new THREE.Scene()
    this.threeCamera = new THREE.PerspectiveCamera(55, 1, 0.5, 20000000)
    this.threeCamera.matrixAutoUpdate = false
    this.threeCamera.matrixWorldAutoUpdate = false
    this.threeCamera.matrixWorldInverse.identity()
    this.threeCamera.matrixWorld.identity()
    this.threeRoot = new THREE.Group()
    this.threeRoot.name = 'island-three-overlay'
    this.threeScene.add(this.threeRoot)
    this._threeReady = false
  }

  _bindInput() {
    const eventHost = this.viewer.canvas
    eventHost.addEventListener('pointerdown', this._boundInteractiveStop, true)
    eventHost.addEventListener('wheel', this._boundInteractiveStop, { capture: true, passive: true })
    eventHost.addEventListener('touchstart', this._boundInteractiveStop, { capture: true, passive: true })
  }

  _unbindInput() {
    if (!this.viewer) return
    const eventHost = this.viewer.canvas
    eventHost.removeEventListener('pointerdown', this._boundInteractiveStop, true)
    eventHost.removeEventListener('wheel', this._boundInteractiveStop, true)
    eventHost.removeEventListener('touchstart', this._boundInteractiveStop, true)
  }

  async _loadModel() {
    this.callbacks.onProgress?.({ phase: 'model', remaining: null, percent: 6, label: '校准 ECEF 地理基准' })
    const tileset = await Cesium.Cesium3DTileset.fromUrl(MODEL_URL, {
      maximumScreenSpaceError: 24,
      dynamicScreenSpaceError: true,
      dynamicScreenSpaceErrorDensity: 0.00278,
      dynamicScreenSpaceErrorFactor: 4.0,
      cullRequestsWhileMoving: true,
      cullRequestsWhileMovingMultiplier: 40,
      loadSiblings: false
    })
    if (this.destroyed) {
      tileset.destroy()
      return
    }
    this.modelTileset = tileset
    this.modelTileset.show = true
    this._maxRemaining = 0
    const progressEvent = tileset.loadProgress || tileset.tileLoadProgressEvent
    this._removeModelProgress = progressEvent.addEventListener((pendingRequests = 0, processingTiles = 0) => {
      const remaining = pendingRequests + processingTiles
      this._maxRemaining = Math.max(this._maxRemaining, remaining)
      const percent = remaining === 0 ? 100 : Math.max(10, Math.min(96, Math.round((1 - remaining / Math.max(1, this._maxRemaining)) * 100)))
      this.callbacks.onProgress?.({ phase: 'model', remaining, percent, label: '加载实景三维瓦片' })
      if (remaining === 0) this._markModelReady()
    })
    tileset.initialTilesLoaded.addEventListener(() => this._markModelReady())
    this.viewer.scene.primitives.add(tileset)

    this.modelSphere = tileset.boundingSphere
    this.modelRadius = this.modelSphere.radius
    this.modelCenterEcef = Cesium.Cartesian3.clone(this.modelSphere.center)
    this.modelCenterEnu = Cesium.Matrix4.multiplyByPoint(this.ecefToEnu, this.modelCenterEcef, new Cesium.Cartesian3())
    this.targetFrame = Cesium.Transforms.eastNorthUpToFixedFrame(this.modelCenterEcef)
    this._viewBounds = new Cesium.BoundingSphere(Cesium.Cartesian3.clone(this.modelSphere.center), this.modelRadius)
    this._prepareThreeOverlayMetrics()

    this.applyPreset('overview', 0)
    this.setHour(this.sceneHour)
    this._modelReadyTimer = window.setTimeout(() => this._markModelReady(), 30000)
  }

  _prepareThreeOverlayMetrics() {
    if (!this.threeRoot) return
    this._threeReady = true
  }

  _markModelReady() {
    if (this.ready || !this.threeRoot || this.destroyed) return
    this.ready = true
    window.clearTimeout(this._modelReadyTimer)
    this.callbacks.onProgress?.({ phase: 'model', remaining: 0, percent: 100, label: '实景模型已落位' })
    // 让 Cesium 完成一次构图后再用深度缓冲采样点位高程。
    window.setTimeout(() => {
      if (this.destroyed) return
      this._buildThreeContent()
      this.callbacks.onReady?.()
    }, 180)
  }

  _prepareWorld() {
    const imageryAvailable = hasTiandituKey(this._tiandituKey) && this.imageryLayers.length > 0
    if (this.gridLayer) this.gridLayer.show = !(imageryAvailable && this.show.imagery)
  }

  setTiandituKey(key) {
    this._tiandituKey = key
    if (hasTiandituKey(key) && !this.imageryLayers.length) {
      const makeProvider = (layer, creditText) => new Cesium.UrlTemplateImageryProvider({
        url: `https://t{s}.tianditu.gov.cn/${layer}_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${layer}&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${encodeURIComponent(key.trim())}`,
        subdomains: TIANDITU_SUBDOMAINS,
        tilingScheme: new Cesium.WebMercatorTilingScheme(),
        maximumLevel: 17,
        credit: new Cesium.Credit(creditText, false)
      })
      const imagery = this.viewer.imageryLayers.addImageryProvider(makeProvider('img', '天地图 · 影像'), 0)
      const labels = this.viewer.imageryLayers.addImageryProvider(makeProvider('cia', '天地图 · 注记'), 1)
      imagery.show = false
      labels.show = false
      this.imageryLayers = [imagery, labels]
    }
    this._prepareWorld()
  }

  _configureLight(hour) {
    if (!this.viewer) return
    const night = hour < 6 || hour >= 18
    this.viewer.scene.backgroundColor = Cesium.Color.fromCssColorString(night ? '#01060c' : '#020b12')
    this.viewer.scene.globe.enableLighting = night
    this.viewer.scene.fog.density = night ? 0.00018 : 0.00012

    const enuDir = new Cesium.Cartesian3(0.32, 0.46, -0.82)
    Cesium.Cartesian3.normalize(enuDir, enuDir)
    const rot = Cesium.Matrix4.getMatrix3(this.enuToEcef, new Cesium.Matrix3())
    const worldDir = Cesium.Matrix3.multiplyByVector(rot, enuDir, new Cesium.Cartesian3())
    Cesium.Cartesian3.normalize(worldDir, worldDir)
    this.viewer.scene.light = new Cesium.DirectionalLight({
      direction: worldDir,
      intensity: night ? 0.9 : 2.4,
      color: Cesium.Color.fromCssColorString(night ? '#9bcfff' : '#fff4df')
    })
  }

  setHour(hour) {
    this.sceneHour = hour
    this._configureLight(hour)
  }

  applyPreset(name, duration = 1.5) {
    if (!this.modelTileset || !this._viewBounds) return false
    const preset = PRESETS[name] || PRESETS.overview
    this._stopCruise(true)
    this.activePreset = name
    const offset = new Cesium.HeadingPitchRange(
      preset.heading,
      preset.pitch,
      this.modelRadius * preset.rangeFactor
    )
    if (duration <= 0) {
      this.viewer.camera.viewBoundingSphere(this._viewBounds, offset)
      this.viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY)
    } else {
      this.viewer.camera.flyToBoundingSphere(this._viewBounds, {
        offset,
        duration,
        easingFunction: Cesium.EasingFunction.QUADRATIC_IN_OUT
      })
    }
    this._lastPreset = preset
    return true
  }

  setCruising(active) {
    if (!this.modelTileset || !this.targetFrame) return false
    if (active === this.cruiseActive) return true
    if (!active) {
      this._stopCruise(true)
      return true
    }
    const preset = this._lastPreset || PRESETS.overview
    this.cruiseActive = true
    this._cruiseState = {
      startedAt: performance.now(),
      heading: preset.heading,
      pitch: preset.pitch,
      range: this.modelRadius * preset.rangeFactor
    }
    this.viewer.camera.lookAtTransform(
      this.targetFrame,
      new Cesium.HeadingPitchRange(this._cruiseState.heading, this._cruiseState.pitch, this._cruiseState.range)
    )
    return true
  }

  _stopCruise(notify = false) {
    if (!this.cruiseActive) return
    this.cruiseActive = false
    this.viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY)
    if (notify) this.callbacks.onCruiseChange?.(false)
  }

  async setLayer(id, enabled) {
    if (id === 'model') {
      this.show.model = Boolean(enabled)
      if (this.modelTileset) this.modelTileset.show = this.show.model
      return true
    }
    if (id === 'overlay') {
      this.show.overlay = Boolean(enabled)
      if (this.threeRoot) this.threeRoot.visible = this.show.overlay
      if (!this.show.overlay) this.callbacks.onMarkers?.({ items: [], visible: false })
      return true
    }
    if (id === 'imagery') {
      if (!this.imageryLayers.length) {
        this.show.imagery = false
        return false
      }
      this.show.imagery = Boolean(enabled)
      this.imageryLayers.forEach(layer => { layer.show = this.show.imagery })
      if (this.gridLayer) this.gridLayer.show = !this.show.imagery
      return true
    }
    if (id === 'points') {
      if (enabled) {
        await this._ensurePointTileset()
        this.show.points = true
        this.pointTileset.show = true
      } else {
        this.show.points = false
        if (this.pointTileset) this.pointTileset.show = false
      }
      return true
    }
    return false
  }

  async _ensurePointTileset() {
    if (this.pointTileset) return this.pointTileset
    this.callbacks.onPointState?.({ loading: true, ready: false })
    try {
      const tileset = await Cesium.Cesium3DTileset.fromUrl(POINT_URL, {
        maximumScreenSpaceError: 4,
        cullRequestsWhileMoving: true,
        cullRequestsWhileMovingMultiplier: 30
      })
      if (this.destroyed) {
        tileset.destroy()
        return null
      }
      tileset.show = true
      this.viewer.scene.primitives.add(tileset)
      this.pointTileset = tileset
      this.callbacks.onPointState?.({ loading: false, ready: true })
      return tileset
    } catch (error) {
      this.callbacks.onPointState?.({ loading: false, ready: false, error })
      this.callbacks.onNotice?.('激光点云加载失败，已保留实景模型视图')
      throw error
    }
  }

  async setCompare(leftPixelsPercent) {
    const value = Math.max(0, Math.min(100, Number(leftPixelsPercent) || 0))
    this.compareLeft = value
    if (value <= 0 || this.compareViewer) return
    await this._ensureCompareViewer()
  }

  async _ensureCompareViewer() {
    if (this.compareViewer || this.compareLoading) return
    this.compareLoading = (async () => {
      this.callbacks.onCompareState?.({ loading: true, ready: false })
      const compareEl = this.els.getCompareStage?.()
      if (!compareEl) throw new Error('卷帘画布尚未挂载')
      const viewer = new Cesium.Viewer(compareEl, viewerOptions())
      viewer.useDefaultRenderLoop = false
      viewer.scene.screenSpaceCameraController.enableInputs = false
      viewer.scene.backgroundColor = Cesium.Color.fromCssColorString('#01070d')
      viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString('#020f17')
      viewer.scene.globe.enableLighting = false
      viewer.scene.fog.enabled = true
      viewer.camera.frustum.fov = Cesium.Math.toRadians(55)
      viewer.camera.frustum.near = 0.5
      viewer.camera.frustum.far = 20000000
      viewer.imageryLayers.removeAll()
      this.compareViewer = viewer
      try {
        const tileset = await Cesium.Cesium3DTileset.fromUrl(POINT_URL, {
          maximumScreenSpaceError: 4,
          cullRequestsWhileMoving: false
        })
        if (this.destroyed) {
          tileset.destroy()
          return
        }
        viewer.scene.primitives.add(tileset)
        this.compareTileset = tileset
        this._syncCompareCamera()
        this.callbacks.onCompareState?.({ loading: false, ready: true })
      } catch (error) {
        this.callbacks.onCompareState?.({ loading: false, ready: false, error })
        this.callbacks.onNotice?.('点云卷帘层加载失败；实景主视图不受影响')
      }
    })()
    try {
      await this.compareLoading
    } finally {
      this.compareLoading = null
    }
  }

  _buildThreeContent() {
    if (this._threeContentBuilt) return
    this._threeContentBuilt = true
    const center = this.modelCenterEnu
    const radius = this.modelRadius || 280

    // 地台环 / 罗盘刻度：位置来自真实 tileset.boundingSphere，不手工猜。
    this._flange = new THREE.Group()
    this._flange.position.set(center.x, center.y, center.z - radius * 0.5)
    this.threeRoot.add(this._flange)

    const flangeMaterial = new THREE.MeshBasicMaterial({
      color: 0x61dfe3,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide
    })
    const ringGeometry = new THREE.RingGeometry(1, 1.008, 160)
    const ringA = new THREE.Mesh(ringGeometry, flangeMaterial)
    ringA.scale.setScalar(radius * 1.02)
    this._flange.add(ringA)
    const ringB = new THREE.Mesh(new THREE.RingGeometry(0.88, 0.884, 160), flangeMaterial.clone())
    ringB.material.opacity = 0.2
    ringB.scale.setScalar(radius * 1.02)
    this._flange.add(ringB)

    const tickPositions = []
    for (let i = 0; i < 96; i += 1) {
      const angle = (i / 96) * Math.PI * 2
      const long = i % 8 === 0
      const inner = radius * 1.03
      const outer = radius * (long ? 1.095 : 1.05)
      tickPositions.push(
        Math.cos(angle) * inner, Math.sin(angle) * inner, 0,
        Math.cos(angle) * outer, Math.sin(angle) * outer, 0
      )
    }
    const ticks = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tickPositions, 3)),
      new THREE.LineBasicMaterial({ color: 0x80ebeb, transparent: true, opacity: 0.46, blending: THREE.AdditiveBlending, depthWrite: false })
    )
    this._flange.add(ticks)

    // 扫描环：从岛体轮廓外扩，使用叠加混合，动画由帧循环驱动。
    this._scanRing = new THREE.Mesh(
      new THREE.RingGeometry(0.985, 1, 160),
      new THREE.MeshBasicMaterial({
        color: 0x7cf4eb,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide
      })
    )
    this._scanRing.position.set(center.x, center.y, center.z - radius * 0.45)
    this._scanRing.scale.setScalar(radius * 1.04)
    this.threeRoot.add(this._scanRing)

    // 悬浮数据粒子：全部位于 ENU 米制空间中，围绕模型而非屏幕坐标。
    const random = seededRandom()
    const count = 180
    const positions = new Float32Array(count * 3)
    const phases = new Float32Array(count)
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2
      const r = radius * (0.72 + random() * 1.02)
      positions[i * 3] = Math.cos(angle) * r
      positions[i * 3 + 1] = Math.sin(angle) * r
      positions[i * 3 + 2] = (random() - 0.46) * radius * 1.02
      phases[i] = random() * Math.PI * 2
    }
    const particleGeometry = new THREE.BufferGeometry()
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    this._particles = new THREE.Points(
      particleGeometry,
      new THREE.PointsMaterial({
        color: 0x8df6ed,
        size: 3.4,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
        sizeAttenuation: true
      })
    )
    this._particles.position.set(center.x, center.y, center.z)
    this._particlePhases = phases
    this.threeRoot.add(this._particles)

    // 各业务点位先用示例；用 scene.sampleHeight 采样真实 3D Tiles 表面高程。
    const fallbackZ = center.z + radius * 0.1
    this._poiPositions.clear()
    POIS.forEach((poi) => {
      const enu = new Cesium.Cartesian3(poi.offset[0], poi.offset[1], 0)
      const ecef = Cesium.Matrix4.multiplyByPoint(this.enuToEcef, enu, new Cesium.Cartesian3())
      const cartographic = Cesium.Ellipsoid.WGS84.cartesianToCartographic(ecef)
      let sampled = null
      try {
        sampled = this.viewer.scene.sampleHeight(cartographic)
      } catch (error) {
        sampled = null
      }
      const validSampled = Number.isFinite(sampled) && Math.abs(sampled) < 1200
      const surfaceZ = validSampled ? sampled : fallbackZ
      this.poiDiagnostics[poi.id] = { sampleHeight: validSampled ? sampled : null, fallback: !validSampled, surfaceZ }
      this._addPoiEffect(poi, new THREE.Vector3(poi.offset[0], poi.offset[1], surfaceZ + 1.5))
      this._poiPositions.set(poi.id, {
        base: new THREE.Vector3(poi.offset[0], poi.offset[1], surfaceZ + 1.5),
        label: new THREE.Vector3(poi.offset[0], poi.offset[1], surfaceZ + 65),
        lon: Cesium.Math.toDegrees(cartographic.longitude),
        lat: Cesium.Math.toDegrees(cartographic.latitude),
        sampledHeight: validSampled ? sampled : null
      })
    })
    this.threeRoot.visible = this.show.overlay
  }

  _addPoiEffect(poi, basePosition) {
    const color = new THREE.Color(0x74f2ec)
    const group = new THREE.Group()
    group.position.copy(basePosition)
    group.name = `poi-${poi.id}`
    this.threeRoot.add(group)

    const ringMaterial = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide
    })
    const pulseRing = new THREE.Mesh(new THREE.RingGeometry(10, 12.2, 56), ringMaterial)
    group.add(pulseRing)
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(16.8, 17.4, 56), ringMaterial.clone())
    outerRing.material.opacity = 0.36
    group.add(outerRing)

    const beamGeometry = new THREE.CylinderGeometry(0.55, 0.55, 56, 8, 1, true)
    beamGeometry.translate(0, 28, 0)
    beamGeometry.rotateX(Math.PI / 2)
    const beam = new THREE.Mesh(
      beamGeometry,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide
      })
    )
    group.add(beam)

    const head = new THREE.Mesh(
      new THREE.OctahedronGeometry(3.3, 0),
      new THREE.MeshBasicMaterial({ color: 0xdffef8, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })
    )
    head.position.z = 56
    group.add(head)
    this._poiEffects.set(poi.id, { group, pulseRing, outerRing, beam, head, phase: Math.random() * Math.PI * 2 })
  }

  setSelectedPoi(id) {
    this.selectedPoiId = id
  }

  focusPoi(id) {
    this._stopCruise(true)
    const point = this._poiPositions.get(id)
    if (!point || !this.viewer) return false
    const enu = new Cesium.Cartesian3(point.label.x, point.label.y, point.base.z + 24)
    const ecef = Cesium.Matrix4.multiplyByPoint(this.enuToEcef, enu, new Cesium.Cartesian3())
    const smallSphere = new Cesium.BoundingSphere(ecef, 80)
    this.viewer.camera.flyToBoundingSphere(smallSphere, {
      offset: new Cesium.HeadingPitchRange(
        this._lastPreset?.heading ?? PRESETS.overview.heading,
        Cesium.Math.toRadians(-30),
        500
      ),
      duration: 1.35,
      easingFunction: Cesium.EasingFunction.QUADRATIC_IN_OUT
    })
    return true
  }

  _syncCompareCamera() {
    if (!this.compareViewer || !this.viewer) return
    const from = this.viewer.camera
    const to = this.compareViewer.camera
    to.setView({
      destination: Cesium.Cartesian3.clone(from.positionWC),
      orientation: {
        direction: Cesium.Cartesian3.clone(from.directionWC),
        up: Cesium.Cartesian3.clone(from.upWC)
      }
    })
    to.frustum.fov = from.frustum.fov
    to.frustum.near = from.frustum.near
    to.frustum.far = from.frustum.far
  }

  _updateCruise(now) {
    if (!this.cruiseActive || !this._cruiseState || !this.targetFrame) return
    const elapsed = (now - this._cruiseState.startedAt) / 1000
    const heading = this._cruiseState.heading + elapsed * Cesium.Math.toRadians(3.0)
    this.viewer.camera.lookAtTransform(
      this.targetFrame,
      new Cesium.HeadingPitchRange(heading, this._cruiseState.pitch, this._cruiseState.range)
    )
  }

  _syncThreeCamera() {
    if (!this.viewer || !this.threeCamera) return
    const camera = this.viewer.camera
    Cesium.Matrix4.multiply(camera.viewMatrix, this.enuToEcef, this._scratchView)
    Cesium.Matrix4.toArray(this._scratchView, this._scratchArray)
    this.threeCamera.matrixWorldInverse.fromArray(this._scratchArray)
    this.threeCamera.matrixWorld.copy(this.threeCamera.matrixWorldInverse).invert()
    Cesium.Matrix4.toArray(camera.frustum.projectionMatrix, this._scratchArray)
    this.threeCamera.projectionMatrix.fromArray(this._scratchArray)
    this.threeCamera.projectionMatrixInverse.copy(this.threeCamera.projectionMatrix).invert()
  }

  _updateThreeAnimation(timeMs, delta) {
    if (!this.threeRoot) return
    const t = timeMs / 1000
    if (this._flange) this._flange.rotation.z = t * 0.035
    if (this._scanRing) {
      const phase = (t * 0.21) % 1
      const scale = this.modelRadius * (1.04 + phase * 0.52)
      this._scanRing.scale.setScalar(scale)
      this._scanRing.material.opacity = (1 - phase) * 0.28
    }
    if (this._particles) {
      this._particles.rotation.z = t * 0.018
      this._particles.position.z = (this.modelCenterEnu?.z || 0) + Math.sin(t * 0.35) * 7
    }
    for (const [id, fx] of this._poiEffects) {
      const active = id === this.selectedPoiId
      const speed = active ? 3.6 : 1.8
      const pulse = 1 + 0.18 * Math.sin(t * speed + fx.phase)
      fx.pulseRing.scale.setScalar(pulse)
      fx.outerRing.scale.setScalar(1 + 0.12 * Math.sin(t * speed * 0.7 + fx.phase + 1))
      fx.outerRing.material.opacity = (active ? 0.75 : 0.32) + 0.12 * Math.sin(t * speed + fx.phase)
      fx.head.rotation.z = t * (active ? 1.8 : 0.65)
      fx.head.scale.setScalar(active ? 1.25 + 0.12 * Math.sin(t * 4) : 1)
      const color = active ? 0xffc47e : 0x74f2ec
      fx.pulseRing.material.color.setHex(color)
      fx.outerRing.material.color.setHex(color)
      fx.beam.material.color.setHex(color)
    }
    return delta
  }

  _updateMarkerScreens(now) {
    if (!this.threeCamera || !this.callbacks.onMarkers) return
    if (now - this._lastLabelUpdate < 70) return
    this._lastLabelUpdate = now
    if (!this.show.overlay) {
      this.callbacks.onMarkers({ items: [], visible: false, width: this.els.primary.clientWidth, height: this.els.primary.clientHeight })
      return
    }
    const w = this.els.primary.clientWidth
    const h = this.els.primary.clientHeight
    const items = []
    for (const poi of POIS) {
      const info = this._poiPositions.get(poi.id)
      if (!info) continue
      const projected = info.label.clone().project(this.threeCamera)
      items.push({
        id: poi.id,
        x: (projected.x * 0.5 + 0.5) * w,
        y: (-projected.y * 0.5 + 0.5) * h,
        visible: projected.z > -1 && projected.z < 1 && Math.abs(projected.x) <= 1.08 && Math.abs(projected.y) <= 1.08,
        lon: info.lon,
        lat: info.lat,
        height: info.sampledHeight
      })
    }
    this.callbacks.onMarkers({ items, visible: true, width: w, height: h })
  }

  _updateTelemetry(now) {
    if (!this.viewer || !this.callbacks.onTelemetry) return
    if (now - this._lastTelemetryUpdate < 300) return
    this._lastTelemetryUpdate = now
    const carto = this.viewer.camera.positionCartographic
    this.callbacks.onTelemetry({
      cameraHeight: Math.max(0, carto.height),
      heading: Cesium.Math.toDegrees(this.viewer.camera.heading),
      pitch: Cesium.Math.toDegrees(this.viewer.camera.pitch)
    })
  }

  _tick(now) {
    if (this.destroyed) return
    const delta = Math.min(0.05, (now - this._lastFrameTime) / 1000 || 0.016)
    this._lastFrameTime = now
    try {
      if (this.compareLeft > 0) {
        this._updateCruise(now)
      } else if (this.cruiseActive) {
        this._updateCruise(now)
      }
      this._syncCompareCamera()
      if (this.compareViewer && this.compareLeft > 0) this.compareViewer.render()
      this.viewer.render()
      this._syncThreeCamera()
      this._updateThreeAnimation(now, delta)
      this.renderer.render(this.threeScene, this.threeCamera)
      this._updateMarkerScreens(now)
      this._updateTelemetry(now)
    } catch (error) {
      this.callbacks.onError?.(error)
    }
    this._loopHandle = requestAnimationFrame(this._tick)
  }

  _handleResize() {
    if (!this.viewer || this.destroyed) return
    const w = Math.max(2, this.els.shell.clientWidth)
    const h = Math.max(2, this.els.shell.clientHeight)
    this.viewer.resize()
    if (this.compareViewer) this.compareViewer.resize()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.callbacks.onViewportResize?.({ width: w, height: h })
  }

  resize() {
    this._handleResize()
  }

  /**
   * 自动化验收用：把同一 ENU 点分别经过 Cesium 世界投影和 Three 相机投影，
   * 返回像素误差，证明双画布相机矩阵/ENU 基一致。
   */
  getAlignmentReport() {
    if (!this.ready || !this.viewer) return null
    this._syncThreeCamera()
    const w = this.els.primary.clientWidth
    const h = this.els.primary.clientHeight
    const samples = []
    for (const poi of POIS) {
      const info = this._poiPositions.get(poi.id)
      if (!info) continue
      const p = info.label
      const ecef = Cesium.Matrix4.multiplyByPoint(this.enuToEcef, new Cesium.Cartesian3(p.x, p.y, p.z), new Cesium.Cartesian3())
      const c = this.viewer.scene.cartesianToCanvasCoordinates(ecef)
      if (!c) continue
      const v = p.clone().project(this.threeCamera)
      const tx = (v.x * 0.5 + 0.5) * w
      const ty = (-v.y * 0.5 + 0.5) * h
      samples.push({ id: poi.id, cesium: [c.x, c.y], three: [tx, ty], deltaPx: Math.hypot(c.x - tx, c.y - ty) })
    }
    return {
      width: w,
      height: h,
      maxDeltaPx: samples.reduce((max, s) => Math.max(max, s.deltaPx), 0),
      avgDeltaPx: samples.length ? samples.reduce((sum, s) => sum + s.deltaPx, 0) / samples.length : null,
      samples,
      poiHeights: this.poiDiagnostics,
      modelCenterEnu: this.modelCenterEnu ? [this.modelCenterEnu.x, this.modelCenterEnu.y, this.modelCenterEnu.z] : null,
      modelRadius: this.modelRadius
    }
  }

  getState() {
    return {
      ready: this.ready,
      show: { ...this.show },
      activePreset: this.activePreset,
      compareLeft: this.compareLeft,
      cruiseActive: this.cruiseActive,
      hour: this.sceneHour,
      hasModelTileset: Boolean(this.modelTileset),
      hasPointTileset: Boolean(this.pointTileset),
      hasCompareViewer: Boolean(this.compareViewer),
      tileCount: TILE_METRICS.tileCount
    }
  }

  /** 仅供验收/选点调试：在 ENU 平面上采样真实 3D Tiles 表面高程。 */
  sampleEnvelopeGrid(step = 20) {
    const hits = []
    for (let east = 70; east <= 620; east += step) {
      for (let north = -310; north <= 330; north += step) {
        const enu = new Cesium.Cartesian3(east, north, 0)
        const ecef = Cesium.Matrix4.multiplyByPoint(this.enuToEcef, enu, new Cesium.Cartesian3())
        const carto = Cesium.Ellipsoid.WGS84.cartesianToCartographic(ecef)
        let height = null
        try {
          height = this.viewer.scene.sampleHeight(carto)
        } catch (error) {
          height = null
        }
        if (Number.isFinite(height) && height > 0.8) {
          hits.push({ east, north, height: Number(height.toFixed(2)) })
        }
      }
    }
    return hits
  }

  destroy() {
    this.destroyed = true
    cancelAnimationFrame(this._loopHandle)
    window.clearTimeout(this._modelReadyTimer)
    this._removeModelProgress?.()
    this._resizeObserver?.disconnect()
    this._unbindInput()
    this._poiEffects?.clear()
    this._poiPositions?.clear()
    try {
      this.renderer?.dispose()
    } catch { /* noop */ }
    try {
      this.compareViewer?.destroy()
    } catch { /* noop */ }
    try {
      this.viewer?.destroy()
    } catch { /* noop */ }
    this.compareViewer = null
    this.viewer = null
    this.renderer = null
  }
}
