<template>
  <div
    class="thermal-receipt"
    :class="{ 'thermal-receipt--rtl': isRtl }"
    :style="{ width: `${paperWidthMm}mm`, fontSize: `${fontSizePx}px` }"
    :dir="isRtl ? 'rtl' : 'ltr'"
  >
    <template v-for="block in enabledBlocks" :key="block.id">
      <!-- HEADER -->
      <div v-if="block.type === 'HEADER'" class="block block-header">
        <div class="shop-name">{{ headerName(block) }}</div>
        <div v-if="headerAddress(block)" class="shop-line">{{ headerAddress(block) }}</div>
        <div v-if="block.props?.phone" class="shop-line">{{ block.props.phone }}</div>
      </div>

      <!-- META -->
      <div v-else-if="block.type === 'META'" class="block block-meta">
        <div class="meta-row">
          <span>{{ tr('date') }}</span>
          <span>{{ formatDate(details?.receiptDate) }}</span>
        </div>
        <div class="meta-row">
          <span>{{ tr('time') }}</span>
          <span>{{ formatTime(details?.receiptTime) }}</span>
        </div>
        <div class="meta-row">
          <span>{{ tr('customerName') }}</span>
          <span>{{ details?.customerName || tr('walkInCustomer') }}</span>
        </div>
        <div class="meta-row">
          <span>{{ tr('employeeName') }}</span>
          <span>{{ details?.employeeName || '—' }}</span>
        </div>
      </div>

      <!-- ITEMS -->
      <div v-else-if="block.type === 'ITEMS'" class="block block-items" :style="itemsStyle(block)">
        <div class="items-grid items-head">
          <span>{{ tr('name') }}</span>
          <span class="col-qty">{{ tr('qty') }}</span>
          <span class="col-amt">{{ tr('subtotal') }}</span>
        </div>
        <div v-for="(row, idx) in items" :key="`${row.itemId}-${idx}`" class="items-grid item-row">
          <div class="item-name-cell">
            <div class="item-name">{{ itemName(row) }}</div>
            <div v-if="itemExtras(block, row).length" class="item-extras">
              <span
                v-for="extra in itemExtras(block, row)"
                :key="extra.key"
                class="item-extra"
                :class="{ 'item-extra--bold': extra.bold }"
              >
                {{ extra.label }}: <span class="amt">{{ extra.value }}</span>
              </span>
            </div>
          </div>
          <span class="col-qty">×{{ row.quantity ?? 0 }}</span>
          <span class="col-amt amt">{{ money(row.subTotal) }}</span>
        </div>
        <div v-if="!items.length" class="empty-items">{{ tr('noReceiptItems') }}</div>
      </div>

      <!-- TOTALS -->
      <div v-else-if="block.type === 'TOTALS'" class="block block-totals">
        <table class="sum-box">
          <tbody>
            <tr v-if="showSumRow(block, 'subtotal')">
              <td
                v-for="cell in sumCells(block, 'subtotal')"
                :key="cell.kind"
                :class="cell.class"
                :dir="cell.dir"
              >{{ cell.text }}</td>
            </tr>
            <tr v-if="showSumRow(block, 'discount')">
              <td
                v-for="cell in sumCells(block, 'discount')"
                :key="cell.kind"
                :class="cell.class"
                :dir="cell.dir"
              >{{ cell.text }}</td>
            </tr>
            <tr class="sum-box__grand">
              <td
                v-for="cell in spanCells(block, 'grand')"
                :key="cell.kind"
                :class="cell.class"
                :colspan="cell.colspan"
                :dir="cell.dir"
              >{{ cell.text }}</td>
            </tr>
            <tr v-if="altCurrency(block) != null" class="sum-box__alt">
              <td
                v-for="cell in spanCells(block, 'alt')"
                :key="cell.kind"
                :class="cell.class"
                :colspan="cell.colspan"
                :dir="cell.dir"
              >{{ cell.text }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- CUSTOM_TEXT -->
      <div v-else-if="block.type === 'CUSTOM_TEXT'" class="block block-custom">
        <p v-if="customText(block)" class="custom-text">{{ customText(block) }}</p>
      </div>

      <!-- FOOTER -->
      <div v-else-if="block.type === 'FOOTER'" class="block block-footer">
        <div class="dashed" />
        <p class="footer-text">{{ footerText(block) }}</p>
      </div>

      <!-- Receipt id as CODE128. Hyphens are omitted so the bars stay one printer-dot wide on 80mm. -->
      <div v-else-if="block.type === 'BARCODE'" class="block block-barcode">
        <canvas
          v-if="receiptBarcodeValue"
          :ref="(el) => drawReceiptBarcode(el, receiptBarcodeValue)"
          class="receipt-barcode-canvas"
        />
        <div v-if="receiptBarcodeValue" class="receipt-barcode-text" dir="ltr">{{ receiptBarcodeValue }}</div>
        <div v-else class="barcode-placeholder">—</div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import JsBarcode from 'jsbarcode'
import { useState } from '../../store/state'
import { t } from '../../i18n/translations'
import { CurrencyEnum } from '../../constants/enums'
import {
  isDollarCurrency,
  isDollarReceipt,
  receiptCurrencyRate,
  uiCurrencyToEnum,
  unitPriceInReceiptCurrency
} from '../../constants/currency'
import { normalizeFontSize, normalizePriceFontSize } from '../../print/blockTypes'
import { PRINTER_DOTS } from '../../print/escpos'
import { installReceiptFont } from '../../print/receiptFont'

installReceiptFont()

const props = defineProps({
  template: { type: Object, default: null },
  details: { type: Object, default: null },
  items: { type: Array, default: () => [] },
  itemsSubtotal: { type: Number, default: 0 },
  lang: { type: String, default: null }
})

const state = useState()

const activeLang = computed(() => {
  if (props.lang) return props.lang
  const setting = props.template?.receiptLanguage
  if (setting === 'AR') return 'ar'
  if (setting === 'EN') return 'en'
  return state.lang || 'en'
})
const isRtl = computed(() => activeLang.value === 'ar')
const tr = (key) => t(key, activeLang.value)

const receiptCurrency = computed(() =>
  isDollarReceipt(props.details) ? CurrencyEnum.DOLLAR : CurrencyEnum.LBP
)

/** Currency the receipt amounts are printed in (payments always print as paid). */
const displayCurrency = computed(() => {
  const setting = props.template?.receiptCurrency
  if (setting === 'USD') return CurrencyEnum.DOLLAR
  if (setting === 'LBP') return CurrencyEnum.LBP
  return uiCurrencyToEnum(state.currency)
})

/** LBP per 1 USD frozen on the receipt; dollar receipts store currencyRate = 1. */
const lbpRate = computed(() => {
  const d = props.details
  if (!isDollarReceipt(d)) return receiptCurrencyRate(d, Number(state.exchangeRate) || 1)
  const stored = Number(d?.returnValueCurrencyRate)
  return stored > 0 ? stored : Number(state.exchangeRate) || 1
})

const discountAmount = computed(() => {
  const sub = Number(props.itemsSubtotal) || 0
  const total = Number(props.details?.total) || 0
  return Math.max(0, sub - total)
})

const totalQty = computed(() =>
  (props.items || []).reduce((sum, row) => sum + (Number(row.quantity) || 0), 0)
)

const paperWidthMm = computed(() => Number(props.template?.paperWidthMm) || 80)
const fontSizePx = computed(() => normalizeFontSize(props.template?.fontSize))

const enabledBlocks = computed(() =>
  (props.template?.blocks || []).filter((b) => b && b.enabled !== false)
)

/** Amounts column size comes from the ITEMS block props (font size in px, width as % of the paper). */
function itemsStyle(block) {
  return {
    '--price-font-size': `${normalizePriceFontSize(block.props?.priceFontSize)}px`
  }
}

function headerName(block) {
  if (activeLang.value === 'ar') return block.props?.shopNameAr || block.props?.shopName || ''
  return block.props?.shopName || block.props?.shopNameAr || ''
}

function headerAddress(block) {
  if (activeLang.value === 'ar') return block.props?.addressAr || block.props?.address || ''
  return block.props?.address || block.props?.addressAr || ''
}

function customText(block) {
  if (activeLang.value === 'ar') return block.props?.textAr || block.props?.textEn || ''
  return block.props?.textEn || block.props?.textAr || ''
}

function footerText(block) {
  if (activeLang.value === 'ar') return block.props?.footerAr || block.props?.footerEn || ''
  return block.props?.footerEn || block.props?.footerAr || ''
}

function itemName(row) {
  if (activeLang.value === 'ar') return row.itemNameAr || row.itemNameEn || '—'
  return row.itemNameEn || row.itemNameAr || '—'
}

const receiptBarcodeValue = computed(() => {
  const raw = props.details?.receiptId
  return raw != null && String(raw).trim() ? String(raw).trim() : ''
})

/** Hyphen-free UUID when possible: 32 symbols fit 80mm at one printer dot per bar. */
function barcodePayload(value) {
  const compact = String(value).replace(/-/g, '')
  return /^[0-9a-fA-F]{32}$/.test(compact) ? compact.toLowerCase() : String(value)
}

function drawReceiptBarcode(el, value) {
  if (!el || !value) return
  let tries = 0
  const paint = () => {
    const parentWidth = el.parentElement?.clientWidth || 0
    if (!parentWidth && tries < 6) {
      tries += 1
      requestAnimationFrame(paint)
      return
    }
    const payload = barcodePayload(value)
    try {
      JsBarcode(el, payload, {
        format: 'CODE128',
        width: 1,
        height: 92,
        displayValue: false,
        margin: 14,
        marginTop: 6,
        marginBottom: 2,
        background: '#ffffff',
        lineColor: '#000000'
      })
    } catch {
      return
    }
    const receiptWidth = el.closest('.thermal-receipt')?.offsetWidth || 302
    const cssWidth = el.width * (receiptWidth / PRINTER_DOTS)
    const maxCss = Math.max(120, (parentWidth || cssWidth) - 2)
    el.style.width = `${Math.min(cssWidth, maxCss)}px`
    el.style.height = 'auto'
  }
  requestAnimationFrame(paint)
}

function showSumRow(block, kind) {
  const rowProps = block.props || {}
  if (kind === 'subtotal') return rowProps.showSubtotal !== false
  return rowProps.showTotalDiscount !== false
}

function orderedCells(cells) {
  return isRtl.value ? [...cells].reverse() : cells
}

function sumCells(block, row) {
  const currency = primaryCurrency(block)
  const qtyIsHeader = row === 'subtotal' && showSumRow(block, 'discount')
  const cells = [
    {
      kind: 'num',
      class: 'sum-box__num',
      dir: 'ltr',
      text: row === 'subtotal'
        ? plain(props.itemsSubtotal, currency)
        : plain(discountAmount.value, currency)
    },
    {
      kind: 'label',
      class: 'sum-box__label',
      text: row === 'subtotal' ? tr('receiptSumTotal') : tr('receiptSumDiscount')
    },
    {
      kind: 'qty',
      class: 'sum-box__qty',
      dir: qtyIsHeader ? undefined : 'ltr',
      text: qtyIsHeader ? tr('qty') : String(totalQty.value)
    }
  ]
  return orderedCells(cells)
}

function spanCells(block, kind) {
  const currency = kind === 'grand' ? primaryCurrency(block) : altCurrency(block)
  const cells = [
    {
      kind: 'num',
      class: 'sum-box__num',
      dir: 'ltr',
      colspan: 1,
      text: plain(props.details?.total, currency)
    },
    {
      kind: 'label',
      class: 'sum-box__label',
      colspan: 2,
      text: kind === 'grand' ? tr('receiptSumGrand') : altCurrencyLabel(block)
    }
  ]
  return orderedCells(cells)
}

function primaryCurrency(block) {
  const list = totalCurrencies(block)
  return list.includes(displayCurrency.value) ? displayCurrency.value : list[0]
}

function altCurrency(block) {
  const primary = primaryCurrency(block)
  return totalCurrencies(block).find((currency) => currency !== primary) ?? null
}

function altCurrencyLabel(block) {
  return isDollarCurrency(altCurrency(block)) ? tr('receiptSumInUsd') : tr('receiptSumInLbp')
}

function plain(amountInReceiptCurrency, currency) {
  const converted = unitPriceInReceiptCurrency(
    Number(amountInReceiptCurrency) || 0,
    receiptCurrency.value,
    currency,
    lbpRate.value
  )
  const num = Number(converted)
  if (!Number.isFinite(num)) return '—'
  if (isDollarCurrency(currency)) return num.toFixed(2)
  return Math.round(num).toLocaleString('en-US')
}

function formatDate(value) {
  if (!value) return '—'
  const d = typeof value === 'string' ? value.slice(0, 10) : value
  return String(d)
}

function formatTime(value) {
  if (!value) return '—'
  const s = String(value)
  return s.length >= 5 ? s.slice(0, 5) : s
}

/**
 * Amount with its currency word. Rendered inside `.amt` (an LTR isolate), so in Arabic the
 * currency word stays to the left of the number and the two never wrap apart.
 */
function formatAmount(value, currency) {
  const num = Number(value)
  if (!Number.isFinite(num)) return '—'
  const dollar = isDollarCurrency(currency)
  const formatted = dollar ? num.toFixed(2) : Math.round(num).toLocaleString('en-US')
  if (isRtl.value) return `${dollar ? 'دولار' : 'ل.ل.'}\u200E ${formatted}`
  return `${formatted} ${dollar ? 'USD' : 'LBP'}`
}

/** Amount stored in the receipt currency, printed in `currency`. */
function moneyIn(amountInReceiptCurrency, currency) {
  const converted = unitPriceInReceiptCurrency(
    Number(amountInReceiptCurrency) || 0,
    receiptCurrency.value,
    currency,
    lbpRate.value
  )
  return formatAmount(converted, currency)
}

/** Amount stored in the receipt currency, printed in the chosen receipt currency. */
function money(amountInReceiptCurrency) {
  return moneyIn(amountInReceiptCurrency, displayCurrency.value)
}

/** Currencies the grand total prints in; falls back to the receipt currency if both are off. */
function totalCurrencies(block) {
  const p = block.props || {}
  const list = []
  if (p.showTotalLbp !== false) list.push(CurrencyEnum.LBP)
  if (p.showTotalUsd !== false) list.push(CurrencyEnum.DOLLAR)
  return list.length ? list : [displayCurrency.value]
}

/** Unit prices in the receipt currency, derived from the saved line so they always match it. */
function unitPrices(row) {
  const qty = Number(row.quantity) || 0
  const discount = Number(row.itemDiscount) || 0
  const after = qty > 0 ? (Number(row.subTotal) || 0) / qty : 0
  let base = after
  if (discount > 0 && row.isDiscountPercent) {
    base = discount < 100
      ? after / (1 - discount / 100)
      : unitPriceInReceiptCurrency(row.sellingPrice, row.sellingCurrency, receiptCurrency.value, lbpRate.value)
  } else if (discount > 0) {
    base = after + discount
  }
  return { base, after, discount }
}

function itemExtras(block, row) {
  const p = block.props || {}
  const { base, after, discount } = unitPrices(row)
  const extras = []
  if (p.showBasePrice !== false) {
    extras.push({ key: 'base', label: tr('basePrice'), value: money(base), bold: p.boldBasePrice === true })
  }
  if (discount > 0 && p.showDiscount !== false) {
    extras.push({
      key: 'disc',
      label: tr('discount'),
      value: row.isDiscountPercent ? `${discount}%` : money(discount),
      bold: p.boldDiscount === true
    })
  }
  if (discount > 0 && p.showPriceAfterDiscount !== false) {
    extras.push({
      key: 'after',
      label: tr('priceAfterDiscount'),
      value: money(after),
      bold: p.boldPriceAfterDiscount === true
    })
  }
  return extras
}
</script>

<style scoped>
.thermal-receipt {
  box-sizing: border-box;
  max-width: 100%;
  margin: 0 auto;
  padding: 10px 8px 14px;
  background: #fff;
  color: #000;
  font-family: 'Receipt Sans', Arial, Tahoma, 'Segoe UI', sans-serif;
  font-size: 12px;
  line-height: 1.35;
  border: 1px dashed #c5c5c5;
}

/* No letter-spacing on Arabic: it would break the joined letters. Space the words instead. */
.thermal-receipt--rtl {
  font-family: 'Receipt Sans', Tahoma, Arial, 'Segoe UI', sans-serif;
  word-spacing: 0.15em;
  line-height: 1.5;
}

/* Digits and Latin text get open spacing. */
.thermal-receipt:not(.thermal-receipt--rtl) {
  letter-spacing: 0.04em;
}

.amt,
.sum-box__num {
  letter-spacing: 0.06em;
}

.block {
  margin-bottom: 8px;
}

.block-header {
  text-align: center;
  padding-bottom: 6px;
  border-bottom: 1px dashed #333;
}

.shop-name {
  font-size: 1.25em;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.shop-line {
  margin-top: 2px;
  font-size: 0.92em;
  word-break: break-word;
}

.meta-row {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 2px;
}

.amt {
  direction: ltr;
  unicode-bidi: isolate;
  white-space: nowrap;
}

/* Rows share the parent's columns so qty/amount widths fit the widest value at any font size. */
.block-items {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  column-gap: 1em;
}

.items-grid {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
}

.items-head {
  border-bottom: 1px solid #333;
  padding-bottom: 3px;
  margin-bottom: 2px;
  font-weight: 700;
  font-size: 0.92em;
}

.col-qty,
.col-amt {
  text-align: end;
}

.thermal-receipt--rtl .col-amt {
  text-align: left;
}

.item-row .col-amt {
  font-size: var(--price-font-size, 14px);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.item-row {
  padding: 7px 0;
  border-bottom: 1px dotted #bbb;
}

.item-row:last-of-type {
  border-bottom: none;
}

.item-name-cell {
  min-width: 0;
}

.item-name {
  font-weight: 700;
  overflow-wrap: anywhere;
}

.item-extras {
  display: flex;
  flex-wrap: wrap;
  column-gap: 8px;
  row-gap: 1px;
  margin-top: 2px;
  font-size: 0.84em;
}

.item-extra {
  white-space: nowrap;
  opacity: 0.85;
}

.item-extra--bold {
  font-weight: 700;
  opacity: 1;
}

.empty-items {
  grid-column: 1 / -1;
  text-align: center;
  opacity: 0.7;
  padding: 8px 0;
}

.block-totals {
  padding-top: 4px;
}

.sum-box {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.sum-box td {
  border: 1px solid #222;
  padding: 3px 4px;
  text-align: center;
  vertical-align: middle;
  font-weight: 700;
  /* The font has no weight above bold; a thin stroke makes the sum box print heavier on thermal paper. */
  -webkit-text-stroke: 0.4px currentColor;
}

.sum-box__num {
  width: 46%;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.sum-box__qty {
  width: 18%;
  font-weight: 700;
}

.sum-box__grand .sum-box__num,
.sum-box__alt .sum-box__num {
  font-size: 1.22em;
  font-weight: 800;
}

.sum-box__grand td,
.sum-box__alt td {
  padding-top: 5px;
  padding-bottom: 5px;
}

.custom-text,
.footer-text {
  text-align: center;
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}

.dashed {
  border-top: 1px dashed #333;
  margin-bottom: 6px;
}

.block-barcode {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 2px;
}

.receipt-barcode-canvas {
  display: block;
  max-width: 100%;
  height: auto;
  image-rendering: pixelated;
}

.receipt-barcode-text {
  max-width: 100%;
  margin-top: 1px;
  font-size: 9px;
  line-height: 1.2;
  letter-spacing: 0.01em;
  text-align: center;
  word-break: break-all;
}

.barcode-placeholder {
  text-align: center;
  letter-spacing: 1px;
  font-size: 0.92em;
  padding: 6px 0;
}
</style>
