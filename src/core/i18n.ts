import type { Content, Lang } from '../content/schema'
import { en } from '../content/en'
import { ru } from '../content/ru'

const table: Record<Lang, Content> = { en, ru }
const key = 'lang'

export function initialLang(): Lang {
  const param = new URLSearchParams(location.search).get('lang')
  if (param === 'en' || param === 'ru') return param
  const saved = localStorage.getItem(key)
  if (saved === 'en' || saved === 'ru') return saved
  return navigator.language.toLowerCase().startsWith('ru') ? 'ru' : 'en'
}

export function contentFor(lang: Lang): Content {
  return table[lang]
}

export function applyLang(lang: Lang): Content {
  const c = table[lang]
  localStorage.setItem(key, lang)
  document.documentElement.lang = lang
  document.title = c.meta.title
  document.querySelector('meta[name="description"]')?.setAttribute('content', c.meta.description)
  return c
}
