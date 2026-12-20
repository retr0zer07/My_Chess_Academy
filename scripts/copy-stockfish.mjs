import { copyFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const source = resolve(root, 'node_modules/stockfish/bin')
const destination = resolve(root, 'public/stockfish')
const basename = 'stockfish-19-lite-single'

await mkdir(destination, { recursive: true })
await Promise.all(
  ['js', 'wasm'].map((extension) =>
    copyFile(
      resolve(source, `${basename}.${extension}`),
      resolve(destination, `${basename}.${extension}`),
    ),
  ),
)
