import { kanji, links, type Content } from '../../content/schema'
import { glyphs } from './glyphs'

type Child = Node | string | null | undefined | false

export function h(tag: string, attrs: Record<string, string | undefined> = {}, ...kids: Child[]): HTMLElement {
  const el = document.createElement(tag)
  for (const k in attrs) {
    const v = attrs[k]
    if (v !== undefined) el.setAttribute(k, v)
  }
  for (const c of kids) if (c) el.append(c)
  return el
}

const svgNs = 'http://www.w3.org/2000/svg'

export function glyph(ch: string, cls: string): SVGSVGElement {
  const g = glyphs[ch]
  const svg = document.createElementNS(svgNs, 'svg')
  svg.setAttribute('viewBox', g.box)
  svg.setAttribute('class', cls)
  svg.setAttribute('aria-hidden', 'true')
  svg.dataset.glyph = ch
  svg.innerHTML = `<path d="${g.d}"/>`
  return svg
}

export function seal(size: string, cls = ''): SVGSVGElement {
  const svg = document.createElementNS(svgNs, 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('class', `seal ${cls}`)
  svg.setAttribute('width', size)
  svg.setAttribute('height', size)
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = `
    <g filter="url(#seal-rough)">
      <rect x="7" y="7" width="86" height="86" rx="9" fill="currentColor"/>
      <rect x="15" y="15" width="70" height="70" rx="4" fill="none" stroke="var(--paper)" stroke-width="3"/>
      <text x="50" y="47" text-anchor="middle" class="seal-t">ch</text>
      <text x="50" y="76" text-anchor="middle" class="seal-t">uh</text>
    </g>`
  return svg
}

export function defs(): SVGSVGElement {
  const svg = document.createElementNS(svgNs, 'svg')
  svg.setAttribute('width', '0')
  svg.setAttribute('height', '0')
  svg.setAttribute('aria-hidden', 'true')
  svg.style.position = 'absolute'
  svg.innerHTML = `
    <defs>
      <filter id="seal-rough" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="7" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="3" seed="2" result="m"/>
        <feColorMatrix in="m" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.7 1.75" result="mask"/>
        <feComposite in="d" in2="mask" operator="in"/>
      </filter>
      <filter id="brush-v" x="-200%" width="500%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9 0.03" numOctaves="2" seed="9" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="brush">
        <feTurbulence type="fractalNoise" baseFrequency="0.04 0.9" numOctaves="2" seed="4" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </defs>`
  return svg
}

export function arrow(dir: 'right' | 'out' | 'up'): SVGSVGElement {
  const svg = document.createElementNS(svgNs, 'svg')
  svg.setAttribute('viewBox', '0 0 16 16')
  svg.setAttribute('class', `arrow arrow-${dir}`)
  svg.setAttribute('aria-hidden', 'true')
  const d = dir === 'right' ? 'M2 8h11M9 4l4 4-4 4' : dir === 'out' ? 'M4 12L12 4M6 4h6v6' : 'M8 14V3M4 7l4-4 4 4'
  svg.innerHTML = `<path d="${d}"/>`
  return svg
}

function brushBar(): SVGSVGElement {
  const svg = document.createElementNS(svgNs, 'svg')
  svg.setAttribute('viewBox', '0 0 12 400')
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('class', 'brushbar')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = `<path class="track" d="M6 2 C 5 100, 7 200, 6 300 S 5 380, 6 398" pathLength="1"/><path class="ink" d="M6 2 C 5 100, 7 200, 6 300 S 5 380, 6 398" pathLength="1"/>`
  return svg
}

function stroke(): SVGSVGElement {
  const svg = document.createElementNS(svgNs, 'svg')
  svg.setAttribute('viewBox', '0 0 400 12')
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('class', 'stroke')
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = `<path d="M2 7 C 80 3, 160 9, 240 6 S 360 4, 398 6" pathLength="1" filter="url(#brush)"/>`
  return svg
}

function sectionHead(id: string, idx: number, label: string, title: string): HTMLElement {
  return h('header', { class: 'sec-head' },
    h('div', { class: 'sec-mark', 'aria-hidden': 'true' },
      glyph(kanji[idx], 'kanji'),
      h('span', { class: 'vlabel' }, label)
    ),
    h('div', { class: 'sec-titles' },
      h('p', { class: 'eyebrow reveal' }, `0${idx + 1} — ${label}`),
      h('h2', { class: 'sec-title reveal', id: `${id}-title` }, ...splitTitle(title))
    )
  )
}

function splitTitle(t: string): Node[] {
  const out: Node[] = []
  t.split(' ').forEach((w, i, arr) => {
    out.push(h('span', { class: 'w', style: `--i:${i}` }, w))
    if (i < arr.length - 1) out.push(document.createTextNode(' '))
  })
  return out
}

function entries(list: { title: string; text: string }[], cls: string): HTMLElement {
  return h('div', { class: `grid ${cls}` }, ...list.map((e, i) =>
    h('article', { class: 'item reveal', style: `--i:${i}`, 'data-ink': '' },
      stroke(),
      h('span', { class: 'num' }, String(i + 1).padStart(2, '0')),
      h('h3', {}, e.title),
      h('p', {}, e.text)
    )
  ))
}

const roman = ['i', 'ii', 'iii', 'iv', 'v', 'vi']

export interface View {
  root: HTMLElement
  hero: HTMLElement
  progress: HTMLElement
  heroWords: HTMLElement[]
  sections: HTMLElement[]
  langButtons: HTMLButtonElement[]
}

export function render(c: Content, weightKb: number, variantName: string): View {
  const hero = h('section', { class: 'hero', id: 'top' },
    h('p', { class: 'eyebrow hero-eyebrow' }, c.hero.eyebrow),
    h('h1', { class: 'hero-title' }, ...c.hero.title.flatMap((w, i) => {
      const span = h('span', { class: `hw${i === c.hero.accent ? ' accent' : ''}`, style: `--i:${i}` }, w)
      return [span, document.createTextNode(' ')]
    })),
    h('div', { class: 'hero-foot' },
      h('p', { class: 'lead' }, c.hero.lead),
      h('div', { class: 'cta' },
        h('a', { class: 'btn primary', href: '#contact', 'data-ink': '' }, c.hero.primary, arrow('right')),
        h('a', { class: 'btn ghost', href: links[2].href, target: '_blank', rel: 'noopener', 'data-ink': '' }, c.hero.secondary, arrow('out'))
      )
    ),
    h('div', { class: 'hero-seal' }, seal('100%')),
    h('p', { class: 'hint' }, h('span', { class: 'hint-dot' }), c.hero.hint),
    h('a', { class: 'scroll-cue', href: '#what' }, h('span', {}, c.hero.scroll), h('i', {}))
  )

  const what = h('section', { class: 'sec', id: 'what', 'aria-labelledby': 'what-title' },
    sectionHead('what', 0, c.what.label, c.what.title),
    entries(c.what.items, 'three')
  )

  const how = h('section', { class: 'sec', id: 'how', 'aria-labelledby': 'how-title' },
    sectionHead('how', 1, c.how.label, c.how.title),
    entries(c.how.items, 'two')
  )

  const stack = h('section', { class: 'sec', id: 'stack', 'aria-labelledby': 'stack-title' },
    sectionHead('stack', 2, c.stack.label, c.stack.title),
    h('div', { class: 'stack' }, ...c.stack.groups.map((g, gi) =>
      h('div', { class: 'stack-group reveal', style: `--i:${gi}` },
        h('p', { class: 'eyebrow' }, g.name),
        h('p', { class: 'stack-words' }, ...g.items.flatMap((it, i) => [
          h('span', { class: 'sw-wrap' },
            h('span', { class: 'sw', 'data-ink': 'soft', style: `--i:${i}` }, it),
            i < g.items.length - 1 ? h('span', { class: 'sep', 'aria-hidden': 'true' }, '·') : null
          ),
          i < g.items.length - 1 ? ' ' : null
        ]))
      )
    )),
    h('blockquote', { class: 'note reveal' }, c.stack.note)
  )

  const together = h('section', { class: 'sec', id: 'together', 'aria-labelledby': 'together-title' },
    sectionHead('together', 3, c.together.label, c.together.title),
    h('ol', { class: 'steps' }, ...c.together.steps.map((s, i) =>
      h('li', { class: 'step reveal', style: `--i:${i}`, 'data-ink': '' },
        h('span', { class: 'roman' }, `${roman[i]}.`),
        h('h3', {}, s.title),
        h('p', {}, s.text)
      )
    ))
  )

  const contact = h('section', { class: 'sec contact', id: 'contact', 'aria-labelledby': 'contact-title' },
    sectionHead('contact', 4, c.contact.label, c.contact.title),
    h('div', { class: 'contact-body' },
      h('p', { class: 'lead reveal' }, c.contact.lead),
      h('ul', { class: 'links' }, ...links.map((l, i) =>
        h('li', { class: 'reveal', style: `--i:${i}` },
          h('a', { href: l.href, target: l.id === 'email' ? undefined : '_blank', rel: 'noopener', 'data-ink': 'red', 'data-copy': l.id === 'email' ? l.value : undefined },
            h('span', { class: 'l-label' }, l.label),
            h('span', { class: 'l-value' }, l.value),
            arrow('out')
          )
        )
      )),
      h('p', { class: 'eyebrow reveal meta' }, c.contact.meta),
      h('button', { class: 'contact-seal reveal', type: 'button', 'aria-label': c.contact.seal, 'data-seal': '' }, seal('100%'))
    )
  )

  const year = new Date().getFullYear()
  const footer = h('footer', { class: 'foot' },
    h('span', {}, `© ${year} chuh`),
    h('span', {}, c.footer.made),
    weightKb ? h('span', {}, c.footer.weight.replace('{kb}', String(weightKb))) : null,
    h('span', {}, `${c.footer.variant}: ${variantName}`),
    h('a', { href: '#top', class: 'to-top' }, c.footer.top, arrow('up'))
  )

  const langButtons = (['en', 'ru'] as const).map(l => {
    const b = h('button', { type: 'button', class: `lang-b${l === c.lang ? ' on' : ''}`, 'data-lang': l, 'aria-pressed': String(l === c.lang) }, l) as HTMLButtonElement
    return b
  })

  const nav = h('nav', { class: 'top', 'aria-label': c.nav.label },
    h('a', { class: 'brand', href: '#top', 'aria-label': 'chuh' }, seal('26px', 'mini'), h('span', {}, 'chuh')),
    h('div', { class: 'nav-links' },
      ...(['what', 'how', 'stack', 'together', 'contact'] as const).map((k, i) =>
        h('a', { href: `#${k}`, 'data-ink': 'soft' }, glyph(kanji[i], 'nk'), c.nav[k])
      )
    ),
    h('div', { class: 'lang', role: 'group', 'aria-label': 'language' }, langButtons[0], h('span', { class: 'slash' }, '/'), langButtons[1])
  )

  const main = h('main', {}, hero, what, how, stack, together, contact)
  const progress = h('div', { class: 'progress', 'aria-hidden': 'true' }, brushBar())
  const root = h('div', { class: 'ink-root' }, nav, main, footer, progress)

  return {
    root,
    hero,
    progress,
    heroWords: Array.from(hero.querySelectorAll<HTMLElement>('.hw')),
    sections: [what, how, stack, together, contact],
    langButtons
  }
}

