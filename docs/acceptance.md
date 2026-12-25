# 验收对照 · 海岛实景三维数字孪生智能大屏

验收日期：2026-12-25（基线）/ 2026-12-26（启用天地图后复测）  
主机：Windows / Chrome Headless 159 / AMD Radeon 780M / WebGL2 ANGLE D3D11  
降级模式基线验收：[qa-results.json](./qa-results.json) — **42 passed / 0 failed**（约 63 秒）  
启用天地图专项验证：[tianditu-validation.json](./tianditu-validation.json) — **200/200 响应 HTTP 200，0 console 错误**  
运行入口：`npm run dev` → <http://127.0.0.1:5173/>；已另测 `npm run build` + `npm run preview`（4173）可加载。

## 原始提示词验收项

| # | 验收标准 | 结论 | 证据 |
|---|---|---|---|
| 1 | 3DTiles 实景模型成功加载到 Cesium 真实球并落在 114.532°E, 22.467°N 附近，无偏移、无翻转 | 通过 | `tileset.boundingSphere.center` 的 ENU = `[335.988, 12.334, -1.441] m`；root transform 末列 = `[-2448839.52, 5364625.84, 2422302.03, 1]`；实测初始 15 个 LOD-2 b3dm，全部材料纹理可见，见截图 01 / 09 |
| 2 | Three.js 实际参与三维渲染并与 Cesium 相机/坐标同步，标绘不漂移 | 通过 | Three 渲染地台双环、96 刻度、扫描环、180 粒子、7 组脉冲/光柱/八面体；`getAlignmentReport()` 同一 ENU 点双投影最大误差 1920 下 `2.96e-5 px`、2560 下 `3.94e-5 px`；7 点均由实际瓦片高程采样（2.39–49.29m） |
| 3 | 影像底图为合规天地图源且无境外底图（用户后续指定直接启用 key） | 通过（启用天地图复测） | 用户 2026-12-26 明确要求直接写入 key，已写入被 `.gitignore` 忽略的 `.env.local` 并由 Vite 注入前端；`img_w` + `cia_w` 两层启用；实测 200 个天地图瓦片响应全部 200、0 个 429、0 控制台错误，影像/注记完整可见（截图 11）；仍不请求 Bing/Google/Mapbox/OSM/ArcGIS；`.env.example`/源码不含真实 key |
| 4 | 三维模型 + ECharts 图表齐备，图层开关/视角切换/点选弹窗等交互可用 | 通过 | 42 个 Playwright 断言覆盖：模型/点云/标绘开关、4 个视角、巡航、昼夜、点选、告警联动、卷帘拖动、环境与访问图切换、折叠等；截图 01–11 |
| 5 | 深色科技风大屏视觉完整，工程可一键启动并有 README 与截图 | 通过 | 1920×1080 / 2560×1440 主截图、1440×900 兼容截图；`npm install && npm run dev` 实测；本 README 与验收文档；三栏仪表布局无对比度/溢出问题 |

## 关键实测证据

### 数据与加载

- 模型：45 个 b3dm；三角面（按内嵌 glTF 索引 accessor）LOD-2 = 3,499,159、LOD-1 = 6,976,447、LOD-0 = 10,450,335；LOD 级共 3 级；无 Draco。
- 点云：`3dtiles_las_nan`，961 个 pnts、5,290,909 点（与 `3dtiles_las` 数量相同）。原始 `3dtiles_las` 带约 4.67MB/片 batch table，在 D3D11 下超出最大顶点属性数，已弃用；nan 版 4 秒级加载且 0 warning。
- 首屏优先 LOD-2：抓包统计首屏阶段 b3dm 请求 15 个，`by_lod = {"LOD-2": 15}`；无 LOD-1/0。
- 重建包络：把 root `boundingVolume.box` 8 个角点经 root transform 转到 ENU 后取水平凸包，面积 0.170043 km²。区域 region 跨度约 2.45×2.26km、约 5.53km²（经纬度换算）。
- 模型中心与提示词区域中心不是同一点：ENU 偏移约 `(336, 12)`m，因此 Three 点与模型均以 ENU/ECEF 实算，不把两中心混为一谈。

### 降级模式基线自动验收摘要（docs/qa-results.json，无 key 占位符）

- 42 项全部通过、0 失败，耗时 97.7s。
- 初始图表：4 张 ECharts 画布；6 个面板。
- 点选信息卡可打开/关闭；环境标签可切；访问量可切 7 日/24h。
- 4 预设在相机 heading/pitch 判据上全部生效；俯视 pitch = -1.5446 rad；低空/海岸线为低俯角。
- 自动巡航：heading 1.4s 内变化 0.085 rad；滚轮手动打断后 `cruiseActive=false`。
- 卷帘：第二 Viewer + 961 采样点云瓦片；初始 50%，鼠标拖动后 57.81%。
- 告警后聚焦，随后点击已选中的「全景」可复位（位置差 0.00m，聚焦帧到全景 445m 距离）。
- 夜间滑杆 22:00：`is-night` 生效，dark overlay 显示；切回 14:00 恢复。
- 折叠/展开：left/right `.is-collapsed` 切换通过。
- 2560×1440：scrollWidth/Height == viewport，viewer shell == 2560×1440，Double projection delta `3.94e-5 px`；1440×900 无溢出。
- 网络：hosts 只包含 `127.0.0.1`；所有已收到 tile 响应均 HTTP 200（2,322 次）；意外失败 0；本轮没有中止或失败请求。
- 控制台：0 error / 0 warning / 0 pageerror。

### 启用天地图后的专项复测（docs/tianditu-validation.json）

- 本地 `.env.local` 已写入用户提供的 key，`show.imagery=true`，`imageryLayers=2` 且两层 `show=true`，本地经纬网 fallback 已隐藏；
- 9 秒首轮 311 响应出现 37 个 429（高倍瓦片并发过高）；将 `RequestScheduler.maximumRequestsPerServer` 调至 3、`maximumLevel` 调至 17 后复测 15 秒：**200 个天地图响应全部 HTTP 200（`img_w` 101、`cia_w` 99）**，**0 个 429、0 failed、0 console error/warning**；
- 影像响应 `content-type=image/jpg`、注记响应 `image/png`，截图 [11-tianditu-enabled-1920.png](./screenshots/11-tianditu-enabled-1920.png) 可见大鹏湾一带真实卫星影像、海岛 3D Tiles 与注记；服务保持运行于 <http://127.0.0.1:5173/>；
- 此轮未重复跑 42 项完整基线（仅改天地图并发/层级与配置），基线交互 42 项仍为通过记录。

### 截图索引

| 文件 | 说明 |
|---|---|
| [01-overview-1920.png](./screenshots/01-overview-1920.png) | 1920 首屏全景：模型、Three 双环/粒子、7 标绘、左右面板、底部条 |
| [02-poi-info-1920.png](./screenshots/02-poi-info-1920.png) | 点击潮汐观测站弹出信息卡，告警同步高亮 |
| [03-cruise-1920.png](./screenshots/03-cruise-1920.png) | 自动巡航中（相机 heading 正在变化） |
| [04-point-cloud-1920.png](./screenshots/04-point-cloud-1920.png) | 实景+点云同显 |
| [04b-point-cloud-only-1920.png](./screenshots/04b-point-cloud-only-1920.png) | 关闭实景后的纯点云 |
| [05-compare-1920.png](./screenshots/05-compare-1920.png) | 卷帘：左点云/右实景 |
| [06-alert-focus-1920.png](./screenshots/06-alert-focus-1920.png) | 点告警后飞入潮汐站（带信息卡） |
| [07-night-1920.png](./screenshots/07-night-1920.png) | 夜间 22:00 光照（暗蓝 + 星点） |
| [08-panels-collapsed-1920.png](./screenshots/08-panels-collapsed-1920.png) | 左右栏收起、全宽三维视图 |
| [09-overview-2560.png](./screenshots/09-overview-2560.png) | 2560×1440 2K 全景 |
| [10-overview-1440.png](./screenshots/10-overview-1440.png) | 1440×900 兼容性冒烟 |
| [11-tianditu-enabled-1920.png](./screenshots/11-tianditu-enabled-1920.png) | 启用天地图后的 1920×1080 全景：真实影像 + 注记 + 3DTiles + 标绘 |

## 环境与降级说明

- **天地图 key**：初始 12-25 按提示词红线仅留占位符并完成降级验收；12-26 用户明确要求直接写入 key，已写入本机 `.env.local`（Git 忽略）并由 Vite 注入前端，开启 `img_w` + `cia_w`。复测 200 个天地图响应全 200、无 429、无控制台错误；真实 key 不在源码/文档/Git 中。
- **示例数据**：所有环境、访问、警报、点位业务属性都是演示值，界面与数据源码已注明「示例数据，待接后端」；真实几何指标独立来自本地 b3dm/pnts 实测。 
- **生产预览**：`npm run build` 已成功；`npm run preview` 已在 4173 加载并等待 `window.__islandScene.ready`；若独立 Nginx 发布需按 README 配置 `/tiles` 反代。
- **依赖**：Node 20.10 install 会提示上游 `jsep@1.6.0` 的 `>=20.16` engine；实测构建/运行不受影响，建议实际部署用 Node 20.16+ 或 22。Cesium 用 1.120.0 并 pin `@zip.js/zip.js@2.7.62`，避免旧深导入因包版本漂移而构建失败。
