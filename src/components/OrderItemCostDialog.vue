<template>
  <v-dialog
    :model-value="modelValue"
    :max-width="680"
    @update:model-value="onToggle"
  >
    <div class="ocd" :dir="state.dir" :aria-busy="loading ? 'true' : 'false'">
      <header class="ocd-head">
        <div class="ocd-head__text">
          <p class="ocd-eyebrow">{{ $t('saleMargin') }}</p>
          <h2 class="ocd-name">{{ itemName }}</h2>
        </div>
        <button type="button" class="ocd-close" :aria-label="$t('close')" @click="close">
          <v-icon size="20">mdi-close</v-icon>
        </button>
      </header>

      <div class="ocd-body">
        <div v-if="loading" class="ocd-skel" />

        <div v-else-if="failed" class="ocd-state">
          <span class="ocd-state__icon">
            <v-icon size="22">mdi-cloud-alert-outline</v-icon>
          </span>
          <p>{{ $t('stockLoadFailed') }}</p>
          <button type="button" class="ocd-retry" @click="load">{{ $t('retry') }}</button>
        </div>

        <div v-else-if="!lots.length" class="ocd-state">
          <span class="ocd-state__icon">
            <v-icon size="22">mdi-package-variant</v-icon>
          </span>
          <p>{{ $t('noStockBatches') }}</p>
        </div>

        <template v-else>
          <section
            class="ocd-summary"
            :class="{ 'ocd-summary--two': summaryCount === 2, 'ocd-summary--single': summaryCount === 1 }"
          >
            <div class="ocd-stat">
              <span class="ocd-cap">{{ $t('sellingPrice') }}</span>
              <strong class="ocd-stat__value ocd-num">{{ formatSelling(item?.unitPrice) }}</strong>
              <span v-if="item?.discounted" class="ocd-stat__sub">
                <s class="ocd-num">{{ formatSelling(item?.listPrice) }}</s>
                <span>{{ $t('priceBeforeDiscount') }}</span>
              </span>
            </div>

            <div v-if="lastBuying" class="ocd-stat ocd-stat--last">
              <span class="ocd-cap">{{ $t('lastBuyingPrice') }}</span>
              <strong class="ocd-stat__value ocd-num">
                <bdi>{{ lastBuying.main }}</bdi>
              </strong>
              <span v-if="lastBuying.original" class="ocd-stat__sub">
                <bdi class="ocd-num">{{ lastBuying.original }}</bdi>
              </span>
            </div>

            <div
              v-if="lineProfit != null"
              class="ocd-stat ocd-stat--profit"
              :class="`ocd-tone--${profitTone(lineProfit)}`"
            >
              <span class="ocd-cap">{{ $t('profitPercentage') }}</span>
              <strong class="ocd-stat__value ocd-num">
                <v-icon size="22">{{ profitIcon(lineProfit) }}</v-icon>
                {{ formatProfit(lineProfit) }}
              </strong>
              <span v-if="item?.discounted" class="ocd-stat__sub">{{ $t('marginAfterDiscount') }}</span>
            </div>
          </section>

          <div class="ocd-section">
            <span>{{ $t('stockLotsTitle') }}</span>
            <span class="ocd-section__count ocd-num">{{ lots.length }}</span>
          </div>

          <ul class="ocd-lots">
            <li
              v-for="(lot, index) in lots"
              :key="lot.batch.id"
              class="ocd-lot"
              :class="[
                `ocd-tone--${profitTone(lotProfit(lot.batch))}`,
                {
                  'ocd-lot--active': lot.units > 0,
                  'ocd-lot--expired': expiryTone(lot.batch.expiryDate) === 'expired'
                }
              ]"
            >
              <div v-if="lot.units > 0" class="ocd-use">
                <span class="ocd-use__label">
                  <v-icon size="16" aria-hidden="true">mdi-cart-check</v-icon>
                  {{ $t('usedInThisSale') }}
                </span>
                <span class="ocd-use__count">
                  <bdi class="ocd-num ocd-use__num">{{ lot.units }}</bdi>
                  <span class="ocd-use__unit">{{ lot.units === 1 ? $t('unitSingular') : $t('unitPlural') }}</span>
                </span>
              </div>

              <div class="ocd-lot__main">
                <span class="ocd-lot__id" aria-hidden="true">
                  <bdi class="ocd-num">#{{ index + 1 }}</bdi>
                </span>

                <div class="ocd-lot__stock">
                  <div class="ocd-lot__qty-line">
                    <span class="ocd-lot__qty-label">{{ $t('availableQty') }}</span>
                    <bdi class="ocd-lot__qty ocd-num">
                      <strong>{{ Number(lot.batch.availableQuantity ?? 0) }}</strong>
                      <span class="ocd-lot__qty-slash">/</span>
                      <span class="ocd-lot__qty-base">{{ Number(lot.batch.baseQuantity ?? 0) }}</span>
                    </bdi>
                  </div>
                  <div class="ocd-meter" aria-hidden="true">
                    <span class="ocd-meter__fill" :style="{ width: `${lotLevel(lot.batch)}%` }" />
                  </div>
                </div>

                <div class="ocd-lot__price">
                  <span class="ocd-cap">{{ $t('buyingPrice') }}</span>
                  <bdi class="ocd-lot__price-value ocd-num">{{ lotBuying(lot.batch).main }}</bdi>
                  <bdi v-if="lotBuying(lot.batch).original" class="ocd-lot__price-orig ocd-num">{{ lotBuying(lot.batch).original }}</bdi>
                </div>

                <div class="ocd-lot__profit">
                  <span class="ocd-cap">{{ $t('profitPercentage') }}</span>
                  <span class="ocd-pill">
                    <v-icon size="14">{{ profitIcon(lotProfit(lot.batch)) }}</v-icon>
                    <bdi class="ocd-num">{{ formatProfit(lotProfit(lot.batch)) }}</bdi>
                  </span>
                </div>
              </div>

              <div class="ocd-lot__meta">
                <span v-if="lot.batch.supplierName" class="ocd-meta ocd-meta--supplier">
                  <v-icon size="14" aria-hidden="true">mdi-truck-outline</v-icon>
                  <span class="ocd-meta__text" dir="auto">{{ lot.batch.supplierName }}</span>
                </span>
                <span class="ocd-meta">
                  <v-icon size="14" aria-hidden="true">mdi-swap-horizontal</v-icon>
                  <span class="ocd-meta__label">{{ $t('buyingRate') }}</span>
                  <bdi class="ocd-meta__value ocd-num">{{ formatRate(lot.batch.buyingRate) }}</bdi>
                </span>
                <span class="ocd-meta__spacer" aria-hidden="true" />
                <span
                  v-if="formatExpiryDate(lot.batch.expiryDate)"
                  class="ocd-meta"
                  :class="`ocd-meta--${expiryTone(lot.batch.expiryDate)}`"
                >
                  <v-icon size="14" aria-hidden="true">{{
                    expiryTone(lot.batch.expiryDate) === 'expired' ? 'mdi-calendar-remove' : 'mdi-calendar-clock'
                  }}</v-icon>
                  <span class="ocd-meta__label">{{ $t('expiryDate') }}</span>
                  <bdi class="ocd-meta__value ocd-num">{{ formatExpiryDate(lot.batch.expiryDate) }}</bdi>
                  <span
                    v-if="expiryTone(lot.batch.expiryDate) === 'soon' || expiryTone(lot.batch.expiryDate) === 'expired'"
                    class="ocd-flag"
                    :class="`ocd-flag--${expiryTone(lot.batch.expiryDate)}`"
                  >{{ expiryStatus(lot.batch.expiryDate) }}</span>
                </span>
              </div>
            </li>
          </ul>
        </template>
      </div>
    </div>
  </v-dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useState } from '../store/state'
import { translations } from '../i18n/translations'
import { isDollarCurrency } from '../constants/currency'
import StockItemService from '../services/StockItemService'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  item: { type: Object, default: null }
})

const emit = defineEmits(['update:modelValue'])

const state = useState()
const $t = (key) => translations[state.lang]?.[key] || key

const loading = ref(false)
const failed = ref(false)
const batches = ref([])
let requestId = 0

const itemName = computed(() => {
  const item = props.item
  if (!item) return ''
  const primary = state.lang === 'ar' ? item.nameAr : item.nameEn
  const fallback = state.lang === 'ar' ? item.nameEn : item.nameAr
  return primary || fallback || ''
})

/**
 * Lots this quantity would sell, oldest first — the same order a sale deducts stock.
 * A depleted lot is skipped unless it is the last one, which absorbs any remainder.
 */
const allocations = computed(() => {
  const fifo = [...(batches.value || [])].reverse()
  const quantity = Math.max(0, Number(props.item?.quantity) || 0)
  if (!fifo.length || quantity <= 0) return []
  let remaining = quantity
  const taken = []
  for (let i = 0; i < fifo.length && remaining > 0; i++) {
    const batch = fifo[i]
    const available = Number(batch?.availableQuantity ?? 0)
    const last = i === fifo.length - 1
    if (!last && available <= 0) continue
    const units = last ? remaining : Math.min(remaining, available)
    if (units <= 0) continue
    taken.push({ batch, units })
    remaining -= units
  }
  return taken
})

/**
 * Every lot worth showing, oldest first. Depleted lots are hidden unless this sale
 * would still draw from them. `units` is how many of the cart quantity come from the lot.
 */
const lots = computed(() => {
  const unitsByBatch = new Map(allocations.value.map((row) => [row.batch.id, row.units]))
  return [...(batches.value || [])]
    .reverse()
    .filter((batch) => Number(batch?.availableQuantity ?? 0) > 0 || unitsByBatch.has(batch.id))
    .map((batch) => ({ batch, units: unitsByBatch.get(batch.id) ?? 0 }))
})

/**
 * Most recent purchase still in stock. Batches come newest intake first and stock is sold
 * oldest first, so if the newest batch is sold out every older one is too.
 */
const lastBatch = computed(() => {
  const rows = batches.value || []
  return rows.find((batch) => Number(batch?.availableQuantity ?? 0) > 0) ?? null
})

const lastBuying = computed(() => (lastBatch.value ? lotBuying(lastBatch.value) : null))

const summaryCount = computed(() => 1 + (lastBuying.value ? 1 : 0) + (lineProfit.value != null ? 1 : 0))

const lineProfit = computed(() => {
  const rows = allocations.value
  if (!rows.length) return null
  const sellUsd = toUsd(props.item?.unitPrice, props.item?.currency, state.exchangeRate)
  let cost = 0
  let units = 0
  for (const row of rows) {
    cost += toUsd(row.batch.buyingPrice, row.batch.buyingCurrency, row.batch.buyingRate) * row.units
    units += row.units
  }
  if (!(cost > 0) || !(units > 0)) return null
  const averageCost = cost / units
  return ((sellUsd - averageCost) / averageCost) * 100
})

function toUsd(amount, currency, rate) {
  const n = Number(amount ?? 0)
  if (!Number.isFinite(n)) return 0
  if (isDollarCurrency(currency)) return n
  const explicit = Number(rate)
  const fallback = Number(state.exchangeRate)
  const resolved = Number.isFinite(explicit) && explicit > 0
    ? explicit
    : (Number.isFinite(fallback) && fallback > 0 ? fallback : 1)
  return n / resolved
}

function lotProfit(batch) {
  if (!batch) return null
  const buyUsd = toUsd(batch.buyingPrice, batch.buyingCurrency, batch.buyingRate)
  if (!(buyUsd > 0)) return null
  const sellUsd = toUsd(props.item?.unitPrice, props.item?.currency, state.exchangeRate)
  return ((sellUsd - buyUsd) / buyUsd) * 100
}

function profitTone(value) {
  const n = Number(value)
  if (value == null || Number.isNaN(n) || n === 0) return 'neutral'
  return n > 0 ? 'up' : 'down'
}

function profitIcon(value) {
  const tone = profitTone(value)
  if (tone === 'up') return 'mdi-trending-up'
  if (tone === 'down') return 'mdi-trending-down'
  return 'mdi-minus'
}

function formatProfit(value) {
  if (value == null || Number.isNaN(Number(value))) return '—'
  const n = Number(value)
  const sign = n > 0 ? '+' : ''
  return `${sign}${n.toFixed(1)}%`
}

function formatMoney(amount, currency) {
  const numeric = Number(amount ?? 0)
  if (!Number.isFinite(numeric)) return '—'
  return isDollarCurrency(currency)
    ? `$${numeric.toFixed(2)}`
    : `${Math.round(numeric).toLocaleString('en-US')} LBP`
}

/**
 * Buying price as displayed. When the POS runs in LBP, a dollar purchase is converted with the
 * lot's own buying rate and the original amount is kept as a small secondary line.
 */
function lotBuying(batch) {
  const original = formatMoney(batch?.buyingPrice, batch?.buyingCurrency)
  const posInLbp = props.item?.currency != null && !isDollarCurrency(props.item.currency)
  if (!posInLbp || !isDollarCurrency(batch?.buyingCurrency)) {
    return { main: original, original: '' }
  }
  const lotRate = Number(batch?.buyingRate)
  const fallback = Number(state.exchangeRate)
  const rate = lotRate > 0 ? lotRate : (fallback > 0 ? fallback : 0)
  if (!rate) return { main: original, original: '' }
  const lbp = Number(batch?.buyingPrice ?? 0) * rate
  return { main: formatMoney(lbp, props.item.currency), original }
}

function formatSelling(amount) {
  return formatMoney(amount, props.item?.currency)
}

function formatRate(rate) {
  const n = Number(rate)
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString('en-US', { maximumFractionDigits: 4 })
}

function normalizeExpiry(value) {
  if (value == null || value === '') return ''
  if (Array.isArray(value) && value.length >= 3) {
    const [y, m, d] = value
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  }
  const text = String(value).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : ''
}

function expiryTone(value) {
  const iso = normalizeExpiry(value)
  if (!iso) return 'none'
  const [y, m, d] = iso.split('-').map(Number)
  const expiry = new Date(y, m - 1, d)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  expiry.setHours(0, 0, 0, 0)
  const days = Math.round((expiry.getTime() - today.getTime()) / 86400000)
  if (days < 0) return 'expired'
  if (days <= 30) return 'soon'
  return 'ok'
}

function formatExpiryDate(value) {
  const iso = normalizeExpiry(value)
  if (!iso) return ''
  const [, m, d] = iso.split('-')
  const y = iso.slice(0, 4)
  return `${d}/${m}/${y}`
}

function expiryStatus(value) {
  const tone = expiryTone(value)
  if (tone === 'expired') return $t('expiryExpired')
  if (tone === 'soon') return $t('expirySoon')
  if (tone === 'ok') return $t('expiryValid')
  return ''
}

function lotLevel(batch) {
  const base = Number(batch?.baseQuantity ?? 0)
  const available = Number(batch?.availableQuantity ?? 0)
  if (!(base > 0)) return available > 0 ? 100 : 0
  return Math.min(100, Math.max(0, (available / base) * 100))
}

function close() {
  emit('update:modelValue', false)
}

function onToggle(value) {
  emit('update:modelValue', value)
}

async function load() {
  if (!props.modelValue) return
  const id = props.item?.id
  const ticket = ++requestId
  failed.value = false
  batches.value = []
  if (id == null) {
    loading.value = false
    return
  }
  loading.value = true
  try {
    const response = await StockItemService.getItemBatches(id)
    if (ticket !== requestId) return
    const rows = response?.data?.data
    batches.value = Array.isArray(rows) ? rows : []
  } catch {
    if (ticket !== requestId) return
    failed.value = true
    batches.value = []
  } finally {
    if (ticket === requestId) loading.value = false
  }
}

watch(() => props.modelValue, (open) => {
  if (open) load()
}, { immediate: true })
</script>

<style scoped>
.ocd {
  --ocd-ink: #0c2a2e;
  --ocd-ink-soft: #33555a;
  --ocd-muted: #6b8387;
  --ocd-line: #e4edef;
  --ocd-line-strong: #cfdfe2;
  --ocd-soft: #f5f8f9;
  --ocd-tint: #e6f5f7;
  --ocd-brand: #197783;
  --tone: #566579;
  --tone-bg: #f1f5f9;
  --tone-line: #e2e8f0;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  max-height: min(calc(100vh - 48px), 44rem);
  padding: 1.25rem 1.25rem 1.1rem;
  border-radius: 24px;
  background: #fff;
  color: var(--ocd-ink);
  box-shadow: 0 24px 48px -24px rgba(12, 42, 46, 0.45);
  font-family: inherit;
}

.ocd-tone--up {
  --tone: #087a50;
  --tone-bg: #e8f8f0;
  --tone-line: #c4ead6;
}

.ocd-tone--down {
  --tone: #c42f2f;
  --tone-bg: #fdecec;
  --tone-line: #f5cccc;
}

.ocd-tone--neutral {
  --tone: #566579;
  --tone-bg: #f1f5f9;
  --tone-line: #e2e8f0;
}

/* ── header ── */
.ocd-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.8rem;
  padding: 0 0.25rem;
  flex-shrink: 0;
}

.ocd-head__text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.ocd-eyebrow {
  margin: 0;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--ocd-brand);
}

.ocd-name {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.35;
  color: var(--ocd-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ocd-close {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #f1f5f6;
  color: #4a6569;
  cursor: pointer;
  transition: transform 0.25s ease, background 0.18s ease;
}

.ocd-close:hover {
  background: #e2ebed;
  transform: rotate(90deg);
}

.ocd-close:focus-visible,
.ocd-retry:focus-visible {
  outline: 2px solid var(--ocd-brand);
  outline-offset: 2px;
}

.ocd-body {
  flex: 0 1 auto;
  min-height: 0;
  margin-top: 1rem;
  padding: 0 0.25rem 0.25rem;
  overflow: auto;
}

/* ── loading / empty ── */
.ocd-skel {
  height: 9rem;
  border-radius: 18px;
  background: linear-gradient(90deg, #f1f5f6 25%, #e6eef0 37%, #f1f5f6 63%);
  background-size: 400% 100%;
  animation: ocd-shimmer 1.3s ease infinite;
}

.ocd-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 1.4rem 1rem;
  border-radius: 18px;
  border: 1.5px dashed var(--ocd-line-strong);
  background: #f8fbfb;
  text-align: center;
}

.ocd-state p {
  margin: 0;
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--ocd-ink-soft);
}

.ocd-state__icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--ocd-tint);
  color: var(--ocd-brand);
}

.ocd-retry {
  height: 40px;
  margin-top: 0.35rem;
  padding: 0 1.3rem;
  border: 0;
  border-radius: 14px;
  background: #f1f5f6;
  color: var(--ocd-ink-soft);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
}

.ocd-retry:hover {
  background: #e2ebed;
  color: var(--ocd-ink);
}

/* ── shared bits ── */
.ocd-num {
  display: inline-block;
  direction: ltr;
  unicode-bidi: isolate;
  font-variant-numeric: tabular-nums;
}

.ocd-cap {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--ocd-muted);
}

/* ── summary: selling price + overall profit ── */
.ocd-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.7rem;
}

.ocd-summary--two {
  grid-template-columns: 1fr 1fr;
}

.ocd-summary--single {
  grid-template-columns: 1fr;
}

.ocd-stat {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 0.6rem 0.85rem;
  border-radius: 14px;
  background: var(--ocd-soft);
  box-shadow: inset 0 0 0 1px var(--ocd-line);
}

.ocd-stat__value {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 1.25rem;
  font-weight: 800;
  line-height: 1.15;
  color: var(--ocd-ink);
}

.ocd-stat__sub {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.1rem 0.4rem;
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--ocd-muted);
}

.ocd-stat__sub s {
  font-size: 0.78rem;
}

.ocd-stat--profit {
  background: var(--tone-bg);
  box-shadow: inset 0 0 0 1px var(--tone-line);
}

.ocd-stat--profit .ocd-cap,
.ocd-stat--profit .ocd-stat__sub {
  color: var(--tone);
}

.ocd-stat--profit .ocd-stat__value,
.ocd-stat--profit .ocd-stat__value :deep(.v-icon) {
  color: var(--tone);
}

/* ── section title ── */
.ocd-section {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0.8rem 0 0.5rem;
  font-size: 0.8rem;
  font-weight: 800;
  color: var(--ocd-ink-soft);
}

.ocd-section::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--ocd-line);
}

.ocd-section__count {
  order: 1;
  min-width: 22px;
  height: 22px;
  padding: 0 0.4rem;
  display: inline-grid;
  place-items: center;
  border-radius: 999px;
  background: var(--ocd-tint);
  color: var(--ocd-brand);
  font-size: 0.72rem;
}

.ocd-section::after {
  order: 2;
}

/* ── lots ── */
.ocd-lots {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.ocd-lot {
  position: relative;
  min-width: 0;
  overflow: hidden;
  /* A real border sits outside the children, so it stays continuous under the band and meta strip */
  border: 1.5px solid #d5e3e6;
  border-radius: 14px;
  background: #fff;
}

.ocd-lot--active {
  border-color: #7fbcc4;
  box-shadow: 0 4px 12px -8px rgba(25, 119, 131, 0.5);
}

/* "Sold from this lot" band — soft tint so it reads clearly without glaring */
.ocd-use {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.35rem 0.8rem;
  background: #e3f3f5;
  border-bottom: 1px solid #cde5e9;
  color: #14606a;
}

.ocd-use__label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.78rem;
  font-weight: 700;
}

.ocd-use__label :deep(.v-icon) {
  color: #197783;
}

/* quantity badge at the end of the band: one solid rounded chip, number + unit */
.ocd-use__count {
  display: inline-flex;
  align-items: baseline;
  gap: 0.3rem;
  padding: 0.2rem 0.8rem;
  border-radius: 999px;
  background: #c9e7ec;
  box-shadow: inset 0 0 0 1px #9fcdd5;
  color: #0f5560;
  white-space: nowrap;
}

.ocd-use__num {
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.2;
}

.ocd-use__unit {
  font-size: 0.74rem;
  font-weight: 700;
}

.ocd-lot--expired::before {
  content: '';
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  width: 3px;
  background: #ef4444;
}

.ocd-lot__main {
  display: grid;
  grid-template-columns: 30px minmax(0, 1.7fr) minmax(0, 1fr) minmax(0, 0.9fr);
  align-items: center;
  column-gap: 0.75rem;
  padding: 0.5rem 0.8rem;
}

.ocd-lot__main > * {
  min-width: 0;
}

.ocd-lot__id {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: #e8f6f7;
  border: 1px solid #d3eef0;
  color: #0f7884;
  font-size: 0.7rem;
  font-weight: 700;
}

.ocd-lot__stock {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding-inline-end: 0.4rem;
}

.ocd-lot__qty-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.1rem 0.4rem;
}

.ocd-lot__qty-label {
  font-size: 0.68rem;
  font-weight: 500;
  color: var(--ocd-muted);
}

.ocd-lot__qty {
  white-space: nowrap;
}

.ocd-lot__qty strong {
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.2;
  color: #123d45;
}

.ocd-lot__qty-slash {
  margin-inline: 0.2rem;
  font-size: 0.75rem;
  color: #94a3b8;
}

.ocd-lot__qty-base {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--ocd-muted);
}

.ocd-meter {
  height: 5px;
  border-radius: 999px;
  background: #e1eef0;
  overflow: hidden;
}

.ocd-meter__fill {
  display: block;
  height: 100%;
  max-width: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #107d89 0%, #12a7b8 55%, #22d3e5 100%);
}

.ocd-lot__price,
.ocd-lot__profit {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
}

.ocd-lot__price-value {
  font-size: 0.95rem;
  font-weight: 700;
  line-height: 1.3;
  color: #153c45;
  white-space: nowrap;
}

.ocd-lot__price-orig {
  font-size: 0.68rem;
  font-weight: 600;
  line-height: 1.1;
  color: var(--ocd-muted);
  white-space: nowrap;
}

.ocd-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.2rem 0.5rem;
  border-radius: 7px;
  background: var(--tone-bg);
  color: var(--tone);
  font-size: 0.78rem;
  font-weight: 700;
  white-space: nowrap;
}

.ocd-pill :deep(.v-icon) {
  color: var(--tone);
}

/* meta strip: supplier · rate · expiry */
.ocd-lot__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.2rem 0.8rem;
  padding: 0.32rem 0.8rem;
  border-top: 1px solid var(--ocd-line);
  background: #f6f9fa;
}

.ocd-meta {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  min-width: 0;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--ocd-ink-soft);
}

.ocd-meta :deep(.v-icon) {
  flex-shrink: 0;
  color: #178997;
}

.ocd-meta__spacer {
  flex: 1 1 0;
}

.ocd-meta__label {
  color: var(--ocd-muted);
  font-weight: 500;
}

.ocd-meta__value {
  font-weight: 700;
  color: var(--ocd-ink);
}

.ocd-meta__text {
  max-width: 14rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 700;
  color: #116775;
}

.ocd-meta--soon :deep(.v-icon) {
  color: #d97706;
}

.ocd-meta--expired :deep(.v-icon),
.ocd-meta--expired .ocd-meta__value {
  color: #c42f2f;
}

.ocd-flag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 0.45rem;
  border-radius: 999px;
  font-size: 0.66rem;
  font-weight: 800;
  white-space: nowrap;
}

.ocd-flag--soon {
  color: #a35405;
  background: #fff3dd;
}

.ocd-flag--expired {
  color: #c42f2f;
  background: #fde9e9;
}

@media (max-width: 620px) {
  .ocd {
    padding: 1rem 0.85rem;
  }

  .ocd-summary {
    grid-template-columns: 1fr;
  }

  .ocd-lot__main {
    grid-template-columns: 34px minmax(0, 1fr) minmax(0, 1fr);
    row-gap: 0.7rem;
  }

  .ocd-lot__stock {
    grid-column: 2 / -1;
    padding-inline-end: 0;
  }

  .ocd-lot__price {
    grid-column: 2;
  }

  .ocd-lot__profit {
    grid-column: 3;
  }
}

@keyframes ocd-shimmer {
  from { background-position: 100% 50%; }
  to { background-position: 0 50%; }
}
</style>
