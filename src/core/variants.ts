import type { Content, Lang } from '../content/schema'

export interface VariantContext {
  content: Content
  weightKb: number
  reducedMotion: boolean
  setLang(lang: Lang): Content
}

export interface VariantHandle {
  destroy(): void
}

export interface VariantModule {
  mount(root: HTMLElement, ctx: VariantContext): Promise<VariantHandle>
}

export interface VariantInfo {
  id: string
  name: string
  load(): Promise<VariantModule>
}

export const variants: VariantInfo[] = [
  { id: 'ink', name: '墨 ink', load: () => import('../variants/ink/index') }
]

export function pickVariant(): VariantInfo {
  const id = new URLSearchParams(location.search).get('v')
  return variants.find(v => v.id === id) ?? variants[0]
}
