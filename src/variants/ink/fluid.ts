import {
  createContext, double, fboComplete, freeDouble, freeTarget, gridSize, program, target,
  type Double, type GL, type Program, type Target
} from '../../core/gpu'
import * as S from './shaders'

export type Pigment = [number, number, number]

interface Stamp {
  tex: WebGLTexture
  rect: [number, number, number, number]
  color: Pigment
  frames: number
  left: number
  stir: number
}

interface Quality {
  sim: number
  dye: number
  scale: number
  iterations: number
  dprCap: number
  maxPixels: number
}

const tiers: Quality[] = [
  { sim: 144, dye: 720, scale: 1, iterations: 22, dprCap: 2, maxPixels: 2_600_000 },
  { sim: 112, dye: 512, scale: 0.8, iterations: 18, dprCap: 2, maxPixels: 2_000_000 },
  { sim: 80, dye: 360, scale: 0.75, iterations: 14, dprCap: 1.5, maxPixels: 900_000 },
  { sim: 64, dye: 256, scale: 1, iterations: 10, dprCap: 1, maxPixels: 300_000 },
  { sim: 48, dye: 200, scale: 0.75, iterations: 8, dprCap: 1, maxPixels: 180_000 }
]

export class InkFluid {
  readonly gl: GL
  private canvas: HTMLCanvasElement
  private p: Record<string, Program> = {}
  private vel!: Double
  private dye!: Double
  private prs!: Double
  private div!: Target
  private curl!: Target
  private paper!: Target
  private tier: number
  private stamps: Stamp[] = []
  private time = 0
  private scrollPx = 0
  private pendingShift = 0
  private frameTimes: number[] = []
  private w = 0
  private h = 0
  private shield: WebGLTexture | null = null
  private pageH = 1
  shieldOn = 0

  static create(canvas: HTMLCanvasElement, tier: number): InkFluid | null {
    const gl = createContext(canvas)
    if (!gl) return null
    try {
      return new InkFluid(gl, canvas, Math.min(tier, tiers.length - 1))
    } catch (e) {
      console.warn(e)
      return null
    }
  }

  private constructor(gl: GL, canvas: HTMLCanvasElement, tier: number) {
    this.gl = gl
    this.canvas = canvas
    this.tier = tier
    const list: Record<string, string> = {
      advect: S.advect, shift: S.shift, curl: S.curl, vorticity: S.vorticity, divergence: S.divergence,
      scale: S.scale, pressure: S.pressure, gradient: S.gradient, splat: S.splat, stamp: S.stamp,
      ambient: S.ambient, paper: S.paper, display: S.display
    }
    for (const k in list) this.p[k] = program(gl, list[k])
    gl.bindVertexArray(gl.createVertexArray())
    gl.disable(gl.BLEND)
    this.resize(true)
    if (!fboComplete(gl)) throw new Error('half float targets unsupported')
    for (const k in this.p) {
      if (k === 'paper' || k === 'display') continue
      this.use(k)
      this.blit(this.div)
    }
    this.use('scale')
    gl.uniform1i(this.p.scale.u.uSrc, this.bind(0, this.prs.read.tex))
    gl.uniform1f(this.p.scale.u.uValue, 0)
    this.blit(this.div)
  }

  get aspect() {
    return this.w / this.h
  }

  private q(): Quality {
    return tiers[this.tier]
  }

  resize(force = false) {
    const q = this.q()
    const dpr = Math.min(window.devicePixelRatio || 1, q.dprCap) * q.scale
    const cw = this.canvas.clientWidth || innerWidth
    const ch = this.canvas.clientHeight || innerHeight
    let w = Math.round(cw * dpr)
    let h = Math.round(ch * dpr)
    const cap = q.maxPixels
    if (w * h > cap) {
      const k = Math.sqrt(cap / (w * h))
      w = Math.round(w * k)
      h = Math.round(h * k)
    }
    const aspectChanged = Math.abs(w / h - this.w / this.h) > 0.15
    const sizeChanged = w !== this.w || h !== this.h
    if (!force && !sizeChanged) return
    this.canvas.width = w
    this.canvas.height = h
    const oldW = this.w
    this.w = w
    this.h = h
    if (force || aspectChanged || !this.vel) this.buildSim()
    if (force || sizeChanged || oldW === 0) this.buildPaper()
  }

  private buildSim() {
    const gl = this.gl
    const q = this.q()
    if (this.vel) {
      freeDouble(gl, this.vel)
      freeDouble(gl, this.dye)
      freeDouble(gl, this.prs)
      freeTarget(gl, this.div)
      freeTarget(gl, this.curl)
    }
    const [sw, sh] = gridSize(q.sim, this.w, this.h)
    const [dw, dh] = gridSize(q.dye, this.w, this.h)
    this.vel = double(gl, sw, sh)
    this.dye = double(gl, dw, dh)
    this.prs = double(gl, sw, sh, { filter: gl.NEAREST })
    this.div = target(gl, sw, sh, { filter: gl.NEAREST })
    this.curl = target(gl, sw, sh, { filter: gl.NEAREST })
  }

  private buildPaper() {
    const gl = this.gl
    if (this.paper) freeTarget(gl, this.paper)
    this.paper = target(gl, this.w, this.h, {
      internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, wrap: gl.MIRRORED_REPEAT
    })
    const p = this.use('paper')
    gl.uniform2f(p.u.uRes, this.w, this.h)
    this.blit(this.paper)
  }

  private use(name: string): Program {
    const p = this.p[name]
    this.gl.useProgram(p.prog)
    return p
  }

  private bind(unit: number, tex: WebGLTexture): number {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    return unit
  }

  private blit(t: Target | null) {
    const gl = this.gl
    if (t) {
      gl.viewport(0, 0, t.w, t.h)
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo)
    } else {
      gl.viewport(0, 0, this.w, this.h)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  private splatInto(d: Double, x: number, y: number, c: [number, number, number, number], radius: number) {
    const gl = this.gl
    const p = this.use('splat')
    gl.uniform1i(p.u.uTarget, this.bind(0, d.read.tex))
    gl.uniform1f(p.u.uAspect, this.aspect)
    gl.uniform2f(p.u.uPoint, x, y)
    gl.uniform4f(p.u.uColor, c[0], c[1], c[2], c[3])
    gl.uniform1f(p.u.uRadius, radius)
    this.blit(d.write)
    d.swap()
  }

  splat(x: number, y: number, dx: number, dy: number, pigment: Pigment, radius: number) {
    if (dx !== 0 || dy !== 0) this.splatInto(this.vel, x, y, [dx, dy, 0, 0], radius)
    if (pigment[0] || pigment[1] || pigment[2]) this.splatInto(this.dye, x, y, [pigment[0], pigment[1], pigment[2], 0], radius)
  }

  bloom(x: number, y: number, pigment: Pigment, size = 1) {
    const r = 0.0035 * size * size
    this.splat(x, y, 0, 0, pigment, r)
    const n = 7
    const a0 = Math.random() * Math.PI * 2
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5
      const d = 0.035 * size
      const f = (260 + Math.random() * 240) * size
      this.splat(x + (Math.cos(a) * d) / this.aspect, y + Math.sin(a) * d, Math.cos(a) * f, Math.sin(a) * f, [0, 0, 0], r * 0.6)
    }
  }

  stamp(source: TexImageSource, rect: [number, number, number, number], color: Pigment, frames: number, stir = 1) {
    const gl = this.gl
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    this.stamps.push({ tex, rect, color, frames, left: frames, stir })
  }

  private runStamps() {
    const gl = this.gl
    const live: Stamp[] = []
    for (const s of this.stamps) {
      const t = 1 - s.left / s.frames
      const ease = Math.sin(t * Math.PI)
      const amount = (ease * Math.PI) / (2 * s.frames)
      const p = this.use('stamp')
      gl.uniform1i(p.u.uTarget, this.bind(0, this.dye.read.tex))
      gl.uniform1i(p.u.uMask, this.bind(1, s.tex))
      gl.uniform4f(p.u.uRect, s.rect[0], s.rect[1], s.rect[2], s.rect[3])
      gl.uniform4f(p.u.uColor, s.color[0], s.color[1], s.color[2], 0)
      gl.uniform1f(p.u.uAmount, amount)
      gl.uniform1f(p.u.uSeed, Math.random() * 100)
      this.blit(this.dye.write)
      this.dye.swap()
      if (s.stir > 0 && Math.random() < 0.5) {
        const x = s.rect[0] + Math.random() * s.rect[2]
        const y = s.rect[1] + Math.random() * s.rect[3]
        const a = Math.random() * Math.PI * 2
        const f = 90 * s.stir
        this.splatInto(this.vel, x, y, [Math.cos(a) * f, Math.sin(a) * f, 0, 0], 0.0006)
      }
      s.left--
      if (s.left > 0) live.push(s)
      else gl.deleteTexture(s.tex)
    }
    this.stamps = live
  }

  setShield(source: HTMLCanvasElement, pageH: number) {
    const gl = this.gl
    if (!this.shield) {
      this.shield = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, this.shield)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    }
    gl.bindTexture(gl.TEXTURE_2D, this.shield)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    this.pageH = pageH
  }

  scrollTo(px: number) {
    const delta = px - this.scrollPx
    this.scrollPx = px
    this.pendingShift += delta / (this.canvas.clientHeight || innerHeight)
  }

  private applyShift() {
    const dy = this.pendingShift
    if (Math.abs(dy) < 1e-5) return
    this.pendingShift = 0
    const gl = this.gl
    const p = this.use('shift')
    gl.uniform1f(p.u.uDy, dy)
    for (const d of [this.dye, this.vel]) {
      gl.uniform1i(p.u.uSrc, this.bind(0, d.read.tex))
      this.blit(d.write)
      d.swap()
    }
  }

  step(dt: number, ambient: number) {
    const gl = this.gl
    const q = this.q()
    this.time += dt
    this.applyShift()
    this.runStamps()
    const vt = [this.vel.read.tx, this.vel.read.ty] as const

    let p = this.use('ambient')
    gl.uniform1i(p.u.uVel, this.bind(0, this.vel.read.tex))
    gl.uniform1f(p.u.uTime, this.time)
    gl.uniform1f(p.u.uStrength, ambient)
    gl.uniform1f(p.u.uDt, dt)
    gl.uniform1f(p.u.uAspect, this.aspect)
    this.blit(this.vel.write)
    this.vel.swap()

    p = this.use('curl')
    gl.uniform2f(p.u.uTexel, vt[0], vt[1])
    gl.uniform1i(p.u.uVel, this.bind(0, this.vel.read.tex))
    this.blit(this.curl)

    p = this.use('vorticity')
    gl.uniform2f(p.u.uTexel, vt[0], vt[1])
    gl.uniform1i(p.u.uVel, this.bind(0, this.vel.read.tex))
    gl.uniform1i(p.u.uCurl, this.bind(1, this.curl.tex))
    gl.uniform1f(p.u.uStrength, 18)
    gl.uniform1f(p.u.uDt, dt)
    this.blit(this.vel.write)
    this.vel.swap()

    p = this.use('divergence')
    gl.uniform2f(p.u.uTexel, vt[0], vt[1])
    gl.uniform1i(p.u.uVel, this.bind(0, this.vel.read.tex))
    this.blit(this.div)

    p = this.use('scale')
    gl.uniform1i(p.u.uSrc, this.bind(0, this.prs.read.tex))
    gl.uniform1f(p.u.uValue, 0.8)
    this.blit(this.prs.write)
    this.prs.swap()

    p = this.use('pressure')
    gl.uniform2f(p.u.uTexel, vt[0], vt[1])
    gl.uniform1i(p.u.uDiv, this.bind(1, this.div.tex))
    for (let i = 0; i < q.iterations; i++) {
      gl.uniform1i(p.u.uPressure, this.bind(0, this.prs.read.tex))
      this.blit(this.prs.write)
      this.prs.swap()
    }

    p = this.use('gradient')
    gl.uniform2f(p.u.uTexel, vt[0], vt[1])
    gl.uniform1i(p.u.uPressure, this.bind(0, this.prs.read.tex))
    gl.uniform1i(p.u.uVel, this.bind(1, this.vel.read.tex))
    this.blit(this.vel.write)
    this.vel.swap()

    p = this.use('advect')
    gl.uniform2f(p.u.uTexel, vt[0], vt[1])
    gl.uniform1f(p.u.uDt, dt)
    gl.uniform1i(p.u.uVel, this.bind(0, this.vel.read.tex))
    gl.uniform1i(p.u.uSrc, this.bind(0, this.vel.read.tex))
    gl.uniform1f(p.u.uDiss, 0.35)
    gl.uniform1f(p.u.uEdge, 0)
    this.blit(this.vel.write)
    this.vel.swap()

    gl.uniform1i(p.u.uVel, this.bind(0, this.vel.read.tex))
    gl.uniform1i(p.u.uSrc, this.bind(1, this.dye.read.tex))
    gl.uniform1f(p.u.uDiss, 0.11)
    gl.uniform1f(p.u.uEdge, 2.2)
    this.blit(this.dye.write)
    this.dye.swap()
  }

  render() {
    const gl = this.gl
    const p = this.use('display')
    gl.uniform1i(p.u.uDye, this.bind(0, this.dye.read.tex))
    gl.uniform1i(p.u.uPaper, this.bind(1, this.paper.tex))
    gl.uniform2f(p.u.uDyeTexel, this.dye.read.tx, this.dye.read.ty)
    gl.uniform1f(p.u.uScroll, this.scrollPx / (this.canvas.clientHeight || innerHeight))
    gl.uniform1f(p.u.uTime, this.time)
    gl.uniform1f(p.u.uPaperAspect, this.aspect)
    if (this.shield) gl.uniform1i(p.u.uShield, this.bind(2, this.shield))
    else gl.uniform1i(p.u.uShield, this.bind(2, this.paper.tex))
    gl.uniform3f(p.u.uPage, this.scrollPx, this.canvas.clientHeight || innerHeight, this.pageH)
    gl.uniform1f(p.u.uShieldOn, this.shield ? this.shieldOn : 0)
    this.blit(null)
  }

  sample(frameMs: number) {
    if (this.tier >= tiers.length - 1) return
    this.frameTimes.push(frameMs)
    if (this.frameTimes.length < 90) return
    const sorted = [...this.frameTimes].sort((a, b) => a - b)
    const median = sorted[sorted.length >> 1]
    this.frameTimes = []
    if (median > 24) {
      this.tier++
      this.resize(true)
    }
  }

  destroy() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
