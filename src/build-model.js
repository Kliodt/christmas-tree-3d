import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { brotliCompressSync, constants } from 'node:zlib'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptEncoder } from 'meshoptimizer'

const SOURCE = 'resources/models/pine_tree.glb'
const BROTLI_QUALITY = 6

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const model = await io.read(SOURCE)

// Оба материала Pine Tree используют только первый набор UV.
for (const mesh of model.getRoot().listMeshes()) {
  for (const primitive of mesh.listPrimitives()) {
    primitive.getAttribute('TEXCOORD_1')?.dispose()
    primitive.getAttribute('TEXCOORD_2')?.dispose()
  }
}

// Сохраняем порядок пар треугольников для регулятора густоты хвои.
model.createExtension(EXTMeshoptCompression).setRequired(true)
const glb = await io.writeBinary(model)
const hash = createHash('sha256').update(glb).digest('hex').slice(0, 16)
const file = `resources/models/pine_tree.${hash}.glb`
const compressed = brotliCompressSync(glb, {
  params: { [constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY }
})

const html = await readFile('dist/index.html', 'utf8')
await mkdir('dist/resources/models', { recursive: true })
await writeFile('dist/' + file, glb)
await writeFile('dist/' + file + '.br', compressed)
await writeFile('dist/index.html', html.replace(SOURCE, file))
