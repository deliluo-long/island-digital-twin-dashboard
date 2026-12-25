/**
 * 大屏数据层。
 * - TILE_METRICS / POIS 的几何定位来自本地 3DTiles 实测；
 * - ENV_* / VISITS / ALERTS 均为「示例数据，待接后端」，后续可直接替换为 API。
 * - 地名“澜屿”只是项目代号，不是对真实岛屿的法定命名。
 */

export const TIANDITU_KEY_PLACEHOLDER = '请到天地图开放平台自行申请 key 并替换此占位符'

export const OBSERVATORY = {
  codename: '澜屿',
  name: '海岛实景三维数字孪生智能大屏',
  station: 'TIDAL OBSERVATORY / 01',
  datum: 'CGCS2000 · WGS84',
  projection: 'GEOGRAPHIC / ECEF',
  anchor: { lon: 114.532471, lat: 22.467041, label: '区域中心' },
  modelCenter: { lon: 114.5357355, lat: 22.4671523, label: '模型包围中心' }
}

export const TILE_METRICS = Object.freeze({
  bounds: {
    west: 114.521484375,
    east: 114.54345703125,
    south: 22.4560546875,
    north: 22.47802734375
  },
  regionSpanKm: { ew: 2.26, ns: 2.45 },
  regionAreaKm2: 5.53,
  footprintAreaKm2: 0.17,
  pointCount: 5290909,
  pointTiles: 961,
  tileCount: 45,
  lodCount: 3,
  lodTriangles: {
    'LOD-2': 3499159,
    'LOD-1': 6976447,
    'LOD-0': 10450335
  },
  highestLodTriangles: 10450335,
  meshTiles: 45,
  /** 由根 boundingVolume.box + root.transform 换算得到的 ENU 包络（m）。 */
  modelEnvelope: {
    min: [104.6, -268.3, -233.0],
    max: [567.4, 292.9, 230.1],
    center: [336.0, 12.3, -1.4]
  }
})

export const LAYERS = [
  { id: 'model', label: '实景模型', hint: '3DTiles · LOD 0–2' },
  { id: 'points', label: '激光点云', hint: '3dtiles_las · 529 万点' },
  { id: 'imagery', label: '天地图', hint: '合规影像 / 注记' },
  { id: 'overlay', label: '三维标绘', hint: 'Three.js 动态叠加' }
]

export const CAMERA_PRESETS = [
  { id: 'overview', label: '全景', en: 'PANORAMA', hint: '斜俯视 · 实景全貌' },
  { id: 'top', label: '俯视', en: 'ZENITH', hint: '垂直俯视 · 看清边界' },
  { id: 'low', label: '低空', en: 'LOW PASS', hint: '贴近海面的低空视角' },
  { id: 'coast', label: '海岸线', en: 'COASTLINE', hint: '沿岸线观察地形纹理' }
]

/**
 * ENU 偏移以提示词给定的区域中心为原点（x=东，y=北，单位 m）。
 * 模型真实包围中心约在 (336, 12) m，因此点位落在实际重建范围内。
 * 这些是模拟业务点位，用于展示标绘与告警联动，不代表真实设施。
 */
export const POIS = [
  {
    id: 'tide',
    code: 'TIDE-01',
    name: '潮汐观测站',
    category: '监测点',
    offset: [420, -10],
    labelSide: 'right',
    status: '在线',
    metricLabel: '实时潮位',
    metricValue: '2.36 m',
    summary: '近岸潮位与波高连续采样点，10 分钟窗口内潮位上升 0.32 m。',
    meta: [
      ['采样周期', '5 min'],
      ['盐度', '30.8‰'],
      ['数据状态', '示例数据']
    ]
  },
  {
    id: 'ecology',
    code: 'ECO-03',
    name: '生态样方 E-03',
    category: '监测点',
    offset: [295, -85],
    labelSide: 'right',
    status: '稳定',
    metricLabel: '植被覆盖',
    metricValue: '78.4%',
    summary: '位于岛体中部的生态样方，叠加多光谱巡检与影像匹配度复核。',
    meta: [
      ['样方面积', '30 × 30 m'],
      ['影像匹配', '82%'],
      ['数据状态', '示例数据']
    ]
  },
  {
    id: 'wind',
    code: 'WIND-02',
    name: '北岸风塔',
    category: '监测点',
    offset: [320, 15],
    labelSide: 'left',
    status: '关注',
    metricLabel: '3 min 均风速',
    metricValue: '8.9 m/s',
    summary: '北岸迎风面微型风塔，近 3 分钟阵风抬升，已进入关注阈值。',
    meta: [
      ['风向', '东南风 142°'],
      ['阵风', '10.2 m/s'],
      ['数据状态', '示例数据']
    ]
  },
  {
    id: 'lighthouse',
    code: 'NAV-01',
    name: '南岬灯标',
    category: '观景地标',
    offset: [370, -110],
    labelSide: 'right',
    status: '在线',
    metricLabel: '航标状态',
    metricValue: '正常',
    summary: '南岬岸线的视觉地标与航行参照点，可联动查看周边三维实景。',
    meta: [
      ['视域方向', '东南外海'],
      ['灯质', '示例：等明暗'],
      ['数据状态', '示例数据']
    ]
  },
  {
    id: 'view',
    code: 'VIEW-02',
    name: '主峰观景台',
    category: '观景地标',
    offset: [345, -60],
    labelSide: 'left',
    status: '正常',
    metricLabel: '瞬时承载',
    metricValue: '42%',
    summary: '位于岛体高处的观景节点，可承载客流、视频巡检等业务信息。',
    meta: [
      ['瞬时人数', '126 人'],
      ['舒适度', '良好'],
      ['数据状态', '示例数据']
    ]
  },
  {
    id: 'station',
    code: 'BASE-01',
    name: '岸基数据站',
    category: '基础设施',
    offset: [270, -60],
    labelSide: 'left',
    status: '在线',
    metricLabel: '链路健康',
    metricValue: '99.8%',
    summary: '岸基边缘数据汇聚节点，承载环境、客流与视频样本的接入。',
    meta: [
      ['接入设备', '24 台'],
      ['时延', '18 ms'],
      ['数据状态', '示例数据']
    ]
  },
  {
    id: 'solar',
    code: 'PWR-01',
    name: '光储微网站',
    category: '基础设施',
    offset: [395, -85],
    labelSide: 'right',
    status: '在线',
    metricLabel: '当前出力',
    metricValue: '18.6 kW',
    summary: '为监测节点提供离网备电的微电网示范点，展示设备运行态势。',
    meta: [
      ['储能 SOC', '76%'],
      ['负载率', '54%'],
      ['数据状态', '示例数据']
    ]
  }
]

export const POI_CATEGORIES = [
  { name: '监测点', color: '#62e7e9', value: 3 },
  { name: '观景地标', color: '#a8edce', value: 2 },
  { name: '基础设施', color: '#ffc377', value: 2 }
]

/** 示例数据，待接后端。高程分布由模型包络估算，仅用于展示地貌统计图。 */
export const ELEVATION_BINS = {
  labels: ['-30', '0', '30', '60', '90', '120', '150', '180+'],
  values: [5, 12, 19, 25, 18, 11, 7, 3],
  unit: '%'
}

/** 示例数据，待接后端。 */
export const ENV_SNAP = {
  windSpeed: 5.6,
  windGust: 8.9,
  windDirection: 142,
  windDirectionText: '东南风',
  tide: 2.36,
  tideTrend: '+0.32 m / 10 min',
  temp: 24.6,
  humidity: 78,
  pressure: 1008.2
}

/** 示例数据，待接后端。 */
export const ENV_SERIES = {
  hours: ['00', '02', '04', '06', '08', '10', '12', '14', '16', '18', '20', '22', '24'],
  tide: [1.24, 0.92, 0.78, 1.06, 1.58, 2.04, 2.28, 2.14, 1.78, 1.56, 1.84, 2.18, 2.1],
  temperature: [18.4, 18.1, 18.3, 19.5, 21.4, 23.2, 24.8, 25.5, 25.2, 24.6, 23.4, 22.1, 21.4],
  humidity: [88, 90, 89, 86, 82, 79, 76, 74, 75, 78, 81, 84, 86],
  windRose: [12, 18, 28, 58, 44, 36, 24, 18]
}

/** 示例数据，待接后端。 */
export const VISIT_SERIES = {
  week: {
    label: '近 7 日',
    categories: ['12/19', '12/20', '12/21', '12/22', '12/23', '12/24', '12/25'],
    visits: [3120, 4360, 5080, 3710, 4020, 4430, 3860],
    capacity: [4800, 5000, 5200, 5000, 5000, 5200, 5000]
  },
  day: {
    label: '24 小时',
    categories: ['00', '03', '06', '09', '12', '15', '18', '21', '24'],
    visits: [60, 38, 142, 420, 790, 680, 510, 210, 96],
    capacity: [380, 380, 420, 760, 920, 900, 720, 440, 380]
  }
}

/** 示例告警，待接后端。点击告警会联动三维点位。 */
export const ALERTS = [
  {
    id: 'swell',
    level: 'warning',
    levelLabel: '关注',
    time: '20:14:08',
    title: '东侧潮位变化偏快',
    location: '潮汐观测站',
    pointId: 'tide',
    detail: '较 10 分钟前 +0.32 m'
  },
  {
    id: 'wind',
    level: 'caution',
    levelLabel: '提示',
    time: '20:11:42',
    title: '北岸风速阶跃',
    location: '北岸风塔',
    pointId: 'wind',
    detail: '3 分钟均值 8.9 m/s'
  },
  {
    id: 'match',
    level: 'info',
    levelLabel: '待复核',
    time: '19:56:12',
    title: '生态样方匹配度下降',
    location: '生态样方 E-03',
    pointId: 'ecology',
    detail: '影像匹配度 82%'
  }
]

/** 示例数据，待接后端；提供底部时间轴时切换场景时间。 */
export const SCENE_HOURS = [
  { value: 6, label: '06:00', name: '晨光' },
  { value: 10, label: '10:00', name: '上午' },
  { value: 14, label: '14:00', name: '午后' },
  { value: 18, label: '18:00', name: '暮色' },
  { value: 22, label: '22:00', name: '夜间' }
]
