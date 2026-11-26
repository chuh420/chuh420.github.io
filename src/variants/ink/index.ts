import './fonts.css'
import './style.css'
import type { Content, Lang } from '../../content/schema'
import { clamp, isCoarsePointer, lerp, onceVisible } from '../../core/motion'
import type { VariantContext, VariantHandle } from '../../core/variants'
import { InkFluid, type Pigment } from './fluid'
import { centerUv, glyphMask, Shield, textMask } from './mask'
import { glyphs } from './glyphs'
import { defs, render, type View } from './view'

const RED: Pigment = [0.05, 0, 0.95]

export async function mount(host: HTMLElement, ctx: VariantContext): Promise<VariantHandle> {
  const canvas = document.createElement('canvas')
  canvas.className = 'ink-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  const cursor = document.createElement('div')
  cursor.className = 'cursor'
  cursor.setAttribute('aria-hidden', 'true')
  host.append(defs(), canvas)

  const coarse = isCoarsePointer()
  const lite = coarse || innerWidth < 760
  document.documentElement.classList.toggle('lite', lite)
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4
  const fluid = InkFluid.create(canvas, lite ? 3 : lowEnd ? 2 : 1)
  document.documentElement.classList.toggle('no-gl', !fluid)
  const reduced = ctx.reducedMotion
  document.documentElement.classList.toggle('reduced', reduced)
  if (!coarse && fluid && !reduced) {
    host.append(cursor)
    document.documentElement.classList.add('has-cursor')
  }

  const density = () => (innerWidth < 700 ? 0.45 : innerWidth < 1100 ? 0.7 : 1)
  const dim = (p: Pigment, k = density()): Pigment => [p[0] * k, p[1] * k, p[2] * k]
  let content: Content = ctx.content
  let view: View
  let io: IntersectionObserver | null = null
  const cleanups: (() => void)[] = []

  const pointer = { x: 0.5, y: 0.5, px: 0.5, py: 0.5, moved: false, active: false, last: 0 }
  const ring = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2 }
  let interacted = false
  const shield = new Shield()
  let shieldTarget = reduced ? 1 : 0
  let shieldTimer = 0
  const rebuildShield = () => {
    if (!view) return
    measureSections()
    if (!fluid) return
    fluid.setShield(shield.build(view.root), shield.pageH)
    if (reduced) fluid.render()
  }
  const queueShield = (ms = 160) => {
    clearTimeout(shieldTimer)
    shieldTimer = window.setTimeout(rebuildShield, ms)
  }

  function stampEl(el: HTMLElement, pigment: Pigment, frames: number, pad = 0.3, blur = 2, stir = 1) {
    if (!fluid) return
    const m = textMask(el, pad, blur)
    if (m) fluid.stamp(m.canvas, m.rect, pigment, frames, stir)
  }

  function introHero() {
    view.heroWords.forEach((w, i) => {
      const delay = 180 + i * 260
      setTimeout(() => {
        stampEl(w, dim(w.classList.contains('accent') ? [0.25, 0, 1.2] : [1.25, 0, 0]), 46, 0.18, 2.2, 1.4)
        if (fluid) {
          const [x, y] = centerUv(w)
          fluid.bloom(x, y, dim([0.18, 0, 0]), 1.2)
        }
      }, delay)
      setTimeout(() => w.classList.add('in'), delay + 420)
    })
    const total = 180 + view.heroWords.length * 260 + 500
    setTimeout(() => view.root.classList.add('hero-in'), total)
    setTimeout(() => {
      rebuildShield()
      shieldTarget = 1
    }, total + 900)
  }

  function revealSection(sec: HTMLElement, idx: number) {
    sec.classList.add('in')
    const k = sec.querySelector<SVGSVGElement>('svg.kanji')
    if (!k || !fluid || reduced) return
    const pig: Pigment = idx === 4 ? [0.2, 0, 1.1] : idx === 2 ? [0.6, 0.6, 0] : [1.05, 0, 0]
    const m = glyphMask(k, glyphs[k.dataset.glyph!].d)
    if (m) fluid.stamp(m.canvas, m.rect, dim(pig), 60, 1.6)
    const [x, y] = centerUv(k)
    fluid.bloom(x, y, dim([0.25, 0, 0]), 1.6)
    const t = sec.querySelector('.sec-title')
    if (t) {
      const [tx, ty] = centerUv(t)
      setTimeout(() => fluid.bloom(tx - 0.08, ty, idx === 4 ? [0, 0, 0.18] : [0, 0.16, 0], 0.9), 260)
    }
  }

  function wire() {
    io?.disconnect()
    view.sections.forEach((s, i) => s.dataset.idx = String(i))
    io = onceVisible(view.sections, 0.22, el => revealSection(el as HTMLElement, Number((el as HTMLElement).dataset.idx)))
    const reveals = Array.from(view.root.querySelectorAll('.reveal'))
    onceVisible(reveals, 0.15, el => el.classList.add('in'))

    view.langButtons.forEach(b => b.addEventListener('click', () => {
      const lang = b.dataset.lang as Lang
      if (lang === content.lang) return
      content = ctx.setLang(lang)
      const y = scrollY
      mountView()
      scrollTo(0, y)
      if (fluid) {
        const r = b.getBoundingClientRect()
        fluid.bloom((r.left + r.width / 2) / innerWidth, 1 - (r.top + r.height / 2) / innerHeight, [0.6, 0, 0], 0.8)
      }
    }))

    for (const el of view.root.querySelectorAll<HTMLElement>('[data-ink]')) {
      el.addEventListener('pointerenter', e => {
        if (!fluid || reduced || e.pointerType !== 'mouse') return
        const kind = el.dataset.ink
        const pig: Pigment = kind === 'red' ? [0, 0, 0.5] : kind === 'soft' ? [0.22, 0, 0] : [0.12, 0.28, 0]
        fluid.splat(e.clientX / innerWidth, 1 - e.clientY / innerHeight, 0, 0, pig, kind === 'soft' ? 0.0007 : 0.0016)
      })
    }

    for (const a of view.root.querySelectorAll<HTMLAnchorElement>('[data-copy]')) {
      a.addEventListener('click', () => {
        navigator.clipboard?.writeText(a.dataset.copy!).then(() => {
          a.classList.add('copied')
          a.dataset.label = content.contact.copied
          setTimeout(() => a.classList.remove('copied'), 1600)
        }).catch(() => {})
      })
    }

    view.root.querySelector('[data-seal]')?.addEventListener('click', e => {
      const btn = e.currentTarget as HTMLElement
      btn.classList.remove('pressed')
      void btn.offsetWidth
      btn.classList.add('pressed')
      if (!fluid) return
      const [x, y] = centerUv(btn)
      fluid.bloom(x, y, RED.map(v => v * 1.4) as Pigment, 2.4)
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2
        const d = 0.08 + Math.random() * 0.12
        setTimeout(() => fluid.bloom(x + Math.cos(a) * d / fluid.aspect, y + Math.sin(a) * d, [0.05, 0, 0.25 + Math.random() * 0.3], 0.6 + Math.random() * 0.5), 80 + i * 70)
      }
    })
  }

  function mountView() {
    view?.root.remove()
    view = render(content, ctx.weightKb, '墨 ink')
    host.append(view.root)
    wire()
    queueShield(0)
    if (reduced || !fluid) {
      view.heroWords.forEach(w => w.classList.add('in'))
      view.root.classList.add('hero-in')
    } else {
      introHero()
    }
  }

  await Promise.all([
    document.fonts.load('200 64px "Mincho"', 'aбв'),
    document.fonts.load('400 16px "Mincho"', 'aбв'),
    document.fonts.load('500 16px "Mincho"', 'aбв')
  ]).catch(() => {})
  await document.fonts.ready
  mountView()
  if (fluid) fluid.shieldOn = shieldTarget

  const ro = new ResizeObserver(() => queueShield(200))
  ro.observe(document.body)
  cleanups.push(() => ro.disconnect())
  document.fonts.addEventListener('loadingdone', () => queueShield(100))

  const onMove = (e: PointerEvent) => {
    pointer.x = e.clientX / innerWidth
    pointer.y = 1 - e.clientY / innerHeight
    pointer.moved = true
    ring.tx = e.clientX
    ring.ty = e.clientY
    if (!interacted) {
      interacted = true
      view.root.classList.add('touched')
    }
  }
  const onDown = (e: PointerEvent) => {
    pointer.active = true
    pointer.px = pointer.x = e.clientX / innerWidth
    pointer.py = pointer.y = 1 - e.clientY / innerHeight
    const target = e.target as HTMLElement
    if (fluid && !reduced && !target.closest('a,button')) fluid.bloom(pointer.x, pointer.y, [0.7 + Math.random() * 0.4, 0, 0], 1)
    cursor.classList.add('down')
  }
  const onUp = () => {
    pointer.active = false
    cursor.classList.remove('down')
  }
  const onOver = (e: PointerEvent) => {
    const t = e.target as HTMLElement
    cursor.classList.toggle('hot', !!t.closest('a,button,[data-ink]'))
  }
  addEventListener('pointermove', onMove, { passive: true })
  addEventListener('pointerdown', onDown, { passive: true })
  addEventListener('pointerup', onUp, { passive: true })
  addEventListener('pointercancel', onUp, { passive: true })
  addEventListener('pointerover', onOver, { passive: true })
  cleanups.push(() => {
    removeEventListener('pointermove', onMove)
    removeEventListener('pointerdown', onDown)
    removeEventListener('pointerup', onUp)
    removeEventListener('pointercancel', onUp)
    removeEventListener('pointerover', onOver)
  })

  let scrollMax = 1
  const measureScroll = () => {
    scrollMax = document.documentElement.scrollHeight - innerHeight
  }
  measureScroll()
  const ro2 = new ResizeObserver(measureScroll)
  ro2.observe(document.body)
  cleanups.push(() => ro2.disconnect())
  const progress = () => {
    const p = scrollMax > 0 ? Math.min(scrollY / scrollMax, 1) : 0
    view.progress.style.setProperty('--progress', p.toFixed(4))
    view.root.classList.toggle('scrolled', scrollY > 40)
  }
  addEventListener('scroll', progress, { passive: true })
  cleanups.push(() => removeEventListener('scroll', progress))
  progress()

  let raf = 0
  let last = performance.now()
  let nextDrop = last + 2200
  let lastScroll = scrollY
  const sc = { v: 0, flick: 0, idle: true }

  function scrollVars(d: number) {
    if (lite) return
    sc.v = lerp(sc.v, d, 0.16)
    if (Math.abs(sc.v) < 0.02 && d === 0) {
      if (!sc.idle) {
        sc.idle = true
        sc.v = 0
        view.sections.forEach(s => s.style.setProperty('--sv', '0'))
        queueShield(60)
      }
      return
    }
    sc.idle = false
    const vh = innerHeight
    const y = scrollY
    const ps = view.sections.map((_, i) => {
      const top = sectionTops[i] - y
      const hgt = sectionHeights[i]
      return top + hgt < -vh * 0.5 || top > vh * 1.5 ? -1 : clamp((vh - top) / (vh + hgt), 0, 1)
    })
    const sv = clamp(sc.v / 70, -1, 1).toFixed(3)
    const hp = clamp(y / vh, 0, 1)
    if (hp < 1 || view.hero.dataset.hp !== '1') {
      const v = hp.toFixed(3)
      view.hero.dataset.hp = hp >= 1 ? '1' : ''
      view.hero.style.setProperty('--hp', v)
    }
    view.sections.forEach((s, i) => {
      if (ps[i] < 0) return
      s.style.setProperty('--p', ps[i].toFixed(3))
      s.style.setProperty('--sv', sv)
    })
  }

  let sectionTops: number[] = []
  let sectionHeights: number[] = []
  function measureSections() {
    const y = scrollY
    sectionTops = view.sections.map(s => s.getBoundingClientRect().top + y)
    sectionHeights = view.sections.map(s => s.offsetHeight)
  }
  measureSections()

  function gutterX(): number {
    const r = Math.random()
    if (Math.random() < 0.3) return r
    return Math.random() < 0.5 ? r * 0.2 : 1 - r * 0.2
  }

  function scrollInk(now: number, d: number) {
    if (!fluid) return
    const speed = Math.abs(d)
    const n = Math.min(lite ? 2 : 5, 1 + Math.floor(speed / 24))
    for (let i = 0; i < n; i++) {
      fluid.splat(gutterX(), Math.random(), (Math.random() - 0.5) * 160, -d * 4.2, [0, 0, 0], 0.0028)
    }
    if (speed > 14 && now > sc.flick) {
      sc.flick = now + Math.max(50, 200 - speed * 2)
      const x = gutterX()
      const y = d > 0 ? 0.05 + Math.random() * 0.4 : 0.55 + Math.random() * 0.4
      const roll = Math.random()
      const pig: Pigment = roll < 0.1 ? [0.04, 0.5, 0] : roll < 0.18 ? [0.02, 0, 0.45] : [0.3 + Math.random() * 0.35, 0, 0]
      const size = 0.0003 + Math.random() * 0.0009
      fluid.splat(x, y, (Math.random() - 0.5) * 300, -d * 9, dim(pig), size)
      if (Math.random() < 0.4) {
        for (let i = 0; i < 3; i++) {
          fluid.splat(x + (Math.random() - 0.5) * 0.04, y + (Math.random() - 0.5) * 0.06, 0, 0, dim([0.25, 0, 0]), 0.00008 + Math.random() * 0.00012)
        }
      }
    }
  }

  function ambientDrop(now: number) {
    if (!fluid || now < nextDrop) return
    nextDrop = now + (2600 + Math.random() * 3200) / density()
    const side = Math.random() < 0.5 ? Math.random() * 0.22 : 0.78 + Math.random() * 0.22
    const roll = Math.random()
    const pig: Pigment = roll < 0.12 ? [0.05, 0.55, 0] : roll < 0.2 ? [0.02, 0, 0.45] : [0.35 + Math.random() * 0.35, 0, 0]
    fluid.bloom(side, 0.1 + Math.random() * 0.8, dim(pig), 0.7 + Math.random() * 0.7)
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    if (!fluid) return
    const ms = now - last
    const dt = Math.min(ms / 1000, 1 / 30)
    last = now
    fluid.sample(ms)
    const d = scrollY - lastScroll
    if (d !== 0) {
      lastScroll = scrollY
      fluid.scrollTo(scrollY)
      scrollInk(now, d)
    }
    scrollVars(d)
    fluid.shieldOn = lerp(fluid.shieldOn, shieldTarget, 0.04)
    if (pointer.moved) {
      pointer.moved = false
      const dx = pointer.x - pointer.px
      const dy = pointer.y - pointer.py
      pointer.px = pointer.x
      pointer.py = pointer.y
      const speed = Math.hypot(dx * fluid.aspect, dy)
      if (speed > 0) {
        const thin = Math.min(speed * 18, 1)
        const amount = (pointer.active ? 0.55 : 0.16) * (1 - thin * 0.6)
        const radius = (pointer.active ? 0.0011 : 0.00055) * (1 - thin * 0.4)
        fluid.splat(pointer.x, pointer.y, dx * 5200, dy * 5200, [amount, 0, 0], radius)
      }
    }
    ambientDrop(now)
    fluid.step(dt, 0.9)
    fluid.render()
    ring.x = lerp(ring.x, ring.tx, 0.22)
    ring.y = lerp(ring.y, ring.ty, 0.22)
    cursor.style.transform = `translate3d(${ring.x}px, ${ring.y}px, 0)`
  }

  function settle() {
    if (!fluid) return
    fluid.resize()
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? Math.random() * 0.25 : 0.75 + Math.random() * 0.25
      fluid.bloom(side, Math.random(), [0.4 + Math.random() * 0.5, i === 3 ? 0.4 : 0, i === 6 ? 0.4 : 0], 0.8 + Math.random())
    }
    for (let i = 0; i < 160; i++) fluid.step(1 / 60, 1.2)
    fluid.render()
  }

  let lastWidth = innerWidth
  const onResize = () => {
    if (!fluid) return
    fluid.resize()
    if (lite && innerWidth === lastWidth) return
    lastWidth = innerWidth
    queueShield(200)
    if (reduced) settle()
  }
  addEventListener('resize', onResize)
  cleanups.push(() => removeEventListener('resize', onResize))

  const onVis = () => {
    if (reduced || !fluid) return
    if (document.hidden) cancelAnimationFrame(raf)
    else {
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }
  }
  document.addEventListener('visibilitychange', onVis)
  cleanups.push(() => document.removeEventListener('visibilitychange', onVis))

  if (fluid) {
    fluid.scrollTo(scrollY)
    if (reduced) {
      fluid.shieldOn = 1
      rebuildShield()
      settle()
    } else raf = requestAnimationFrame(frame)
  }
  if (reduced && fluid) addEventListener('scroll', () => {
    fluid.scrollTo(scrollY)
    fluid.render()
  }, { passive: true })

  return {
    destroy() {
      cancelAnimationFrame(raf)
      clearTimeout(shieldTimer)
      io?.disconnect()
      cleanups.forEach(f => f())
      fluid?.destroy()
      host.replaceChildren()
    }
  }
}
