import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const host = process.env.HOST ?? '0.0.0.0'
const api = (process.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:36096').replace(/\/+$/, '')

const types = { '.svg': 'image/svg+xml', '.png': 'image/png', '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.glb': 'model/gltf-binary' }
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (path === '/config.js') {
    res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' })
    return res.end('export const API = ' + JSON.stringify(api))
  }
  const file = path === '/' ? 'index.html' : path.slice(1)
  try {
    if (!/^(index\.html|(src|resources|node_modules\/three)\/[\w./-]+)$/.test(file) || file.includes('..')) throw Error()
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
    res.end(data)
  } catch {
    res.writeHead(404).end()
  }
}).listen(5192, host, () => console.log(`http://${host}:5192`))

