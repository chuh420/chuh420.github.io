# site

personal résumé site. one set of text in `src/content`, several visual variants on top of it. the first variant, `ink`, runs a fluid simulation on the GPU: ink spreads over warm paper, the cursor stirs it, headings and kanji form out of ink as you scroll.

## run

```sh
npm install
npm run dev       # dev server
npm run build     # type check, bundle to dist/, write the page weight into index.html
npm run preview   # serve dist/
```

## layout

- `src/content/` holds the text in English (`en.ts`) and Russian (`ru.ts`) plus the shared links. edit these files to change what the site says.
- `src/core/` holds the variant registry, language switching, WebGL2 helpers and motion utilities.
- `src/variants/ink/` holds the first variant:
  - `fluid.ts`: stable-fluids simulation (advection, vorticity, pressure solve), scroll coupling, ink stamps and the adaptive quality tiers
  - `shaders.ts`: the simulation passes, procedural paper and the sumi-e display shader
  - `view.ts`: the DOM
  - `mask.ts`: turns text and glyphs into ink masks
  - `glyphs.ts`: brush kanji outlines taken from Yuji Boku (SIL OFL)
- `scripts/weight.mjs` adds up the gzipped size of what a first visit loads.

## variants

`?v=<id>` picks a variant, and `?lang=en|ru` forces a language. to add a variant, create `src/variants/<id>/index.ts` that exports `mount(root, ctx)` and register it in `src/core/variants.ts`.

## behaviour

- with `prefers-reduced-motion`, the variant draws one settled frame and runs no animation loop.
- without WebGL2 or half-float render targets, the variant falls back to a static paper background.
- the simulation drops to a lower quality tier when the median frame time goes over 24 ms.
- text stays readable over any amount of ink. `mask.ts` builds a page-sized shield from the text layout: line boxes for small text, letter shapes for large headings. the display shader thins ink under it. the shield rebuilds after layout changes and when scrolling stops.
- scrolling moves the ink with the page, stirs the fluid along the edges and flicks drops of ink when you scroll fast. it also drives the parallax, skew and drift in CSS through `--hp`, `--p` and `--sv`.
- the whole site uses one typeface, Noto Serif JP (latin and cyrillic subsets only), with brush kanji from Yuji Boku as SVG.
