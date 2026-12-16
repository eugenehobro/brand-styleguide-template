// Builds index.html from page.src.html, pulling markup straight out of @brinc/ui
// so nothing the package ships is retyped by hand.
//
//   <!--include:header-->               → partials/header.html
//   <!--snippet:Footer#0-->          → variant 0 of dist/snippets/Footer.html, verbatim
//   <!--svg:arrow-right-small-->        → dist/svg/arrow-right-small.svg
//   <!--svg:arrow-right-small|cls-->    → the same, with class="cls" on the <svg>
//
// Run from anywhere:  node "prototypes/BRINC Homepage (brinc-ui)/build.mjs"

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const pkg = join(here, '..', '..', 'node_modules', '@brinc', 'ui', 'dist')

function snippet(name, index) {
  const text = readFileSync(join(pkg, 'snippets', `${name}.html`), 'utf8')
  // Each variant sits under its own <!-- comment -->.
  const blocks = text.split(/^<!--.*?-->\s*$/m).map((b) => b.trim()).filter(Boolean)
  if (!blocks[index]) throw new Error(`${name}.html has no variant #${index}`)
  return blocks[index]
}

function svg(name, cls) {
  let text = readFileSync(join(pkg, 'svg', `${name}.svg`), 'utf8').trim()
  if (cls) text = text.replace('<svg ', `<svg class="${cls}" `)
  return text
}

const src = readFileSync(join(here, 'page.src.html'), 'utf8')
const out = src
  // <!--include:header--> → partials/header.html (itself using the markers below)
  .replace(/<!--include:([a-z-]+)-->/g, (_, n) => readFileSync(join(here, 'partials', `${n}.html`), 'utf8').trim())
  .replace(/<!--snippet:([A-Za-z]+)#(\d+)-->/g, (_, n, i) => snippet(n, Number(i)))
  .replace(/<!--svg:([a-z0-9-]+)(?:\|([^>]*?))?-->/g, (_, n, c) => svg(n, c))

writeFileSync(join(here, 'index.html'), out)
console.log('wrote index.html')
