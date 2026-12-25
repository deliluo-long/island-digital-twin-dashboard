# 澜屿 · 海岛实景三维数字孪生智能大屏

![1920×1080 总览（天地图已启用）](./docs/screenshots/11-tianditu-enabled-1920.png)

基于真实海岛实景 3D Tiles 构建的 Vue 3 大屏：**CesiumJS 负责真实地球、WGS84 3DTiles 与点云，Three.js 负责 ENU 标绘光柱、扫描环与粒子，ECharts 负责业务图表**。工程结构、组件拆分与深色科技大屏语言参考 [hawk86104/three-vue-tres](https://github.com/hawk86104/three-vue-tres)（TvT.js），并用更轻量的 Vite 工程承载；没有带入它庞大的 Fes 业务插件集。

当前状态：**可一键本地运行、真实模型已落位、本地 `.env.local` 已按用户要求写入天地图 key 并默认启用影像/注记**。能力基线验收 42/42 通过；启用天地图后的专项验证 200 个瓦片响应全部 200。三维地球周围的业务数据、告警与点位属性全部标注为「示例数据，待接后端」。

## 一、立即运行

环境：Node.js 20.10.0 / npm 10.2.3（已实测）；Windows + Chrome 159 / Edge / 支持 WebGL2 的 Chrome。

```powershell
cd "E:\Mobile Work Project\island_digital_twin"
npm install
npm run dev
```

打开 <http://127.0.0.1:5173/>。`npm install` 时可能出现一条 `jsep` 的 Node engine 提示：Cesium 的依赖声明要求 Node ≥20.16，而本机为 20.10；本机实际 `npm run build`、`npm run dev` 与完整浏览器验收均通过。换 Node 20.16+ 或 22 即可消除提示。

生产构建与预览：

```powershell
npm run build
npm run preview -- --port 4173
```

已实测 `http://127.0.0.1:4173/` 可正常加载模型。`dist/assets` 约 5.3MB JS（gzip 约 1.48MB），包含 Cesium + Three + ECharts，属于重三维资源工程的预期体量。

## 二、真实数据挂载

数据根目录默认是：

```text
E:\Mobile Work Project\colmap_data\colmap_land
```

`vite.config.js` 里有一个本地 `/tiles` 中间件（dev 与 preview 都生效），直接把请求映射到该目录并设置 CORS，不需要把 400MB+ 资产复制到 `public`。默认入口：

| 内容 | URL / 本地文件 |
|---|---|
| 带纹理实景模型 | `/tiles/transform_new/3dtiles/tileset.json` → [tileset.json](<E:/Mobile Work Project/colmap_data/colmap_land/transform_new/3dtiles/tileset.json>) |
| 激光点云（实际加载） | `/tiles/3dtiles_las_nan/tileset.json` → [tileset.json](<E:/Mobile Work Project/colmap_data/colmap_land/3dtiles_las_nan/tileset.json>) |
| 原始 LAS 点云（备用） | `3dtiles_las/tileset.json`，961 个 pnts，与 nan 版点数相同 |

换机器/换目录时，新建 `.env.local`：

```dotenv
ISLAND_TILES_ROOT=D:\your-space\colmap_land
```

为什么点云选了 `3dtiles_las_nan`：`3dtiles_las` 的每片 pnts 带有约 4.67MB 的 batch table 属性；当前 Cesium/D3D11 会为这些属性批量生成顶点 attribute，超过 `MAX_VERTEX_ATTRIBS` 后着色器链接失败（`Too many attributes (a_y)`）。`nan` 版与标准版均有 **961 个 pnts、5,290,909 点**，但没有 batch table，能稳定加载且体积更小（76.1MB vs 293.3MB）。这是提示词明确允许的二选一方案。

如果使用独立的 Nginx/CDN 托管 `dist`，仍需把 `/tiles/` 反向代理到真实资产目录并开启 CORS；只用 `npm run preview` 时内置中间件已处理。

## 三、天地图底图与合规

### 3.1 当前本地配置（2026-12-26 更新）

- 用户提供的天地图 key 已写入 `E:\Mobile Work Project\island_digital_twin\.env.local` 的 `VITE_TIANDITU_KEY`。Vite 在 dev/build 时把它直接注入前端 bundle，效果等同于写进前端代码；
- `.env.local` 已被 [`.gitignore`](./.gitignore) 忽略，key 未写入源码、README、验收文档或 `.env.example`，不会随 Git 提交；
- 当前启动后默认开启 `img_w` 影像 + `cia_w` 注记两层（`Cesium.UrlTemplateImageryProvider`），中央工具栏「天地图」按钮为按下状态；
- 为适配天地图浏览器 key 的并发限制，设置 `RequestScheduler.maximumRequestsPerServer = 3`、`maximumLevel = 17`。实测 200 个天地图瓦片响应全部 HTTP 200（`img_w` 101 + `cia_w` 99），无 429、无控制台错误、无失败请求；
- 启用后的 1920×1080 实际截图：[11-tianditu-enabled-1920.png](./docs/screenshots/11-tianditu-enabled-1920.png)，专项证据：[tianditu-validation.json](./docs/tianditu-validation.json)。

`README` 与 `.env.example` 仍仅保留占位符，不包含真实 key。一个重要说明：用户已明确要求把 key 直接写入本地前端代码，因此旧的“只留占位符”约束由本次用户指令覆盖；真实 key 只存在本机 `.env.local`，不要把 `.env.local` 提交或发给他人。

如果换到没有 `.env.local` 的新环境，仍保留安全降级：不发出天地图请求，Cesium 使用本地生成的暗色经纬网作基底，底部显示「底图 天地图 待配置」，点击天地图按钮给出配置提示；不请求任何 Bing / Google / Mapbox / OSM / ArcGIS 境外底图。

### 3.2 新环境如何配置自己的 key

1. 到 **天地图开放平台**（<https://lbs.tianditu.gov.cn/>）自行申请浏览器端 key；
2. 在工程目录复制 `.env.example` 为 `.env.local`，把 `VITE_TIANDITU_KEY` 改为自己的 key；
3. 重启 `npm run dev`；
4. 配置存在时启动即开启影像/注记；点击中央上方「天地图」按钮可随时开关两层。

安全提醒：任何前端直连 key 都能在浏览器网络面板看到。本机演示请为 key 配置 **Referer 白名单**；对外商用必须改为**后端代理 + 鉴权/限流**，不能把正式 key 放入公开仓库或文档。

## 四、功能与交互

### 4.1 三维主视图

| 功能 | 实现 |
|---|---|
| 真实地球落位 | CesiumJS 1.120、WGS84 椭球、`Cesium3DTileset.fromUrl()`；直接使用 root `transform` 的 ECEF 矩阵，无手工二次平移/旋转 |
| 真实模型统计 | 解析 45 个 `b3dm` 内嵌 GLB accessor：LOD-2 3,499,159 / LOD-1 6,976,447 / LOD-0 10,450,335 三角面；LOD-2 15 片 |
| 首屏优先 LOD-2 | `maximumScreenSpaceError=24` + 全景 rangeFactor 3.15；实测首屏只请求 15 个 `LOD-2` b3dm，无 LOD-1/0 抢首屏 |
| 点云 | 961 个 `pnts` / 5,290,909 点；开关按需加载，关闭后可再次打开，保留原始 RGB；纯点云即关掉「实景模型」 |
| 视角预设 | 全景 / 俯视 / 低空 / 海岸线，底部按钮每次点击均强制飞到预设（即使已选中） |
| 自动巡航 | 绕 `tileset.boundingSphere` 中心匀速环行；滚轮或拖拽会立即退出巡航并回到自由控制 |
| 昼夜与光照 | MapControls 日间/夜间切换 + 底部 00–23 时「场景光照」滑杆；夜间为冷蓝方向光、暗背景、星空与柔和压暗 |
| 图层开关 | 实景模型 / 激光点云 / 天地图 / 三维标绘；标绘关闭后标签与 Three 光柱同步隐藏 |
| 卷帘对比 | 左半屏第二 Cesium Viewer 渲染点云，右半屏主 Viewer 渲染实景；分割线可拖（实测 50% → 57.81%），双场景相机/视锥每帧同步 |
| 点选与告警联动 | 7 个 Three 标绘点均有 HTML 投影标签；点击弹信息卡；右栏告警点击后飞到对应点位并高亮 |
| 面板折叠 | 左右栏均可收起为 25px 的窄把手，中央三维视图自动扩展；再次点击恢复 |
| 加载/异常 | 首屏有声呐 Loading + ECEF→ENU 进度；3DTiles 缺失或 WebGL 异常时给出错误面板与重试按钮，不会留白 |

### 4.2 大屏数据面板

- **左侧 · 海岛本底**：重建包络 0.170 km²、点云 529.1 万点、LOD-0 三角面 1,045.0 万、LOD 0–2 共 3 级；经纬度范围取 `3dtiles_las` root region 弧度换算；下方还有 3D Tiles 1.0、WGS84/ECEF、无 Draco 标签。
- **左侧 · 地貌高程**：ECharts 渐变柱状分布（示例数据，待接后端）。
- **左侧 · 环境监测**：风速风向/潮位/温湿度三项读数 + 可切换「风场雷达 / 潮汐曲线 / 温湿度双轴曲线」；全部示例数据。
- **右侧 · 监测网络**：三类示例点位环形图 + 列表（监测点 3、观景地标 2、基础设施 2）。
- **右侧 · 访问与承载**：近 7 日 / 24 小时双序列折线可切换，示例数据。
- **右侧 · 实时告警**：3 条示例告警，颜色分级、可点击联动三维标绘。
- **底部**：模型/点云/标绘/告警图例、3DTiles/WGS84 数据源说明、镜头 tab、场景光照滑杆。
- **顶部**：项目代号「澜屿」（仅为项目代号，不是实测岛屿法定名称）、大屏标题、实时时钟、区域基准点 `22.4670°N / 114.5325°E`、实景链路状态、实时视点高度。

所有图表的业务数据都在 [`src/data/dashboard.js`](./src/data/dashboard.js)，以 `/** 示例数据，待接后端 */` 标明。真实几何统计 `TILE_METRICS` 也在一处管理。

## 五、Cesium + Three.js 融合（选择方案 B）

选择 **方案 B：双 canvas 叠加 + 矩阵同步**，因为可以做独立透明叠加层、粒子/光环动画不被 Cesium 材质管线束缚，同时 ENU 定位与相机严格同步。实现位于 [`src/core/IslandScene.js`](./src/core/IslandScene.js)。

1. **统一 ENU 锚点**：`ENV_ANCHOR = Cesium.Cartesian3.fromDegrees(114.532471, 22.467041, 0)`，用 `Cesium.Transforms.eastNorthUpToFixedFrame()` 得到 `enuToEcef`。Three 场景所有坐标均为米制 ENU（x 东、y 北、z 上）。
2. **位置对齐**：`tileset.boundingSphere.center` 实测 ENU 为 `(335.988, 12.334, -1.441)m`；模型 root transform 末列为 `[-2448839.52, 5364625.84, 2422302.03, 1]`，没有手工偏移。区域中心（提示词锚点）与模型包围中心的约 336m 偏移是数据本身属性。
3. **Three 标绘位置**：7 个候选点位先用 ENU 偏移，再用 `viewer.scene.sampleHeight()` 对 **真实 3D Tiles 表面高程**采样，高程约 2.39–49.29m；因此光柱脚环落在山体/岸坡而不是海面。实测点到地表后就地抱合（ENU 的 x/y 不变，z 用采样值 +1.5m）。
4. **相机同步**：每帧（同一 `requestAnimationFrame`）：
   - `threeCamera.matrixWorldInverse = Cesium.camera.viewMatrix × enuToEcef`
   - `threeCamera.matrixWorld = inverse(matrixWorldInverse)`
   - `threeCamera.projectionMatrix = Cesium.camera.frustum.projectionMatrix`
   - 复制相机位置/方向/up 给卷帘对比 Viewer，并同步 `fov/near/far`。
5. **Three 实际渲染内容**：模型轮廓下的地台双环 + 96 根罗盘刻度、向外扩散的扫描环、180 个按 ENU 分布的悬浮粒子、每个点位的脉冲圆环/垂直光柱/八面体光点（选中时变琥珀色）；全部是真实 WebGL 几何，不是 CSS 或占位空壳。
6. **标签投影**：7 个 HTML 点位标签的屏幕坐标同样由 Three 相机 `Vector3.project()` 计算；点击 DOM 标签触发业务联动。

投影正确性由 `IslandScene.getAlignmentReport()` 自动验证：同一 ENU 点分别经 Cesium 与 Three 投影，1920×1080 最大像素误差 **2.96e-5 px**，2560×1440 最大误差 **3.94e-5 px**，可视为浮点舍入误差；远低于 1px。

## 六、视觉系统

方向不是通用圆角卡片，而是 **「潮汐观测站的测绘仪器」**：

- **色板**：深海墨蓝 `#03151d` / 海沟蓝绿 `#062430`、潮青 `#66e8ea`、海藻青 `#a2efd0`，唯一热信号用琥珀 `#ffc27b`；在不抢模型的前提下用细描边、切角、刻度、同色低透明网格建立层次。
- **字体**：标题 `Noto Serif SC`（偏航海图志/印刷感），中文正文 `Noto Sans SC`，数字与英文仪表码 `Bahnschrift`（窄体、等宽感、tabular 数字）。
- **布局**：顶部居中主标题与测站读数；左右 3+3 个玻璃仪表框；中央 3D 主视图占满全屏并在面板间透出；底部一条测控条。左右栏之间留出 55% 以上画幅给模型主体。
- **微动效**：一次性加载声呐、缓慢扫描环、标绘光环呼吸、状态点脉动；无意义的逐卡飞入动画全部省略，并支持 `prefers-reduced-motion`。
- **可读性**：`aria-label` 覆盖按钮与图表；按键 `:focus-visible` 有青色焦点环；次要文字对底保持对比度；桌面端支持到 1440×900，主验收尺寸为 1920×1080 与 2560×1440。

### 关键截图

| 截图 | 内容 |
|---|---|
| [01-overview-1920.png](./docs/screenshots/01-overview-1920.png) | 占位符降级模式基准：1920×1080 全景（无 key 时） |
| [02-poi-info-1920.png](./docs/screenshots/02-poi-info-1920.png) | 点击三维标绘弹出遥测信息卡 |
| [04-point-cloud-1920.png](./docs/screenshots/04-point-cloud-1920.png) | 实景模型 + 激光点云同时显示 |
| [04b-point-cloud-only-1920.png](./docs/screenshots/04b-point-cloud-only-1920.png) | 关闭实景模型后的纯点云视图 |
| [05-compare-1920.png](./docs/screenshots/05-compare-1920.png) | 左点云 / 右实景卷帘对比（分隔线居中） |
| [07-night-1920.png](./docs/screenshots/07-night-1920.png) | 夜间 22:00 光照模式 |
| [08-panels-collapsed-1920.png](./docs/screenshots/08-panels-collapsed-1920.png) | 左右面板折叠后的全宽三维视图 |
| [09-overview-2560.png](./docs/screenshots/09-overview-2560.png) | 2560×1440 2K 总览 |
| [10-overview-1440.png](./docs/screenshots/10-overview-1440.png) | 1440×900 兼容性冒烟截图 |
| [11-tianditu-enabled-1920.png](./docs/screenshots/11-tianditu-enabled-1920.png) | 配置 key 后的 1920×1080 全景：天地图影像 + 注记已启用 |
| [qa-results.json](./docs/qa-results.json) | Playwright 降级模式自动验收完整结果（42 项） |
| [tianditu-validation.json](./docs/tianditu-validation.json) | 启用天地图后的并发/响应/控制台专项验证 |

## 七、已实测验收

验收环境：Windows、Chrome Headless 159、AMD Radeon 780M（WebGL2/ANGLE D3D11）、Node 20.10。基线结果见 [`docs/qa-results.json`](./docs/qa-results.json)（占位符降级模式），**42 项通过、0 失败**：

- 实景 3DTiles 成功加载，初始仅请求 **15 个 LOD-2 b3dm**；本地瓦片服务本轮收到 2,322 次瓦片响应，全部 HTTP 200。
- 7 个标绘全部真实地形高程，Three/Cesium 投影误差 <0.01px；首屏无 loading 遮挡且 4 张 ECharts 均正常出图。
- 点选弹窗、环境/访问图切换、无 key 降级提示、4 个视角预设、自动巡航与手动打断、点云打开/关闭/纯点云、卷帘开关与拖动、告警飞行、告警后点击已选中「全景」仍复位、夜间/日间切换、面板折叠/展开全部通过。
- 1920×1080、2560×1440、1440×900 无溢出；2560 下投影误差同样 <0.01px。
- 占位符模式控制台 **0 error / 0 warning / 0 pageerror**；网络请求仅 `127.0.0.1`；本轮无失败或中止请求。
- 生产构建成功，`npm run preview` 下页面加载与模型显示正常。

**启用天地图 key 后的专项复测（2026-12-26）**：`img_w` + `cia_w` 两层开启（`imagery=true`、grid 隐藏）；天地图 200 个响应全部 200（`img_w` 101 / `cia_w` 99），0 个 429，0 console error/warning，0 failed request，实际影像与注记完整可见，截图 11；详见 [`docs/tianditu-validation.json`](./docs/tianditu-validation.json)。

完整规格与截图对照见 [`docs/acceptance.md`](./docs/acceptance.md)。

## 八、目录结构

```text
island_digital_twin/
├─ index.html
├─ package.json / package-lock.json
├─ vite.config.js                 # /tiles 中间件 + Cesium 静态资源复制
├─ .env.example
├─ .env.local                     # 本地私有：用户指定的天地图 key（Git 忽略）
├─ public/favicon.svg
├─ src/
│  ├─ main.js / App.vue
│  ├─ core/IslandScene.js         # Cesium + Three + 3DTiles + 相机/卷帘
│  ├─ data/dashboard.js            # 真实几何统计 + 示例业务数据
│  ├─ components/                  # Header / Rails / Controls / Dock / InfoCard / IslandViewer
│  └─ styles/main.css              # 设计 token、玻璃面板、响应式、动效
├─ docs/
│  ├─ acceptance.md
│  ├─ qa-results.json
│  └─ screenshots/                 # 1920/2560/1440、点云、卷帘、夜间、折叠等
└─ dist/                           # npm run build 产物（本地）
```

## 九、后续接真实后端

1. 把 `src/data/dashboard.js` 的 `ENV_*` / `VISITS` / `ALERTS` / `ELEVATION_BINS` / `POIS` 改为 API 请求（可保留默认 fallback）。
2. `POIS` 的 `offset` 是 ENU 示例坐标；真实设施可用经纬度替换 `sampleEnuPoint` 输入，再由 `IslandScene` 转 ENU。
3. 接入实时数据可用 WebSocket/SSE 更新 Vue reactive 数据；告警点击沿用 `selectAlert()` 的 `focusPoi()` 约定。
4. 若后端需要三方的点云/模型流，直接保留 `/tiles` 静态服务或改到 Nginx。

## 十、已知边界与注意事项

- 未安装/未改动原始 `colmap_land` 数据；前端只读挂载，服务运行在本地 127.0.0.1。
- `3dtiles_las` 原版因 batch table 顶点属性超限未使用（保留为备用）；选择 `3dtiles_las_nan` 未更改任何数据语义，点数实测相同。 
- 3D Tiles 原始模型只有 root transform 指定真实位置，不新增二次地理偏移；DEM 是模型自身实景几何，不做 ION 地形。
- 本地 `.env.local` 当前已按用户要求写入天地图 key 并默认显示影像/注记；已在 Chrome 实际验证 200 个天地图响应全 200、0 控制台错误。key 不进入源码/文档/Git。`.env.example` 仍为占位符，新环境无 key 时自动走暗色经纬网降级。
- 业务指标、告警、访问量、高程分布均为示例数据，不是实测业务/统计；真实几何统计来自本地数据解析，已在 UI 与源码注释区分。
- 项目代号“澜屿”不是岛屿法定名称；未使用或标注任何军事、涉密或未公开敏感坐标。
- 工程只借鉴 TvT.js 的 Vue3+Three 项目组织与视觉范式，未复制其 296MB 插件/资产；其许可证为 Apache-2.0 并附 README 声明，若后续再复制其代码请遵循其署名与许可要求。
