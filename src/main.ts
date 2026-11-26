import { applyLang, initialLang } from './core/i18n'
import { prefersReducedMotion } from './core/motion'
import { pickVariant } from './core/variants'

async function boot() {
  const root = document.getElementById('app')!
  const content = applyLang(initialLang())
  const weightKb = Number(document.querySelector('meta[name="weight"]')?.getAttribute('content')) || 0
  const variant = pickVariant()
  document.documentElement.dataset.variant = variant.id
  const mod = await variant.load()
  await mod.mount(root, {
    content,
    weightKb,
    reducedMotion: prefersReducedMotion(),
    setLang: applyLang
  })
}

boot()
