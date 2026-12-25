import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteStaticCopy } from 'vite-plugin-static-copy'

const projectRoot = path.dirname(fileURLToPath(import.meta.url))
const defaultTileRoot = 'E:/Mobile Work Project/colmap_data/colmap_land'
const MIME = {
  '.json': 'application/json; charset=utf-8',
  '.b3dm': 'application/octet-stream',
  '.pnts': 'application/octet-stream',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.ktx2': 'image/ktx2',
  '.wasm': 'application/wasm'
}

function createTileMiddleware(tileRoot) {
  return (req, res) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method || 'GET')) {
      res.statusCode = 405
      res.end('Method Not Allowed')
      return
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': '*'
      })
      res.end()
      return
    }

    try {
      const rawUrl = decodeURIComponent((req.url || '/').split('?')[0])
      const relative = rawUrl.replace(/^\/+/, '').replace(/^tiles(?:\/|$)/, '')
      const filePath = path.resolve(tileRoot, relative)
      const rootWithSep = tileRoot.endsWith(path.sep) ? tileRoot : tileRoot + path.sep
      if (!filePath.toLowerCase().startsWith(rootWithSep.toLowerCase())) {
        res.statusCode = 403
        res.end('Forbidden')
        return
      }
      const stat = fs.statSync(filePath)
      if (!stat.isFile()) {
        res.statusCode = 404
        res.end('Tile not found')
        return
      }
      res.setHeader('Content-Type', MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream')
      res.setHeader('Content-Length', stat.size)
      res.setHeader('Access-Control-Allow-Origin', '*')
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
      res.setHeader('Cache-Control', path.extname(filePath) === '.json' ? 'no-cache' : 'public, max-age=3600')
      res.statusCode = 200
      if (req.method === 'HEAD') {
        res.end()
        return
      }
      fs.createReadStream(filePath).pipe(res)
    } catch (error) {
      res.statusCode = error?.code === 'ENOENT' ? 404 : 400
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end(res.statusCode === 404
        ? `Tile file not found under ${tileRoot}`
        : `Invalid tile request: ${error?.message || error}`)
    }
  }
}

function islandTileServer(tileRoot) {
  const middleware = createTileMiddleware(tileRoot)
  return {
    name: 'island-local-colmap-tiles',
    configureServer(server) {
      server.middlewares.use('/tiles', middleware)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/tiles', middleware)
    }
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, '')
  const tileRoot = path.resolve(env.ISLAND_TILES_ROOT || defaultTileRoot)

  return {
    plugins: [
      vue(),
      islandTileServer(tileRoot),
      viteStaticCopy({
        targets: [
          { src: 'node_modules/cesium/Build/Cesium/Workers', dest: 'cesium' },
          { src: 'node_modules/cesium/Build/Cesium/ThirdParty', dest: 'cesium' },
          { src: 'node_modules/cesium/Build/Cesium/Assets', dest: 'cesium' },
          { src: 'node_modules/cesium/Build/Cesium/Widgets', dest: 'cesium' }
        ]
      })
    ],
    define: {
      CESIUM_BASE_URL: JSON.stringify('/cesium/')
    },
    server: {
      fs: {
        strict: false
      }
    },
    build: {
      chunkSizeWarningLimit: 3000
    }
  }
})
