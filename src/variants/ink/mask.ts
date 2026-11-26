export interface Mask {
  canvas: HTMLCanvasElement
  rect: [number, number, number, number]
}

export function textMask(el: HTMLElement, pad = 0.35, blur = 2): Mask | null {
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2) return null
  const vw = innerWidth
  const vh = innerHeight
  const px = r.width * pad
  const py = r.height * pad
  const x = r.left - px
  const y = r.top - py
  const w = r.width + px * 2
  const hgt = r.height + py * 2
  const k = Math.min(1, 900 / Math.max(w, hgt))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(4, Math.round(w * k))
  canvas.height = Math.max(4, Math.round(hgt * k))
  const ctx = canvas.getContext('2d')!
  const cs = getComputedStyle(el)
  const size = parseFloat(cs.fontSize) * k
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.filter = `blur(${blur * k}px)`
  ctx.fillText(el.textContent ?? '', canvas.width / 2, canvas.height / 2 + size * 0.04)
  ctx.filter = 'none'
  ctx.globalAlpha = 0.85
  ctx.fillText(el.textContent ?? '', canvas.width / 2, canvas.height / 2 + size * 0.04)
  return { canvas, rect: [x / vw, 1 - (y + hgt) / vh, w / vw, hgt / vh] }
}

export function centerUv(el: Element): [number, number] {
  const r = el.getBoundingClientRect()
  return [(r.left + r.width / 2) / innerWidth, 1 - (r.top + r.height / 2) / innerHeight]
}

export function glyphMask(el: SVGSVGElement, d: string, pad = 0.2, blur = 3): Mask | null {
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2) return null
  const px = r.width * pad
  const py = r.height * pad
  const x = r.left - px
  const y = r.top - py
  const w = r.width + px * 2
  const hgt = r.height + py * 2
  const res = 512
  const canvas = document.createElement('canvas')
  canvas.width = res
  canvas.height = Math.round(res * hgt / w)
  const ctx = canvas.getContext('2d')!
  const k = canvas.width / w
  ctx.translate(px * k, py * k)
  ctx.scale(r.width * k / 1000, r.height * k / 1000)
  ctx.fillStyle = '#fff'
  ctx.filter = `blur(${blur}px)`
  const path = new Path2D(d)
  ctx.fill(path)
  ctx.filter = 'none'
  ctx.globalAlpha = 0.8
  ctx.fill(path)
  return { canvas, rect: [x / innerWidth, 1 - (y + hgt) / innerHeight, w / innerWidth, hgt / innerHeight] }
}

export class Shield {
  readonly canvas = document.createElement('canvas')
  private sharp = document.createElement('canvas')
  pageH = 1

  build(root: HTMLElement): HTMLCanvasElement {
    const vw = innerWidth
    const pageH = Math.max(document.documentElement.scrollHeight, innerHeight)
    const s = Math.min(0.25, 4000 / pageH)
    const c = this.sharp
    c.width = Math.max(8, Math.ceil(vw * s))
    c.height = Math.max(8, Math.ceil(pageH * s))
    const ctx = c.getContext('2d')!
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.fillStyle = '#fff'
    const sy = scrollY
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.textContent || !n.textContent.trim()) return NodeFilter.FILTER_REJECT
        const el = n.parentElement
        if (!el || el.closest('svg, [data-noshield]')) return NodeFilter.FILTER_REJECT
        return NodeFilter.FILTER_ACCEPT
      }
    })
    const range = document.createRange()
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!
      const fixed = !!el.closest('.top')
      const cs = getComputedStyle(el)
      const fs = parseFloat(cs.fontSize) || 16
      if (fs >= 30) {
        this.glyphs(ctx, n as Text, cs, fs, s, fixed ? 0 : sy, range)
        continue
      }
      const pad = Math.min(Math.max(fs * 0.45, 12), 48)
      range.selectNodeContents(n)
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1) continue
        const top = r.top + (fixed ? 0 : sy)
        ctx.fillRect((r.left - pad) * s, (top - pad * 0.5) * s, (r.width + pad * 2) * s, (r.height + pad) * s)
      }
    }
    ctx.letterSpacing = '0px'
    const out = this.canvas
    out.width = c.width
    out.height = c.height
    const octx = out.getContext('2d')!
    octx.clearRect(0, 0, out.width, out.height)
    octx.filter = `blur(${Math.max(3, 30 * s)}px)`
    octx.drawImage(c, 0, 0)
    octx.drawImage(c, 0, 0)
    octx.filter = `blur(${Math.max(5, 60 * s)}px)`
    octx.globalAlpha = 0.6
    octx.drawImage(c, 0, 0)
    this.pageH = pageH
    return out
  }

  private glyphs(ctx: CanvasRenderingContext2D, n: Text, cs: CSSStyleDeclaration, fs: number, s: number, sy: number, range: Range) {
    const text = n.textContent ?? ''
    ctx.font = `${cs.fontWeight} ${fs * s}px ${cs.fontFamily}`
    const ls = parseFloat(cs.letterSpacing)
    ctx.letterSpacing = `${(Number.isFinite(ls) ? ls : 0) * s}px`
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = (fs * 0.22 + 14) * s
    const re = /\S+/g
    for (let m = re.exec(text); m; m = re.exec(text)) {
      range.setStart(n, m.index)
      range.setEnd(n, m.index + m[0].length)
      const r = range.getBoundingClientRect()
      if (r.width < 1) continue
      const mt = ctx.measureText(m[0])
      const asc = mt.fontBoundingBoxAscent
      const desc = mt.fontBoundingBoxDescent
      const x = r.left * s
      const y = (r.top + sy) * s + (r.height * s - (asc + desc)) / 2 + asc
      ctx.strokeText(m[0], x, y)
      ctx.fillText(m[0], x, y)
    }
  }
}
