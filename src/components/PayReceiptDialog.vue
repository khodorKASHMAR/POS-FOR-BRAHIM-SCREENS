<template>
  <v-dialog
    :model-value="modelValue"
    :max-width="dialogMaxWidth"
    persistent
    :dir="state.dir"
    :scrollable="isCompactViewport"
    content-class="pay-receipt-dialog-overlay"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <div class="pay-receipt-dialog elevation-4" :dir="state.dir">
      <div class="pay-dialog-header">
        <v-btn
          icon
          variant="text"
          size="small"
          class="pay-dialog-close-btn"
          :aria-label="$t('back')"
          @click="closeDialog"
        >
          <v-icon size="24">mdi-close</v-icon>
        </v-btn>
        <div class="pay-dialog-title">{{ $t('payReceipt') }}</div>
        <span class="pay-dialog-header-spacer" aria-hidden="true" />
      </div>

      <!-- Total -->
      <div class="order-summary elevation-1">
        <div class="summary-row total-row">
          <span class="summary-label">{{ $t('total') }}</span>
          <div class="summary-amounts">
            <span class="summary-value">{{ formatPrice(receipt.total) }}</span>
            <template v-if="totalSecondary">
              <span class="summary-divider" aria-hidden="true" />
              <bdi class="summary-secondary">{{ totalSecondary }}</bdi>
            </template>
          </div>
        </div>
      </div>

      <!-- Total Discount -->
      <div class="total-discount-section elevation-1">
        <div class="total-discount-row">
          <span class="discount-label">{{ $t('totalDiscount') }}</span>
          <v-btn
            variant="text"
            size="x-small"
            class="discount-toggle-btn"
            @click="toggleReceiptDiscountType"
          >
            {{ receipt.isReceiptDiscountPercent ? '%' : getCurrencySymbol() }}
          </v-btn>
        </div>
        <div class="total-discount-controls">
          <input
            type="number"
            class="discount-input"
            :value="getReceiptDiscountDisplayValue()"
            @input="updateReceiptDiscount($event)"
            @focus="onReceiptDiscountFocus($event)"
            @blur="onReceiptDiscountBlur"
            :min="0"
            :max="getReceiptDiscountMax()"
            placeholder="0"
          />
        </div>
      </div>

      <!-- Payment inputs -->
      <div class="wish-payment-row">
        <div class="payment-input-wrap wish-payment-wrap">
          <span class="wish-symbol" aria-hidden="true">W</span>
          <input
            type="number"
            class="payment-input"
            :value="payWishInput"
            @input="onPayWishInput($event)"
            min="0"
            :step="payWishIsDollar ? '0.01' : '1'"
            placeholder="0"
          />
          <v-btn
            variant="text"
            size="x-small"
            class="wish-currency-toggle"
            @click="togglePayWishCurrency"
          >
            {{ payWishIsDollar ? (state.lang === 'ar' ? 'دولار' : 'USD') : lbpSymbol }}
          </v-btn>
        </div>
      </div>

      <div class="payment-fields">
        <div class="payment-field-block">
          <span class="payment-field-label">{{ $t('payDollar') }}</span>
          <div class="payment-input-wrap">
            <v-icon class="payment-symbol-icon dollar-symbol-icon" size="20">mdi-currency-usd</v-icon>
            <input
              type="number"
              class="payment-input"
              :value="payDollarInput"
              @input="onPayDollarInput($event)"
              min="0"
              step="0.01"
              placeholder="0"
            />
          </div>
        </div>

        <div class="payment-field-block">
          <span class="payment-field-label">{{ $t('payLebanese') }}</span>
          <div class="payment-input-wrap">
            <span class="lbp-symbol">{{ lbpSymbol }}</span>
            <input
              type="number"
              class="payment-input"
              :value="payLebaneseInput"
              @input="onPayLebaneseInput($event)"
              min="0"
              step="1"
              placeholder="0"
            />
          </div>
        </div>
      </div>

      <!-- Split hints -->
      <div class="rate-hint">
        <v-icon size="16" class="rate-hint-icon">mdi-information-outline</v-icon>
        <span class="rate-hint-text">{{ formatSplitHint(hintExact) }}</span>
      </div>
      <div class="rate-hint">
        <v-icon size="16" class="rate-hint-icon">mdi-information-outline</v-icon>
        <span class="rate-hint-text">{{ formatTotalLbpHint(hintBaseLbp) }}</span>
      </div>

      <!-- Actions -->
      <div class="pay-dialog-actions">
        <v-btn
          color="primary"
          variant="flat"
          class="pay-dialog-btn save-btn elevation-1"
          @click="handleSave"
        >
          {{ $t('save') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="outlined"
          class="pay-dialog-btn drawer-btn elevation-1"
          @click="$emit('open-drawer')"
        >
          {{ $t('openDrawer') }}
        </v-btn>
      </div>
    </div>
  </v-dialog>
</template>

<script setup>
import { computed, getCurrentInstance, inject, onMounted, onUnmounted, ref, watch } from 'vue'
import { useState } from '../store/state'
import {
  isDollarCurrency,
  roundForCurrency,
  uiCurrencyToEnum
} from '../constants/currency'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  receipt: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['update:modelValue', 'save', 'open-drawer'])

const instance = getCurrentInstance()
const $t = (key) => instance?.appContext?.config?.globalProperties?.$t?.(key) ?? key
const $notification = inject('$notification')

const state = useState()

const payWishInput = ref('')
const payDollarInput = ref('')
const payLebaneseInput = ref('')
const payWishIsDollar = ref(true)
const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1024)

function onResize() {
  viewportWidth.value = window.innerWidth
}

onMounted(() => window.addEventListener('resize', onResize))
onUnmounted(() => window.removeEventListener('resize', onResize))

const isCompactViewport = computed(() => viewportWidth.value < 1024)

const dialogMaxWidth = computed(() => {
  const w = viewportWidth.value
  if (w >= 1920) return 920
  if (w >= 1400) return 880
  if (w >= 1024) return 840
  return Math.min(700, w - 24)
})

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    payWishIsDollar.value = props.receipt.isPayWishDollar !== false
    payWishInput.value = props.receipt.payWish ? String(props.receipt.payWish) : ''
    payDollarInput.value = props.receipt.payDollar ? String(props.receipt.payDollar) : ''
    payLebaneseInput.value = props.receipt.payLebanese ? String(props.receipt.payLebanese) : ''
    syncPaymentToReceipt()
  }
)

const lbpSymbol = computed(() => (state.lang === 'ar' ? 'ل.ل.' : 'LBP'))

state.currency
state.lang
state.exchangeRate

function roundToTwo(val) {
  return Math.round(Number(val) * 100) / 100
}

function receiptCurrency() {
  return props.receipt.currency != null
    ? Number(props.receipt.currency)
    : uiCurrencyToEnum(state.currency)
}

function roundDiscountForCurrency(val) {
  return roundForCurrency(val, receiptCurrency())
}

function recalcReceiptTotal() {
  const currency = uiCurrencyToEnum(state.currency)
  props.receipt.currency = currency
  const rawTotal = props.receipt.receiptItems.reduce(
    (sum, item) => sum + (Number(item.subTotal) || 0),
    0
  )
  let result
  if (props.receipt.isReceiptDiscountPercent) {
    const factor = 1 - (Number(props.receipt.receiptDiscount) || 0) / 100
    result = rawTotal * factor
  } else {
    const entered = Number(props.receipt.receiptDiscount) || 0
    result = rawTotal - Math.min(entered, rawTotal)
  }
  props.receipt.total = roundForCurrency(Math.max(0, result), currency)
  syncPaymentToReceipt()
}

const totalLbp = computed(() => {
  const total = Number(props.receipt.total) || 0
  if (isDollarCurrency(receiptCurrency())) {
    return Math.round(total * state.exchangeRate)
  }
  return Math.round(total)
})

function payWishToLbp() {
  const val = Number(payWishInput.value) || 0
  // Match backend ReceiptPaymentValidator: round each leg to integer LBP before summing
  return payWishIsDollar.value
    ? Math.round(val * state.exchangeRate)
    : Math.round(val)
}

const paidLbp = computed(() => {
  const wish = payWishToLbp()
  const dollar = Math.round((Number(payDollarInput.value) || 0) * state.exchangeRate)
  const lebanese = Math.round(Number(payLebaneseInput.value) || 0)
  return wish + dollar + lebanese
})

const overpaidLbp = computed(() => Math.max(0, paidLbp.value - totalLbp.value))
const underpaidLbp = computed(() => Math.max(0, totalLbp.value - paidLbp.value))
const isOverpaid = computed(() => overpaidLbp.value > 0)

const hintBaseLbp = computed(() => (isOverpaid.value ? overpaidLbp.value : underpaidLbp.value))

function splitRemainingLbp(remaining, dollarMultiple = 1) {
  const rate = state.exchangeRate
  if (remaining <= 0 || rate <= 0) {
    return { dollars: 0, lbp: Math.max(0, Math.round(remaining)) }
  }
  const maxDollars = Math.floor(remaining / rate / dollarMultiple) * dollarMultiple
  const lbp = Math.round(remaining - maxDollars * rate)
  return { dollars: maxDollars, lbp }
}

const hintExact = computed(() => splitRemainingLbp(hintBaseLbp.value, 1))

function syncPaymentToReceipt() {
  const wishVal = Number(payWishInput.value) || 0
  props.receipt.payWish = payWishIsDollar.value ? roundToTwo(wishVal) : Math.round(wishVal)
  props.receipt.isPayWishDollar = payWishIsDollar.value
  props.receipt.payDollar = roundToTwo(Number(payDollarInput.value) || 0)
  props.receipt.payLebanese = Math.round(Number(payLebaneseInput.value) || 0)
  props.receipt.returnedToUserValue = overpaidLbp.value
}

function togglePayWishCurrency() {
  const current = Number(payWishInput.value) || 0
  if (current > 0) {
    if (payWishIsDollar.value) {
      payWishInput.value = String(Math.round(current * state.exchangeRate))
    } else {
      payWishInput.value = String(roundToTwo(current / state.exchangeRate))
    }
  }
  payWishIsDollar.value = !payWishIsDollar.value
  syncPaymentToReceipt()
}

function onPayWishInput(event) {
  payWishInput.value = event.target.value
  syncPaymentToReceipt()
}

function onPayDollarInput(event) {
  payDollarInput.value = event.target.value
  syncPaymentToReceipt()
}

function onPayLebaneseInput(event) {
  payLebaneseInput.value = event.target.value
  syncPaymentToReceipt()
}

function formatSplitHint({ dollars, lbp }) {
  const dollarLabel = state.lang === 'ar' ? 'دولار' : 'USD'
  const lbpFormatted = Math.round(lbp).toLocaleString('en-US')
  const lbpLabel = state.lang === 'ar' ? 'ل.ل.' : 'LBP'
  const prefix = isOverpaid.value ? $t('youShouldReturn') : $t('remainingIs')
  if (state.lang === 'ar') {
    // Isolate numeric segments so Arabic RTL doesn't scramble amounts
    return `${prefix} \u2066${dollars}\u2069 ${dollarLabel} و \u2066${lbpFormatted}\u2069 ${lbpLabel}`
  }
  return `${prefix} ${dollars} ${dollarLabel} and ${lbpFormatted} ${lbpLabel}`
}

function formatTotalLbpHint(totalLbpValue) {
  const lbpFormatted = Math.round(totalLbpValue).toLocaleString('en-US')
  const lbpLabel = state.lang === 'ar' ? 'ل.ل.' : 'LBP'
  const prefix = isOverpaid.value ? $t('youShouldReturn') : $t('remainingIs')
  if (state.lang === 'ar') {
    return `${prefix} \u2066${lbpFormatted}\u2069 ${lbpLabel}`
  }
  return `${prefix} ${lbpFormatted} ${lbpLabel}`
}

/** Total in the other currency (USD when the receipt is LBP, and vice versa). */
const totalSecondary = computed(() => {
  const total = Number(props.receipt.total)
  const rate = Number(state.exchangeRate)
  if (!Number.isFinite(total) || total <= 0 || !(rate > 0)) return ''
  if (isDollarCurrency(receiptCurrency())) {
    return `${Math.round(total * rate).toLocaleString('en-US')} ${state.lang === 'ar' ? 'ل.ل.' : 'LBP'}`
  }
  return `$${(total / rate).toFixed(2)}`
})

const getCurrencySymbol = () => {
  if (isDollarCurrency(receiptCurrency())) {
    return state.lang === 'ar' ? 'دولار' : 'USD'
  }
  return state.lang === 'ar' ? 'ل.ل.' : 'LBP'
}

const formatPrice = (price) => {
  if (!price && price !== 0) return '0'
  const numPrice = typeof price === 'number' ? price : parseFloat(price)
  // Already in receipt currency
  const displayValue = numPrice

  let formattedValue
  let currencySymbol

  if (isDollarCurrency(receiptCurrency())) {
    formattedValue = Number(displayValue).toFixed(2)
    currencySymbol = state.lang === 'ar' ? 'دولار' : 'USD'
  } else {
    formattedValue = Math.round(displayValue).toLocaleString('en-US')
    currencySymbol = state.lang === 'ar' ? 'ل.ل.' : 'LBP'
  }

  if (state.lang === 'ar') {
    return `${currencySymbol}\u200E ${formattedValue}`
  }
  return `${formattedValue} ${currencySymbol}`
}

function validatePayment() {
  const total = totalLbp.value
  const paid = paidLbp.value
  const returned = overpaidLbp.value

  if (paid < total) {
    return $t('receiptPaymentInvalid')
  }

  if (paid - returned !== total) {
    return $t('receiptPaymentInvalid')
  }

  return null
}

function handleSave() {
  syncPaymentToReceipt()
  props.receipt.returnedToUserValue = overpaidLbp.value

  const error = validatePayment()
  if (error) {
    if (typeof $notification === 'function') {
      $notification(error, 'error', 5000)
    }
    return
  }
  syncPaymentToReceipt()
  emit('save')
}

function closeDialog() {
  emit('update:modelValue', false)
}

const rawTotalBeforeReceiptDiscount = computed(() =>
  props.receipt.receiptItems.reduce((sum, item) => sum + (Number(item.subTotal) || 0), 0)
)

function getReceiptDiscountMax() {
  if (props.receipt.isReceiptDiscountPercent) return 100
  return rawTotalBeforeReceiptDiscount.value
}

function clampReceiptDiscountValue(value) {
  const max = getReceiptDiscountMax()
  const clamped = Math.max(0, Math.min(max, value))
  return roundDiscountForCurrency(clamped)
}

function getReceiptDiscountDisplayValue() {
  return roundDiscountForCurrency(props.receipt.receiptDiscount ?? 0)
}

const toggleReceiptDiscountType = () => {
  props.receipt.isReceiptDiscountPercent = !props.receipt.isReceiptDiscountPercent
  props.receipt.receiptDiscount = 0
  recalcReceiptTotal()
}

const onReceiptDiscountFocus = (event) => {
  event.target.select()
}

const onReceiptDiscountBlur = () => {
  const val = Number(props.receipt.receiptDiscount)
  props.receipt.receiptDiscount = isNaN(val) ? 0 : clampReceiptDiscountValue(val)
  recalcReceiptTotal()
}

const updateReceiptDiscount = (event) => {
  let value = parseFloat(event.target.value)
  if (isNaN(value)) value = 0
  props.receipt.receiptDiscount = clampReceiptDiscountValue(value)
  recalcReceiptTotal()
}
</script>

<style scoped>
.pay-receipt-dialog {
  background: #ffffff;
  border-radius: 16px;
  padding: 0.75rem 1.25rem 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: 100%;
  box-sizing: border-box;
  max-height: calc(100vh - 24px);
  max-height: calc(100dvh - 24px);
  overflow-y: auto;
}

.pay-dialog-header {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 2.25rem;
}

.pay-dialog-title {
  flex: 1;
  font-size: 1.25rem;
  font-weight: 700;
  color: #1a1a1a;
  text-align: center;
  line-height: 1.2;
}

.pay-dialog-close-btn,
.pay-dialog-header-spacer {
  width: 2.5rem;
  height: 2.5rem;
  flex-shrink: 0;
}

.pay-dialog-close-btn {
  color: #666;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.order-summary {
  border-radius: 12px;
  padding: 0.65rem 1rem;
  background-image: linear-gradient(135deg, #197783, #32d8ee);
  color: #ffffff;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  padding: 0.15rem 0;
}

.summary-row.total-row {
  font-weight: 700;
  font-size: 1.125rem;
}

.summary-label {
  font-size: 1.125rem;
  font-weight: 600;
  color: #ffffff;
  text-align: start;
}

/* Fixed visual order in both languages: LBP | USD */
.summary-amounts {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
  direction: ltr;
}

.summary-divider {
  flex-shrink: 0;
  width: 1.5px;
  height: 1.25rem;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.5);
}

.summary-secondary {
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: rgba(255, 255, 255, 0.85);
  white-space: nowrap;
  direction: ltr;
  unicode-bidi: isolate;
}

.summary-amounts .summary-value {
  line-height: 1;
}

.summary-value {
  font-size: 1.125rem;
  font-weight: 600;
  color: #ffffff;
  font-variant-numeric: tabular-nums;
  direction: ltr;
  unicode-bidi: isolate;
  text-align: end;
}

.total-discount-section {
  width: 100%;
  box-sizing: border-box;
  background-color: #ffffff;
  border-radius: 12px;
  padding: 0.55rem 0.75rem;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border: 1px solid rgba(25, 119, 131, 0.15);
}

.total-discount-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
  flex: 1 1 auto;
}

.total-discount-controls {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.discount-label {
  font-size: 1rem;
  color: #1a1a1a;
  font-weight: 700;
  white-space: nowrap;
  text-align: start;
}

.discount-toggle-btn {
  min-width: 3.5rem;
  width: auto;
  height: 1.75rem;
  padding-inline: 0.5rem;
  background-color: #fafafa;
  border-radius: 1rem;
  color: #666;
  font-size: 0.75rem;
  font-weight: 600;
}

.discount-input {
  width: 7rem;
  max-width: 30vw;
  text-align: center;
  font-weight: 600;
  font-size: 0.85rem;
  border-radius: 1rem;
  background: #fafafa;
  outline: none;
  padding: 0.35rem 0.5rem;
  border: 1px solid transparent;
  appearance: textfield;
  -moz-appearance: textfield;
  direction: ltr;
  unicode-bidi: isolate;
}

.discount-input::-webkit-outer-spin-button,
.discount-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.discount-input:focus {
  border-color: #00bcd4;
}

.wish-payment-row,
.payment-fields {
  width: 100%;
}

.payment-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.65rem;
}

.payment-field-block {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.payment-field-label {
  font-size: 0.72rem;
  font-weight: 600;
  color: rgba(0, 0, 0, 0.55);
  text-align: start;
}

.payment-input-wrap {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 0.35rem;
  border-radius: 12px;
  background:
    linear-gradient(#ffffff, #ffffff) padding-box,
    linear-gradient(135deg, #2293a1, #32d8ee) border-box;
  border: 1px solid transparent;
  overflow: hidden;
  padding: 0 0.55rem;
  min-height: 42px;
  box-sizing: border-box;
}

.payment-input-wrap:focus-within {
  box-shadow: 0 0 0 3px rgba(44, 140, 242, 0.22);
}

.wish-symbol {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  font-weight: 800;
  color: #ffffff;
  background: linear-gradient(135deg, #d32f2f, #f44336);
}

.wish-currency-toggle {
  flex-shrink: 0;
  min-width: 3.25rem;
  width: auto;
  height: 1.75rem;
  padding-inline: 0.35rem;
  background-color: #fafafa;
  border-radius: 1rem;
  color: #666;
  font-size: 0.7rem;
  font-weight: 600;
}

.payment-symbol-icon {
  flex-shrink: 0;
}

.dollar-symbol-icon {
  color: #29b6f6;
}

.lbp-symbol {
  flex-shrink: 0;
  font-size: 0.65rem;
  font-weight: 700;
  color: #197783;
  white-space: nowrap;
}

.payment-input {
  flex: 1 1 auto;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  text-align: center;
  font-size: 0.9rem;
  font-weight: 600;
  color: #1a1a1a;
  appearance: textfield;
  -moz-appearance: textfield;
  direction: ltr;
  unicode-bidi: isolate;
}

.payment-input::-webkit-outer-spin-button,
.payment-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.rate-hint {
  display: flex;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 0.4rem;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  background: rgba(44, 140, 242, 0.06);
  color: rgba(0, 0, 0, 0.58);
  font-size: 0.78rem;
  text-align: start;
  line-height: 1.35;
}

.rate-hint-icon {
  color: #2c8cf2;
  flex-shrink: 0;
  margin-top: 1px;
}

.rate-hint-text {
  flex: 1 1 auto;
  min-width: 0;
  text-align: start;
  unicode-bidi: plaintext;
}

.pay-dialog-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
  margin-top: 0.25rem;
}

.pay-dialog-btn {
  width: 100%;
  height: 44px;
  border-radius: 12px;
  font-weight: 700;
}

.save-btn {
  background-image: linear-gradient(135deg, #197783, #32d8ee) !important;
  color: #ffffff !important;
}

.drawer-btn {
  border-color: #197783 !important;
  color: #197783 !important;
}

@media (min-width: 768px) {
  .pay-receipt-dialog {
    padding: 0.85rem 1.75rem 1.5rem;
    gap: 0.85rem;
  }

  .pay-dialog-title {
    font-size: 1.35rem;
  }

  .payment-fields {
    gap: 0.75rem;
  }
}

@media (min-width: 1024px) {
  .pay-receipt-dialog {
    padding: 1rem 2rem 1.25rem;
  }

  .pay-dialog-btn {
    height: 48px;
    font-size: 0.95rem;
  }

  .order-summary,
  .total-discount-section {
    padding: 0.7rem 1rem;
  }

  .payment-input-wrap {
    min-height: 46px;
  }
}

@media (max-width: 420px) {
  .payment-fields,
  .pay-dialog-actions {
    grid-template-columns: 1fr;
  }

  .discount-input {
    width: 5.5rem;
  }
}
</style>

<style>
.pay-receipt-dialog-overlay {
  align-items: center !important;
  justify-content: center !important;
  border-radius: 16px !important;
  overflow: hidden;
  margin: 12px !important;
}

.pay-receipt-dialog-overlay .v-overlay__content,
.v-overlay__content.pay-receipt-dialog-overlay {
  border-radius: 16px !important;
  overflow: hidden !important;
  width: 100% !important;
}
</style>
