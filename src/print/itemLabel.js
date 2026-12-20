import JsBarcode from 'jsbarcode'
import { canvasToRaster } from './escpos'
import { LABEL_OFFSET_STORAGE_KEY, LABEL_TEXT_SIZE_STORAGE_KEY, printLabelBytes } from './thermalPrinter'
import { isDollarCurrency } from '../constants/currency'

const DOTS_PER_MM = 8
export const LABEL_WIDTH_MM = 58
export const LABEL_HEIGHT_MM = 40
const LABEL_GAP_MM = 2
const LABEL_WIDTH = LABEL_WIDTH_MM * DOTS_PER_MM
const LABEL_HEIGHT = LABEL_HEIGHT_MM * DOTS_PER_MM
export const MAX_LABEL_COPIES = 100

/** The design is centered on the label with equal margins, then moved by the user's offset. */
const MARGIN_X = 54
const MARGIN_Y = 32
const CONTENT_LEFT = MARGIN_X
const CONTENT_RIGHT = LABEL_WIDTH - MARGIN_X
const CONTENT_TOP = MARGIN_Y
const CONTENT_BOTTOM = LABEL_HEIGHT - MARGIN_Y

/**
 * Where the XP-365B actually places the image on the sticker differs from the label origin, so the
 * printed bitmap is shifted by this many dots (8 dots = 1 mm; negative X = left, positive Y = down)
 * to land centered. Keep |offset| within the margins above or the shifted content gets clipped
 * (the printer ignores the TSPL SHIFT command, so the bitmap is the only way to move it).
 */
const PRINTER_OFFSET_X = -18
const PRINTER_OFFSET_Y = 2
const PRINT_THRESHOLD = 160

/** The user's offset moves the whole design in whole mm (positive X = right, positive Y = down). */
export const LABEL_OFFSET_STEP_MM = 1
const BARCODE_QUIET_ZONE = 16
const FONT_FAMILY = '"Segoe UI", Tahoma, Arial, sans-serif'
const NAME_MIN_SIZE = 12
const NAME_LINE_HEIGHT = 1.15
const NAME_BLOCK_GAP = 4
/** Names stay at least this many dots (~2.5 mm) when a roomier preset can be given up. */
const NAME_READABLE = 20

/**
 * Roomy first, then tighter barcode and price so a second price and an expiry line
 * can join the sticker without pushing the name below a readable size.
 * The first preset matches the original single-price label.
 */
const LABEL_PRESETS = [
  { bar: 72, barcodeFont: 24, price: 30, expiry: 20, nameSingle: 34, nameBoth: 28, footerGap: 10, priceGap: 4, expiryGap: 5, barcodeGap: 6 },
  { bar: 64, barcodeFont: 20, price: 26, expiry: 18, nameSingle: 30, nameBoth: 24, footerGap: 8, priceGap: 3, expiryGap: 4, barcodeGap: 5 },
  { bar: 58, barcodeFont: 18, price: 24, expiry: 17, nameSingle: 26, nameBoth: 22, footerGap: 6, priceGap: 2, expiryGap: 3, barcodeGap: 4 },
  { bar: 54, barcodeFont: 18, price: 22, expiry: 16, nameSingle: 24, nameBoth: 20, footerGap: 5, priceGap: 2, expiryGap: 3, barcodeGap: 3 }
]

/** Largest-first multipliers tried on the base price when the name leaves spare room. */
const PRICE_BOOSTS_SINGLE = [2, 1.85, 1.7, 1.55, 1.4, 1.25, 1.12]
const PRICE_BOOSTS_MULTI = [1.7, 1.55, 1.4, 1.25, 1.12]
/** The name may shrink to this fraction of its size when that lets the base price grow. */
const NAME_GIVE = 0.85

/** Text size as a percentage of the default name and price sizes. */
export const LABEL_TEXT_SIZE_DEFAULT = 100
export const LABEL_TEXT_SIZE_MIN = 60
export const LABEL_TEXT_SIZE_MAX = 150
export const LABEL_TEXT_SIZE_STEP = 10

const clampTextSize = (value) =>
  Math.min(LABEL_TEXT_SIZE_MAX, Math.max(LABEL_TEXT_SIZE_MIN, Math.round(Number(value)) || LABEL_TEXT_SIZE_DEFAULT))

export function getLabelTextSize() {
  return clampTextSize(localStorage.getItem(LABEL_TEXT_SIZE_STORAGE_KEY) ?? LABEL_TEXT_SIZE_DEFAULT)
}

export function saveLabelTextSize(value) {
  const size = clampTextSize(value)
  if (size === LABEL_TEXT_SIZE_DEFAULT) localStorage.removeItem(LABEL_TEXT_SIZE_STORAGE_KEY)
  else localStorage.setItem(LABEL_TEXT_SIZE_STORAGE_KEY, String(size))
}

export function formatLabelPriceParts(price, currency, rtl) {
  const num = Number(price)
  if (!Number.isFinite(num)) return null
  const dollar = isDollarCurrency(currency)
  return {
    amount: dollar ? num.toFixed(2) : Math.round(num).toLocaleString('en-US'),
    // Same in Arabic and English: the number first, then "$" or "L.L." on its right.
    word: dollar ? '$' : 'L.L.'
  }
}

export function formatLabelPrice(price, currency, rtl) {
  const parts = formatLabelPriceParts(price, currency, rtl)
  return parts ? `${parts.amount} ${parts.word}` : ''
}

/** Compact expiry line for the sticker. `iso` is `YYYY-MM-DD`. */
export function formatLabelExpiry(iso, rtl) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').slice(0, 10))
  if (!match) return ''
  const date = `${match[3]}/${match[2]}/${match[1]}`
  return rtl ? `صالح لغاية\u200E ${date}` : `EXP ${date}`
}

function arabicExpiryParts(text) {
  const match = /^صالح لغاية\u200E?\s+(\d{2}\/\d{2}\/\d{4})$/.exec(String(text))
  return match ? { word: 'صالح لغاية', date: match[1] } : null
}

function rtlRunWidth(ctx, text) {
  ctx.direction = 'rtl'
  ctx.textAlign = 'right'
  return ctx.measureText(text).width
}

function drawRtlText(ctx, text, left, width, midY) {
  ctx.direction = 'rtl'
  ctx.textAlign = 'right'
  ctx.fillText(text, left + width, midY)
}

function drawLtrText(ctx, text, left, midY) {
  ctx.direction = 'ltr'
  ctx.textAlign = 'left'
  ctx.fillText(text, left, midY)
}

/** Expiry pair, centered: the Arabic words on the right and the date to their left. */
function drawRtlPair(ctx, centerX, midY, ltrText, rtlText) {
  ctx.textBaseline = 'middle'
  ctx.direction = 'ltr'
  ctx.textAlign = 'left'
  const ltrWidth = ctx.measureText(ltrText).width
  const rtlWidth = rtlRunWidth(ctx, rtlText)
  const fontSize = parseFloat(ctx.font) || 16
  const gap = Math.max(6, Math.round(fontSize * 0.3))
  const left = Math.round(centerX - (ltrWidth + gap + rtlWidth) / 2)
  drawLtrText(ctx, ltrText, left, midY)
  drawRtlText(ctx, rtlText, left + ltrWidth + gap, rtlWidth, midY)
}

function fitPairSize(ctx, ltrText, rtlText, maxWidth, maxSize) {
  let size = maxSize
  for (; size > NAME_MIN_SIZE; size--) {
    ctx.font = `bold ${size}px ${FONT_FAMILY}`
    ctx.direction = 'ltr'
    ctx.textAlign = 'left'
    const ltrWidth = ctx.measureText(ltrText).width
    const rtlWidth = rtlRunWidth(ctx, rtlText)
    if (ltrWidth + rtlWidth + Math.max(6, Math.round(size * 0.3)) <= maxWidth) break
  }
  return size
}

/**
 * Center a line without relying on textAlign center. With direction rtl, Chromium
 * shifts that anchor, so Arabic names sit to one side of the barcode.
 */
function drawCenteredLine(ctx, text, centerX, midY, rtl) {
  ctx.textBaseline = 'middle'
  ctx.direction = rtl ? 'rtl' : 'ltr'
  ctx.textAlign = 'left'
  const metrics = ctx.measureText(text)
  const left = metrics.actualBoundingBoxLeft
  const right = metrics.actualBoundingBoxRight
  const anchor =
    Number.isFinite(left) && Number.isFinite(right)
      ? centerX - (right - left) / 2
      : centerX - metrics.width / 2
  ctx.fillText(text, anchor, midY)
}

/** A single word wider than the label is split by characters so nothing is ever cut off. */
function splitLongWord(ctx, word, maxWidth) {
  const parts = []
  let part = ''
  for (const char of word) {
    if (part && ctx.measureText(part + char).width > maxWidth) {
      parts.push(part)
      part = char
    } else {
      part += char
    }
  }
  if (part) parts.push(part)
  return parts
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines = []
  let line = ''
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate
      continue
    }
    if (line) lines.push(line)
    if (ctx.measureText(word).width <= maxWidth) {
      line = word
    } else {
      const parts = splitLongWord(ctx, word, maxWidth)
      line = parts.pop()
      lines.push(...parts)
    }
  }
  if (line) lines.push(line)
  return lines
}

/**
 * Largest common font size at which every name, wrapped to as many lines as needed, fits the box.
 * Names are never truncated; below the minimum size the text may overflow instead.
 */
function fitNames(ctx, names, maxWidth, maxHeight, maxSize) {
  let blocks = []
  for (let size = maxSize; size >= NAME_MIN_SIZE; size--) {
    ctx.font = `bold ${size}px ${FONT_FAMILY}`
    const lineHeight = Math.round(size * NAME_LINE_HEIGHT)
    blocks = names.map(({ text, rtl }) => {
      ctx.direction = rtl ? 'rtl' : 'ltr'
      return { rtl, size, lineHeight, lines: wrapLines(ctx, text, maxWidth) }
    })
    const height =
      blocks.reduce((sum, b) => sum + b.lineHeight * b.lines.length, 0) + NAME_BLOCK_GAP * (blocks.length - 1)
    if (height <= maxHeight) break
  }
  return blocks
}

/** Widest whole-dot module that fits, so every bar is an exact number of print dots. */
function renderBarcode(value, barHeight, fontSize) {
  const maxWidth = CONTENT_RIGHT - CONTENT_LEFT - BARCODE_QUIET_ZONE * 2
  let canvas = null
  for (const moduleWidth of [3, 2, 1]) {
    canvas = document.createElement('canvas')
    JsBarcode(canvas, value, {
      format: 'CODE128',
      width: moduleWidth,
      height: barHeight,
      displayValue: true,
      font: 'Arial',
      fontOptions: 'bold',
      fontSize,
      textMargin: 2,
      margin: 0,
      background: '#ffffff',
      lineColor: '#000000'
    })
    if (canvas.width <= maxWidth) break
  }
  return canvas
}

/** Largest size up to `maxSize` at which the single-line text fits the width. */
function fitLine(ctx, text, maxWidth, maxSize) {
  let size = maxSize
  for (; size > NAME_MIN_SIZE; size--) {
    ctx.font = `bold ${size}px ${FONT_FAMILY}`
    if (ctx.measureText(text).width <= maxWidth) break
  }
  ctx.font = `bold ${size}px ${FONT_FAMILY}`
  return size
}

function priceList(price, prices) {
  const fromList = (Array.isArray(prices) ? prices : [])
    .map((line) => String(line ?? '').trim())
    .filter(Boolean)
  if (fromList.length) return fromList
  const single = String(price ?? '').trim()
  return single ? [single] : []
}

/**
 * Draw the label at printer resolution (1 canvas px = 1 dot at 203 dpi). Names, prices, an
 * optional expiry line and the barcode form one block centered on the label. A tighter preset
 * is used when a second price or an expiry date would otherwise shrink the name too far.
 * @param {{ names: { text: string, rtl: boolean }[], barcode: string, price?: string, prices?: string[], expiry?: string, textSize?: number }} content
 *   `textSize` is a percentage of the default text size. `prices` prints one line per entry;
 *   `price` is the single-line form used by the test label.
 * @returns {{ canvas: HTMLCanvasElement, namesShrunk: boolean }} `namesShrunk` when the names had
 *   to go below the requested size, so a larger text size would not change them.
 */
function renderItemLabel({ names, barcode, price, prices, pricesRtl = false, expiry, expiryRtl = false, textSize = getLabelTextSize() }) {
  const canvas = document.createElement('canvas')
  canvas.width = LABEL_WIDTH
  canvas.height = LABEL_HEIGHT
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, LABEL_WIDTH, LABEL_HEIGHT)
  ctx.fillStyle = '#000000'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const centerX = (CONTENT_LEFT + CONTENT_RIGHT) / 2
  const contentWidth = CONTENT_RIGHT - CONTENT_LEFT
  const contentHeight = CONTENT_BOTTOM - CONTENT_TOP
  const scale = clampTextSize(textSize) / 100
  const visibleNames = names.map((n) => ({ ...n, text: n.text.trim() })).filter((n) => n.text)
  const lines = priceList(price, prices)
  const expiryText = String(expiry ?? '').trim()

  /** Lays the label out for one preset; `boost` enlarges the first (base) price line only. */
  const compose = (preset, barcodeCanvas, boost = 1) => {
    const nameMax = Math.max(NAME_MIN_SIZE, Math.round((visibleNames.length > 1 ? preset.nameBoth : preset.nameSingle) * scale))
    const priceMax = Math.max(NAME_MIN_SIZE, Math.round(preset.price * scale))
    // The boost is measured from the roomiest preset, so a tighter preset (chosen for a long name
    // or an expiry line) does not shrink the base price along with it.
    const basePriceMax = Math.max(priceMax, Math.round(LABEL_PRESETS[0].price * scale * boost))
    const expiryMax = Math.max(NAME_MIN_SIZE, Math.round(preset.expiry * scale))
    ctx.direction = 'ltr'
    const priceLines = lines.map((text, index) => {
      const max = index === 0 ? basePriceMax : priceMax
      return { text, size: fitLine(ctx, text, contentWidth, max) }
    })
    const arabicExpiry = expiryRtl ? arabicExpiryParts(expiryText) : null
    const expiryLine = !expiryText
      ? null
      : arabicExpiry
        ? { ...arabicExpiry, size: fitPairSize(ctx, arabicExpiry.date, arabicExpiry.word, contentWidth, expiryMax), rtl: true }
        : { text: expiryText, size: fitLine(ctx, expiryText, contentWidth, expiryMax), rtl: false }
    const pricesHeight = priceLines.reduce((sum, line, index) => sum + line.size + (index ? preset.priceGap : 0), 0)
    const expiryGap = expiryLine && priceLines.length ? preset.expiryGap : 0
    const barcodeGap = priceLines.length || expiryLine ? preset.barcodeGap : 0
    const footerHeight =
      pricesHeight +
      (expiryLine ? expiryGap + expiryLine.size : 0) +
      barcodeGap +
      barcodeCanvas.height
    const blocks = fitNames(
      ctx,
      visibleNames,
      contentWidth,
      Math.max(0, contentHeight - footerHeight - (visibleNames.length ? preset.footerGap : 0)),
      nameMax
    )
    const namesHeight = blocks.length
      ? blocks.reduce((sum, block) => sum + block.lineHeight * block.lines.length, 0) +
        NAME_BLOCK_GAP * (blocks.length - 1) +
        preset.footerGap
      : 0
    const nameSize = blocks.length ? Math.min(...blocks.map((block) => block.size)) : nameMax
    const fits = namesHeight + footerHeight <= contentHeight && nameSize >= Math.min(NAME_READABLE, nameMax)
    return { barcodeCanvas, priceLines, expiryLine, blocks, namesHeight, footerHeight, nameMax, nameSize, preset, fits }
  }

  let chosen = null
  for (let i = 0; i < LABEL_PRESETS.length; i++) {
    const preset = LABEL_PRESETS[i]
    const barcodeFont = Math.max(16, Math.round(preset.barcodeFont * Math.min(scale, 1)))
    chosen = compose(preset, renderBarcode(barcode, preset.bar, barcodeFont))
    if (chosen.fits || i === LABEL_PRESETS.length - 1) break
  }

  // The base price grows into whatever room the name leaves (more when it is the only price, and
  // with an expiry line too). A name that is already small gives up at most NAME_GIVE of its size
  // (never below the readable minimum) so the price can be bigger; a short name gives up nothing.
  if (chosen.fits && lines.length) {
    const boosts = lines.length === 1 ? PRICE_BOOSTS_SINGLE : PRICE_BOOSTS_MULTI
    const minNameSize = Math.min(chosen.nameSize, Math.max(NAME_READABLE, Math.round(chosen.nameSize * NAME_GIVE)))
    for (const boost of boosts) {
      const grown = compose(chosen.preset, chosen.barcodeCanvas, boost)
      if (grown.fits && grown.nameSize >= minNameSize && grown.priceLines[0].size > chosen.priceLines[0].size) {
        chosen = grown
        break
      }
    }
  }

  const { barcodeCanvas, priceLines, expiryLine, blocks, namesHeight, footerHeight, nameMax, preset } = chosen
  let y = CONTENT_TOP + Math.max(0, (contentHeight - namesHeight - footerHeight) / 2)
  for (const block of blocks) {
    ctx.font = `bold ${block.size}px ${FONT_FAMILY}`
    for (const line of block.lines) {
      drawCenteredLine(ctx, line, centerX, y + block.lineHeight / 2, block.rtl)
      y += block.lineHeight
    }
    y += NAME_BLOCK_GAP
  }
  if (blocks.length) y += preset.footerGap - NAME_BLOCK_GAP

  priceLines.forEach((line, index) => {
    if (index) y += preset.priceGap
    ctx.font = `bold ${line.size}px ${FONT_FAMILY}`
    ctx.direction = 'ltr'
    ctx.textAlign = 'center'
    ctx.fillText(line.text, centerX, y + line.size / 2)
    y += line.size
  })
  if (expiryLine) {
    if (priceLines.length) y += preset.expiryGap
    ctx.font = `bold ${expiryLine.size}px ${FONT_FAMILY}`
    if (expiryLine.rtl) drawRtlPair(ctx, centerX, y + expiryLine.size / 2, expiryLine.date, expiryLine.word)
    else {
      ctx.direction = 'ltr'
      ctx.textAlign = 'center'
      ctx.fillText(expiryLine.text, centerX, y + expiryLine.size / 2)
    }
    y += expiryLine.size
  }
  if (priceLines.length || expiryLine) y += preset.barcodeGap
  ctx.drawImage(barcodeCanvas, Math.floor(centerX - barcodeCanvas.width / 2), Math.round(y))

  return { canvas, namesShrunk: blocks.some((block) => block.size < nameMax) }
}

export function getLabelOffset() {
  try {
    const saved = JSON.parse(localStorage.getItem(LABEL_OFFSET_STORAGE_KEY))
    return { x: Math.round(Number(saved?.x) || 0), y: Math.round(Number(saved?.y) || 0) }
  } catch {
    return { x: 0, y: 0 }
  }
}

export function saveLabelOffset(offset) {
  if (!offset.x && !offset.y) localStorage.removeItem(LABEL_OFFSET_STORAGE_KEY)
  else localStorage.setItem(LABEL_OFFSET_STORAGE_KEY, JSON.stringify({ x: offset.x, y: offset.y }))
}

function inkBounds(canvas) {
  const { width, height } = canvas
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height)
  let left = width
  let right = -1
  let top = height
  let bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4] >= PRINT_THRESHOLD) continue
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      bottom = y
    }
  }
  return right < 0 ? null : { left, right, top, bottom }
}

/**
 * Offsets (whole mm) the design can move by while every dark dot stays on the label and inside
 * the printed bitmap once the printer offset is applied, so nothing is ever clipped.
 */
function offsetRange(canvas) {
  const ink = inkBounds(canvas)
  if (!ink) return { minX: 0, maxX: 0, minY: 0, maxY: 0 }
  const lowX = Math.max(0, -PRINTER_OFFSET_X)
  const highX = Math.min(LABEL_WIDTH, LABEL_WIDTH - PRINTER_OFFSET_X) - 1
  const lowY = Math.max(0, -PRINTER_OFFSET_Y)
  const highY = Math.min(LABEL_HEIGHT, LABEL_HEIGHT - PRINTER_OFFSET_Y) - 1
  return {
    minX: Math.min(0, Math.ceil((lowX - ink.left) / DOTS_PER_MM)),
    maxX: Math.max(0, Math.floor((highX - ink.right) / DOTS_PER_MM)),
    minY: Math.min(0, Math.ceil((lowY - ink.top) / DOTS_PER_MM)),
    maxY: Math.max(0, Math.floor((highY - ink.bottom) / DOTS_PER_MM))
  }
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

function shiftCanvas(source, dx, dy) {
  if (!dx && !dy) return source
  const canvas = document.createElement('canvas')
  canvas.width = LABEL_WIDTH
  canvas.height = LABEL_HEIGHT
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, LABEL_WIDTH, LABEL_HEIGHT)
  ctx.drawImage(source, dx, dy)
  return canvas
}

/**
 * The label as it lands on the sticker after the user's nudge. The requested offset is clamped to
 * what this content allows; `offset` is the one actually applied and `range` its limits.
 */
export function layoutItemLabel(content, requested = getLabelOffset()) {
  const { canvas: base, namesShrunk } = renderItemLabel(content)
  const range = offsetRange(base)
  const offset = {
    x: clamp(Math.round(requested.x) || 0, range.minX, range.maxX),
    y: clamp(Math.round(requested.y) || 0, range.minY, range.maxY)
  }
  return { canvas: shiftCanvas(base, offset.x * DOTS_PER_MM, offset.y * DOTS_PER_MM), offset, range, namesShrunk }
}

const ascii = (text) => new TextEncoder().encode(text)

/** TSPL job for a gap-sensed label roll; TSPL bitmaps use 0 for a printed (black) dot. */
export function buildLabelJob(canvas, copies = 1) {
  const { widthBytes, height, bits } = canvasToRaster(shiftCanvas(canvas, PRINTER_OFFSET_X, PRINTER_OFFSET_Y), {
    width: LABEL_WIDTH,
    threshold: PRINT_THRESHOLD
  })
  const inverted = bits.map((b) => ~b & 0xff)
  const header = ascii(
    [
      // Ends any partial command left in the parser (e.g. receipt bytes sent while in label mode).
      '',
      `SIZE ${LABEL_WIDTH_MM} mm,${LABEL_HEIGHT_MM} mm`,
      `GAP ${LABEL_GAP_MM} mm,0 mm`,
      'DIRECTION 1,0',
      'REFERENCE 0,0',
      'CLS',
      `BITMAP 0,0,${widthBytes},${height},0,`
    ].join('\r\n')
  )
  const footer = ascii(`\r\nPRINT ${Math.max(1, Math.min(MAX_LABEL_COPIES, Math.floor(copies)))},1\r\n`)
  const job = new Uint8Array(header.length + inverted.length + footer.length)
  job.set(header, 0)
  job.set(inverted, header.length)
  job.set(footer, header.length + inverted.length)
  return job
}

export function printItemLabel(content, copies, offset = getLabelOffset()) {
  return printLabelBytes(buildLabelJob(layoutItemLabel(content, offset).canvas, copies))
}

/** Feeds a few labels so the printer measures the label length and gap of the loaded roll. */
export function calibrateLabelPrinter() {
  return printLabelBytes(
    ascii(['', `SIZE ${LABEL_WIDTH_MM} mm,${LABEL_HEIGHT_MM} mm`, `GAP ${LABEL_GAP_MM} mm,0 mm`, 'GAPDETECT', ''].join('\r\n'))
  )
}
