export type Lang = 'en' | 'ru'

export interface Entry {
  title: string
  text: string
}

export interface Section {
  label: string
  title: string
}

export interface Content {
  lang: Lang
  meta: { title: string; description: string }
  nav: { label: string; what: string; how: string; stack: string; together: string; contact: string }
  hero: {
    eyebrow: string
    title: string[]
    accent: number
    lead: string
    primary: string
    secondary: string
    hint: string
    scroll: string
  }
  what: Section & { items: Entry[] }
  how: Section & { items: Entry[] }
  stack: Section & { note: string; groups: { name: string; items: string[] }[] }
  together: Section & { steps: Entry[] }
  contact: Section & { lead: string; meta: string; copied: string; seal: string }
  footer: { made: string; weight: string; variant: string; top: string }
}

export interface Link {
  id: string
  label: string
  value: string
  href: string
}

export const links: Link[] = [
  { id: 'telegram', label: 'telegram', value: '@chuhchuh21', href: 'https://t.me/chuhchuh21' },
  { id: 'email', label: 'email', value: 'chuhchuh420@pm.me', href: 'mailto:chuhchuh420@pm.me' },
  { id: 'github', label: 'github', value: 'chuh420', href: 'https://github.com/chuh420' }
]

export const kanji = ['一', '二', '三', '四', '五']
