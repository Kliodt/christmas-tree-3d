import { createServer } from 'node:http'
import { open, readFile } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { extname } from 'node:path'

const host = process.env.HOST ?? '0.0.0.0'
const api = (process.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:36096').replace(/\/+$/, '')
const modelPath = /^resources\/models\/pine_tree\.[a-f0-9]{16}\.glb$/

async function sendModel(req, res, file) {
  const encodings = req.headers['accept-encoding'] ?? ''
  const brotli = encodings.split(',').some(entry => {
    const [name, quality = '1'] = entry.trim().toLowerCase().split(/\s*;\s*q=/)
    return name === 'br' && Number(quality) > 0
  })
  const model = await open(brotli ? file + '.br' : file)
  try {
    const { size } = await model.stat()
    if (brotli) res.setHeader('Content-Encoding', 'br')
    res.writeHead(200, {
      'Content-Type': 'model/gltf-binary',
      'Content-Length': size,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Vary': 'Accept-Encoding'
    })
    if (req.method === 'HEAD') return res.end()
    await pipeline(model.createReadStream(), res)
  } finally {
    await model.close()
  }
}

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
    if (modelPath.test(file)) return await sendModel(req, res, file)
    if (file === 'index.html') res.setHeader('Cache-Control', 'no-cache')
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
    res.end(data)
  } catch {
    if (res.headersSent) return res.destroy()
    res.writeHead(404).end()
  }
}).listen(5192, host, () => console.log(`http://${host}:5192`))

