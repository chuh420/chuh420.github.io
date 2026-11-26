export function prefersReducedMotion(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function isCoarsePointer(): boolean {
  return matchMedia('(pointer: coarse)').matches
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}

export function onceVisible(els: Element[], threshold: number, cb: (el: Element) => void): IntersectionObserver {
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      io.unobserve(e.target)
      cb(e.target)
    }
  }, { threshold, rootMargin: '0px 0px -8% 0px' })
  els.forEach(el => io.observe(el))
  return io
}
