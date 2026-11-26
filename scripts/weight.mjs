import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join, extname } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = new URL('../dist/', import.meta.url).pathname
const files = []
const walk = d => {
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    if (statSync(p).isDirectory()) walk(p)
    else files.push(p)
  }
}
walk(dist)

const counted = files.filter(p => {
  const name = p.split('/').pop()
  const ext = extname(p)
  if (['.html', '.js', '.css'].includes(ext)) return true
  return ext === '.woff2' && /-latin-\d+-normal/.test(name)
})

let bytes = 0
for (const p of counted) {
  const buf = readFileSync(p)
  bytes += ['.woff', '.woff2'].includes(extname(p)) ? buf.length : gzipSync(buf, { level: 9 }).length
}
const kb = Math.round(bytes / 1024)
const html = join(dist, 'index.html')
writeFileSync(html, readFileSync(html, 'utf8').replace('__WEIGHT__', String(kb)))
console.log(`page weight: ${kb} kb over ${counted.length} files`)
for (const p of counted) console.log('  ' + p.replace(dist, ''))
