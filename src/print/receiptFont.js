import arabic400 from '@fontsource/noto-kufi-arabic/files/noto-kufi-arabic-arabic-400-normal.woff2?url'
import arabic700 from '@fontsource/noto-kufi-arabic/files/noto-kufi-arabic-arabic-700-normal.woff2?url'
import latin400 from '@fontsource/noto-kufi-arabic/files/noto-kufi-arabic-latin-400-normal.woff2?url'
import latin700 from '@fontsource/noto-kufi-arabic/files/noto-kufi-arabic-latin-700-normal.woff2?url'

/** Receipt font (Noto Kufi Arabic): wide, open letterforms; bundled locally so it also works offline. */
export const RECEIPT_FONT_FAMILY = "'Receipt Sans'"

const ARABIC_RANGE =
  'U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC'
const LATIN_RANGE =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'

const FACES = [
  { url: arabic400, weight: 400, range: ARABIC_RANGE },
  { url: arabic700, weight: 700, range: ARABIC_RANGE },
  { url: latin400, weight: 400, range: LATIN_RANGE },
  { url: latin700, weight: 700, range: LATIN_RANGE }
]

async function toDataUrl(url) {
  const blob = await (await fetch(url)).blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

let cssPromise = null

/** @font-face rules with the font files inlined, so the rasterized receipt can use them too. */
export function getReceiptFontCss() {
  if (!cssPromise) {
    cssPromise = Promise.all(
      FACES.map(async (face) => {
        const data = await toDataUrl(face.url)
        return (
          `@font-face{font-family:${RECEIPT_FONT_FAMILY};font-style:normal;font-weight:${face.weight};` +
          `src:url(${data}) format('woff2');unicode-range:${face.range};}`
        )
      })
    ).then((rules) => rules.join('\n'))
    cssPromise.catch(() => {
      cssPromise = null
    })
  }
  return cssPromise
}

let installed = false

/** Register the receipt font on the page (preview) once. */
export function installReceiptFont() {
  if (installed || typeof document === 'undefined') return
  installed = true
  getReceiptFontCss()
    .then((css) => {
      const style = document.createElement('style')
      style.setAttribute('data-receipt-font', '')
      style.textContent = css
      document.head.appendChild(style)
    })
    .catch((e) => {
      installed = false
      console.warn('Receipt font failed to load:', e)
    })
}
