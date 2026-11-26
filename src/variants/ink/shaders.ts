const head = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 o;
`

const noise = `
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 11.7;
    a *= 0.5;
  }
  return v;
}
`

export const advect = head + `
uniform sampler2D uVel;
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uDt;
uniform float uDiss;
uniform float uEdge;
void main() {
  vec2 coord = vUv - uDt * texture(uVel, vUv).xy * uTexel;
  float e = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
  float fade = mix(1.0 - uEdge * uDt, 1.0, e);
  o = texture(uSrc, coord) / (1.0 + uDiss * uDt) * fade;
}`

export const shift = head + `
uniform sampler2D uSrc;
uniform float uDy;
void main() {
  vec2 c = vUv - vec2(0.0, uDy);
  o = (c.y < 0.0 || c.y > 1.0) ? vec4(0.0) : texture(uSrc, c);
}`

export const curl = head + `
uniform sampler2D uVel;
uniform vec2 uTexel;
void main() {
  float l = texture(uVel, vUv - vec2(uTexel.x, 0.0)).y;
  float r = texture(uVel, vUv + vec2(uTexel.x, 0.0)).y;
  float t = texture(uVel, vUv + vec2(0.0, uTexel.y)).x;
  float b = texture(uVel, vUv - vec2(0.0, uTexel.y)).x;
  o = vec4(0.5 * (r - l - t + b), 0.0, 0.0, 1.0);
}`

export const vorticity = head + `
uniform sampler2D uVel;
uniform sampler2D uCurl;
uniform vec2 uTexel;
uniform float uStrength;
uniform float uDt;
void main() {
  float l = texture(uCurl, vUv - vec2(uTexel.x, 0.0)).x;
  float r = texture(uCurl, vUv + vec2(uTexel.x, 0.0)).x;
  float t = texture(uCurl, vUv + vec2(0.0, uTexel.y)).x;
  float b = texture(uCurl, vUv - vec2(0.0, uTexel.y)).x;
  float c = texture(uCurl, vUv).x;
  vec2 f = 0.5 * vec2(abs(t) - abs(b), abs(r) - abs(l));
  f /= length(f) + 1e-4;
  f *= uStrength * c;
  f.y = -f.y;
  vec2 v = texture(uVel, vUv).xy + f * uDt;
  o = vec4(clamp(v, -1000.0, 1000.0), 0.0, 1.0);
}`

export const divergence = head + `
uniform sampler2D uVel;
uniform vec2 uTexel;
void main() {
  vec2 c = texture(uVel, vUv).xy;
  float l = texture(uVel, vUv - vec2(uTexel.x, 0.0)).x;
  float r = texture(uVel, vUv + vec2(uTexel.x, 0.0)).x;
  float t = texture(uVel, vUv + vec2(0.0, uTexel.y)).y;
  float b = texture(uVel, vUv - vec2(0.0, uTexel.y)).y;
  if (vUv.x - uTexel.x < 0.0) l = -c.x;
  if (vUv.x + uTexel.x > 1.0) r = -c.x;
  if (vUv.y + uTexel.y > 1.0) t = -c.y;
  if (vUv.y - uTexel.y < 0.0) b = -c.y;
  o = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
}`

export const scale = head + `
uniform sampler2D uSrc;
uniform float uValue;
void main() {
  o = texture(uSrc, vUv) * uValue;
}`

export const pressure = head + `
uniform sampler2D uPressure;
uniform sampler2D uDiv;
uniform vec2 uTexel;
void main() {
  float l = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float r = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float t = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  float b = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  float d = texture(uDiv, vUv).x;
  o = vec4((l + r + b + t - d) * 0.25, 0.0, 0.0, 1.0);
}`

export const gradient = head + `
uniform sampler2D uPressure;
uniform sampler2D uVel;
uniform vec2 uTexel;
void main() {
  float l = texture(uPressure, vUv - vec2(uTexel.x, 0.0)).x;
  float r = texture(uPressure, vUv + vec2(uTexel.x, 0.0)).x;
  float t = texture(uPressure, vUv + vec2(0.0, uTexel.y)).x;
  float b = texture(uPressure, vUv - vec2(0.0, uTexel.y)).x;
  vec2 v = texture(uVel, vUv).xy - vec2(r - l, t - b);
  o = vec4(v, 0.0, 1.0);
}`

export const splat = head + `
uniform sampler2D uTarget;
uniform float uAspect;
uniform vec4 uColor;
uniform vec2 uPoint;
uniform float uRadius;
void main() {
  vec2 p = vUv - uPoint;
  p.x *= uAspect;
  o = texture(uTarget, vUv) + uColor * exp(-dot(p, p) / uRadius);
}`

export const stamp = head + `
uniform sampler2D uTarget;
uniform sampler2D uMask;
uniform vec4 uRect;
uniform vec4 uColor;
uniform float uAmount;
uniform float uSeed;
` + noise + `
void main() {
  vec2 m = (vUv - uRect.xy) / uRect.zw;
  float a = 0.0;
  if (m.x >= 0.0 && m.x <= 1.0 && m.y >= 0.0 && m.y <= 1.0) a = texture(uMask, m).a;
  float n = vnoise(vUv * 180.0 + uSeed) * 0.6 + 0.7;
  o = texture(uTarget, vUv) + uColor * a * uAmount * n;
}`

export const ambient = head + `
uniform sampler2D uVel;
uniform float uTime;
uniform float uStrength;
uniform float uDt;
uniform float uAspect;
` + noise + `
float pot(vec2 p) {
  return vnoise(p + vec2(uTime * 0.04, -uTime * 0.03)) + 0.5 * vnoise(p * 2.1 - vec2(uTime * 0.05, 0.0));
}
void main() {
  vec2 p = vUv * vec2(uAspect, 1.0) * 2.2;
  float e = 0.02;
  float dy = pot(p + vec2(0.0, e)) - pot(p - vec2(0.0, e));
  float dx = pot(p + vec2(e, 0.0)) - pot(p - vec2(e, 0.0));
  vec2 f = vec2(dy, -dx) / (2.0 * e);
  o = vec4(texture(uVel, vUv).xy + f * uStrength * uDt, 0.0, 1.0);
}`

export const paper = head + `
uniform vec2 uRes;
` + noise + `
void main() {
  vec2 px = vUv * uRes;
  float cloud = fbm(px / 260.0);
  float tooth = vnoise(px * 0.85) * 0.55 + vnoise(px * 0.38 + 7.0) * 0.45;
  vec2 r1 = mat2(0.94, 0.34, -0.34, 0.94) * px;
  vec2 r2 = mat2(0.8, -0.6, 0.6, 0.8) * px;
  float f1 = fbm(vec2(r1.x / 7.0, r1.y / 150.0));
  float f2 = fbm(vec2(r2.x / 5.0, r2.y / 110.0) + 31.0);
  float fiber = smoothstep(0.66, 0.8, f1) * 0.7 + smoothstep(0.68, 0.82, f2) * 0.5;
  float fleck = smoothstep(0.93, 0.99, vnoise(px / 3.0 + 91.0)) * smoothstep(0.55, 0.7, fbm(px / 40.0));
  o = vec4(cloud, tooth, fiber, fleck);
}`

export const display = head + `
uniform sampler2D uDye;
uniform sampler2D uPaper;
uniform vec2 uDyeTexel;
uniform float uScroll;
uniform float uTime;
uniform float uPaperAspect;
uniform sampler2D uShield;
uniform vec3 uPage;
uniform float uShieldOn;
const vec3 PAPER = vec3(0.941, 0.910, 0.847);
const vec3 INK = vec3(0.071, 0.067, 0.078);
const vec3 WASH = vec3(0.42, 0.41, 0.44);
const vec3 GOLD = vec3(0.72, 0.53, 0.19);
const vec3 RED = vec3(0.74, 0.20, 0.15);
float h(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
void main() {
  vec4 p = texture(uPaper, vec2(vUv.x, vUv.y - uScroll));
  vec3 paper = PAPER * (0.95 + 0.08 * p.x) * (0.982 + 0.036 * p.y);
  paper -= vec3(0.028, 0.034, 0.045) * p.z;
  paper = mix(paper, vec3(0.62, 0.52, 0.40), p.w * 0.35);
  vec2 q = vUv - 0.5;
  q.x *= uPaperAspect;
  paper *= 1.0 - 0.16 * dot(q, q);

  float pageY = uPage.x + (1.0 - vUv.y) * uPage.y;
  float shield = texture(uShield, vec2(vUv.x, 1.0 - pageY / uPage.z)).a * uShieldOn;
  float keep = 1.0 - 0.84 * smoothstep(0.0, 1.0, shield);

  vec4 d = max(texture(uDye, vUv), 0.0);
  float l = texture(uDye, vUv - vec2(uDyeTexel.x, 0.0)).r;
  float r = texture(uDye, vUv + vec2(uDyeTexel.x, 0.0)).r;
  float t = texture(uDye, vUv + vec2(0.0, uDyeTexel.y)).r;
  float b = texture(uDye, vUv - vec2(0.0, uDyeTexel.y)).r;
  float edge = min(length(vec2(r - l, t - b)) * 2.4, 1.2);

  float ink = d.r;
  float thin = exp(-ink * 2.5);
  float tooth = mix(1.0, 0.45 + 1.1 * p.y, thin);
  float dens = ink * tooth + edge * 0.55 * smoothstep(0.02, 0.25, ink);
  dens += p.z * ink * 0.25;
  float cover = min(1.0 - exp(-dens * 1.7), 0.94) * keep;
  vec3 inkc = mix(WASH, INK, smoothstep(0.05, 0.85, cover));
  vec3 col = mix(paper, inkc, cover);

  float g = (1.0 - exp(-d.g * 1.8)) * keep;
  col = mix(col, GOLD * (0.86 + 0.28 * p.y), min(g, 0.9));
  float rr = (1.0 - exp(-d.b * 1.8)) * keep;
  col = mix(col, RED * (0.92 + 0.12 * p.y), min(rr, 0.92));

  col += (h(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0;
  o = vec4(col, 1.0);
}`
