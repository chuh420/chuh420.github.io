export type GL = WebGL2RenderingContext

export interface Program {
  prog: WebGLProgram
  u: Record<string, WebGLUniformLocation>
}

export interface Target {
  tex: WebGLTexture
  fbo: WebGLFramebuffer
  w: number
  h: number
  tx: number
  ty: number
}

export interface Double {
  read: Target
  write: Target
  swap(): void
}

export const fullscreenVert = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

export function createContext(canvas: HTMLCanvasElement): GL | null {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance'
  })
  if (!gl) return null
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null
  return gl
}

function shader(gl: GL, type: number, src: string): WebGLShader {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader error')
  return s
}

export function program(gl: GL, frag: string, vert = fullscreenVert): Program {
  const prog = gl.createProgram()!
  gl.attachShader(prog, shader(gl, gl.VERTEX_SHADER, vert))
  gl.attachShader(prog, shader(gl, gl.FRAGMENT_SHADER, frag))
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) ?? 'link error')
  const u: Record<string, WebGLUniformLocation> = {}
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(prog, i)!
    u[info.name] = gl.getUniformLocation(prog, info.name)!
  }
  return { prog, u }
}

export interface TargetOpts {
  internal?: number
  format?: number
  type?: number
  filter?: number
  wrap?: number
}

export function target(gl: GL, w: number, h: number, o: TargetOpts = {}): Target {
  const tex = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, tex)
  const filter = o.filter ?? gl.LINEAR
  const wrap = o.wrap ?? gl.CLAMP_TO_EDGE
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
  gl.texImage2D(gl.TEXTURE_2D, 0, o.internal ?? gl.RGBA16F, w, h, 0, o.format ?? gl.RGBA, o.type ?? gl.HALF_FLOAT, null)
  const fbo = gl.createFramebuffer()!
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
  gl.viewport(0, 0, w, h)
  gl.clearColor(0, 0, 0, 1)
  gl.clear(gl.COLOR_BUFFER_BIT)
  return { tex, fbo, w, h, tx: 1 / w, ty: 1 / h }
}

export function double(gl: GL, w: number, h: number, o: TargetOpts = {}): Double {
  const d: Double = {
    read: target(gl, w, h, o),
    write: target(gl, w, h, o),
    swap() {
      const t = d.read
      d.read = d.write
      d.write = t
    }
  }
  return d
}

export function freeTarget(gl: GL, t: Target) {
  gl.deleteTexture(t.tex)
  gl.deleteFramebuffer(t.fbo)
}

export function freeDouble(gl: GL, d: Double) {
  freeTarget(gl, d.read)
  freeTarget(gl, d.write)
}

export function fboComplete(gl: GL): boolean {
  return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
}

export function gridSize(res: number, w: number, h: number): [number, number] {
  const aspect = w / h
  return aspect >= 1 ? [Math.round(res * aspect), res] : [res, Math.round(res / aspect)]
}
