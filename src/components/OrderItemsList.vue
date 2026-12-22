<template>
  <div class="order-items-container">
    <header v-if="orderedCart.length > 0" class="oil-top">
      <div class="oil-title-row">
        <span class="oil-title">{{ $t('cart') }}</span>
        <span class="oil-count">{{ orderedCart.length }}</span>
      </div>

      <div class="order-items-list-header">
        <v-btn
          color="primary"
          variant="flat"
          class="order-header-btn add-items-action-btn"
          prepend-icon="mdi-cash-register"
          @click="openPayDialog"
        >
          {{ $t('payReceipt') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          class="order-header-btn add-items-action-btn oil-draft-btn"
          prepend-icon="mdi-file-document-edit-outline"
          @click="handleSaveDraft"
        >
          {{ $t('saveDraft') }}
        </v-btn>
      </div>

      <div class="customer-name-row" :dir="state.dir">
        <v-text-field
          v-model="receipt.customerName"
          variant="outlined"
          density="compact"
          hide-details
          class="customer-name-field"
          :class="{ 'customer-name-field-rtl': state.dir === 'rtl' }"
          :placeholder="$t('customerNamePlaceholder')"
          :prepend-inner-icon="state.dir === 'ltr' ? 'mdi-account-outline' : undefined"
          :append-inner-icon="state.dir === 'rtl' ? 'mdi-account-outline' : undefined"
        />
      </div>
    </header>

    <div class="order-items-list">
      <article
        v-for="item in orderedCart"
        :key="item.id"
        class="order-item-card"
        :class="{ 'order-item-card--cost': userStore.isAdmin }"
        @click="openCostDialog(item)"
      >
        <div class="order-item-image">
          <v-img
            v-if="getItemImage(item.id)"
            :src="getItemImage(item.id)"
            :alt="getItemName(item)"
            cover
            class="item-thumbnail"
          />
          <div v-else class="item-thumbnail-placeholder">
            <v-icon size="18">mdi-package-variant</v-icon>
          </div>
        </div>

        <div class="order-item-content">
          <div class="order-item-main-row">
            <div class="order-item-details">
              <div class="order-item-header">
                <span class="order-item-name">{{ getItemName(item) }}</span>
              </div>
              <div class="order-item-price">{{ formatPrice(item.unit) }}</div>
            </div>

            <div class="order-item-quantity" @click.stop>
              <div class="quantity-controls">
                <v-btn
                  icon
                  size="small"
                  variant="text"
                  @click="decreaseQuantity(item)"
                  class="quantity-btn"
                >
                  <v-icon size="16">mdi-minus</v-icon>
                </v-btn>
                <input
                  type="text"
                  inputmode="numeric"
                  class="quantity-value"
                  dir="ltr"
                  :value="item.qty || 1"
                  @input="updateQuantity(item, $event)"
                  @blur="validateQuantity(item)"
                  min="1"
                />
                <v-btn
                  icon
                  size="small"
                  variant="text"
                  @click="increaseQuantity(item)"
                  class="quantity-btn"
                >
                  <v-icon size="16">mdi-plus</v-icon>
                </v-btn>
              </div>
            </div>
          </div>

          <div class="order-item-discount-line" @click.stop>
            <span class="discount-label">{{ $t('discount') }}</span>
            <v-btn
              variant="text"
              size="x-small"
              class="discount-toggle-btn"
              @click.stop="toggleDiscountType(item)"
            >
              {{ item.discountType === 'amount' ? getCurrencySymbol() : '%' }}
            </v-btn>
            <input
              type="text"
              inputmode="decimal"
              class="discount-input"
              dir="ltr"
              :value="getDiscountValue(item)"
              @input="updateDiscount(item, $event)"
              @blur="validateDiscount(item)"
              :min="0"
              :max="getDiscountMax(item)"
              placeholder="0"
            />
            <span class="oil-line-gap" aria-hidden="true"></span>
            <span class="subtotal-value">{{ formatPrice(item.total) }}</span>
          </div>
        </div>
      </article>

      <div v-if="orderedCart.length === 0" class="empty-cart">
        <div class="empty-cart-orb">
          <v-icon size="36">mdi-cart-outline</v-icon>
        </div>
        <p class="empty-cart-title">{{ $t('emptyCart') }}</p>
        <p class="empty-cart-hint">{{ $t('emptyCartScanHint') }}</p>
      </div>
    </div>

    <div class="order-summary">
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

    <PayReceiptDialog
      v-model="showPayDialog"
      :receipt="receipt"
      @save="handleSaveFromDialog"
      @open-drawer="handleOpenDrawer"
    />
    <OrderItemCostDialog
      v-model="showCostDialog"
      :item="costItem"
    />
  </div>
</template>

<script setup>
import { computed, inject, reactive, ref, watch } from 'vue'
import { useState } from '../store/state'
import { translations } from '../i18n/translations'
import PayReceiptDialog from './PayReceiptDialog.vue'
import { openCashDrawer, printerErrorKey } from '../print/thermalPrinter'
import OrderItemCostDialog from './OrderItemCostDialog.vue'
import { useUserStore } from '../store/user'
import { useHardwareBarcode } from '../composables/useHardwareBarcode'
import { useBarcodeCart } from '../composables/useBarcodeCart'
import { CurrencyEnum } from '../constants/enums'
import {
  isDollarCurrency,
  roundForCurrency,
  uiCurrencyToEnum,
  enumToUiCurrency,
  unitPriceInReceiptCurrency
} from '../constants/currency'

// Receipt structure matching backend ReceiptRequestDTO
const receipt = reactive({
  total: 0,
  currency: CurrencyEnum.DOLLAR,
  isReceiptDiscountPercent: true,
  receiptDiscount: 0, // % or amount in receipt currency
  payWish: 0,
  isPayWishDollar: true,
  payDollar: 0,
  payLebanese: 0,
  returnedToUserValue: 0,
  customerName: '',
  receiptItems: [] // each item: { itemId, quantity, itemDiscount, isDiscountPercent, subTotal }
})

const showPayDialog = ref(false)
const showCostDialog = ref(false)
const costItem = ref(null)
const userStore = useUserStore()
const draftReceiptId = ref(null)
/** Units already reserved on stock by the loaded draft, keyed by item id. */
const draftReservedByItemId = reactive({})
/** Catalog rows (name, price, image) for items currently in the cart, keyed by item id. */
const cartCatalog = reactive({})

const emit = defineEmits(['place-order', 'save-draft'])

const state = useState()
const $t = (key) => translations[state.lang]?.[key] || key
const $notification = inject('$notification')

function catalogAvailableStock(itemId) {
  const raw = getCatalogItem(itemId)?.availableStock
  if (raw == null || raw === '') return null
  const stock = Number(raw)
  if (!Number.isFinite(stock)) return null
  const reserved = Number(draftReservedByItemId[String(itemId)]) || 0
  return stock + reserved
}

function notifyInsufficientStock() {
  if (typeof $notification === 'function') {
    $notification($t('insufficientStock'), 'error', 2800)
  }
}

function canSellQuantity(itemId, quantity) {
  const stock = catalogAvailableStock(itemId)
  return stock == null || quantity <= stock
}

function syncCurrencyFromUi(currency) {
  const newEnum = uiCurrencyToEnum(currency)
  const wasDollar = isDollarCurrency(receipt.currency)
  const newIsDollar = isDollarCurrency(newEnum)
  if (wasDollar !== newIsDollar) {
    const rate = Number(state.exchangeRate) || 1
    receipt.receiptItems.forEach((ri) => {
      if (!ri.isDiscountPercent) {
        const val = Number(ri.itemDiscount) || 0
        ri.itemDiscount = roundForCurrency(
          newIsDollar ? val / rate : val * rate,
          newEnum
        )
      }
    })
    if (!receipt.isReceiptDiscountPercent) {
      const val = Number(receipt.receiptDiscount) || 0
      receipt.receiptDiscount = roundForCurrency(
        newIsDollar ? val / rate : val * rate,
        newEnum
      )
    }
  }
  receipt.currency = newEnum
  receipt.receiptItems.forEach((ri) => recalcReceiptItemSubTotal(ri))
  recalcReceiptTotal()
}

// Sync receipt currency when user toggles USD/LBP
watch(
  () => state.currency,
  (currency) => {
    syncCurrencyFromUi(currency)
  },
  { immediate: true }
)

// Make formatPrice reactive to currency and language changes
state.currency
state.lang
state.exchangeRate

function getCatalogItem(itemId) {
  return cartCatalog[String(itemId)] || null
}

function syncCatalogStock(items) {
  if (!Array.isArray(items)) return
  items.forEach((item) => {
    if (item?.id == null || item.availableStock == null) return
    const key = String(item.id)
    if (!cartCatalog[key]) return
    cartCatalog[key] = { ...cartCatalog[key], availableStock: item.availableStock }
  })
}

function getUnitPrice(itemId) {
  const item = getCatalogItem(itemId)
  if (!item) return 0
  return unitPriceInReceiptCurrency(
    item.sellingPrice ?? item.sellingPriceDollar ?? 0,
    item.sellingCurrency,
    receipt.currency,
    state.exchangeRate
  )
}

/** Round discount for display/storage: USD = 2 decimals, LBP = integer */
function roundDiscountForCurrency(val) {
  return roundForCurrency(val, receipt.currency)
}

function recalcReceiptItemSubTotal(ri) {
  const unitPrice = getUnitPrice(ri.itemId) // receipt currency
  const qty = ri.quantity || 1
  if (ri.isDiscountPercent) {
    const factor = 1 - (Number(ri.itemDiscount) || 0) / 100
    ri.subTotal = roundForCurrency(Math.max(0, qty * unitPrice * factor), receipt.currency)
  } else {
    const discount = Number(ri.itemDiscount) || 0
    const unitAfter = Math.max(0, unitPrice - discount)
    ri.subTotal = roundForCurrency(qty * unitAfter, receipt.currency)
  }
}

/** Move receipt item so it appears first in the list (top). LTR: move to front; RTL: move to end (before reverse) */
function moveReceiptItemToFront(ri) {
  const idx = receipt.receiptItems.indexOf(ri)
  if (idx === -1) return
  receipt.receiptItems.splice(idx, 1)
  if (state.dir === 'rtl') {
    receipt.receiptItems.push(ri)
  } else {
    receipt.receiptItems.unshift(ri)
  }
}

function recalcReceiptTotal() {
  receipt.currency = uiCurrencyToEnum(state.currency)
  const rawTotal = receipt.receiptItems.reduce((sum, item) => sum + (Number(item.subTotal) || 0), 0)
  let result
  if (receipt.isReceiptDiscountPercent) {
    const factor = 1 - (Number(receipt.receiptDiscount) || 0) / 100
    result = rawTotal * factor
  } else {
    const entered = Number(receipt.receiptDiscount) || 0
    result = rawTotal - Math.min(entered, rawTotal)
  }
  receipt.total = roundForCurrency(Math.max(0, result), receipt.currency)
}

/**
 * Add item to cart (receipt). If item already in receiptItems, increment quantity and recalc. Otherwise add new line.
 * @param {Object} item - Catalog item with id, sellingPrice, sellingCurrency, nameAr, nameEn, etc.
 */
function addItemToCart(item) {
  if (!item || item.id == null) return false
  cartCatalog[String(item.id)] = item
  const existing = receipt.receiptItems.find(ri => ri.itemId === item.id)
  const nextQty = existing ? (existing.quantity || 1) + 1 : 1
  if (!canSellQuantity(item.id, nextQty)) {
    notifyInsufficientStock()
    return false
  }
  if (existing) {
    existing.quantity = nextQty
    recalcReceiptItemSubTotal(existing)
    moveReceiptItemToFront(existing)
  } else {
    const newItem = {
      itemId: item.id,
      quantity: 1,
      itemDiscount: 0,
      isDiscountPercent: true,
      subTotal: getUnitPrice(item.id)
    }
    if (state.dir === 'rtl') {
      receipt.receiptItems.push(newItem)
    } else {
      receipt.receiptItems.unshift(newItem)
    }
  }
  recalcReceiptTotal()
  return true
}

function clearDraftReserved() {
  Object.keys(draftReservedByItemId).forEach((key) => delete draftReservedByItemId[key])
}

function clearReceipt() {
  draftReceiptId.value = null
  clearDraftReserved()
  receipt.total = 0
  receipt.isReceiptDiscountPercent = true
  receipt.receiptDiscount = 0
  receipt.payWish = 0
  receipt.isPayWishDollar = true
  receipt.payDollar = 0
  receipt.payLebanese = 0
  receipt.returnedToUserValue = 0
  receipt.customerName = ''
  receipt.currency = uiCurrencyToEnum(state.currency)
  receipt.receiptItems = []
  Object.keys(cartCatalog).forEach((key) => delete cartCatalog[key])
}

const getItemImage = (itemId) => {
  return getCatalogItem(itemId)?.image || null
}

const getItemName = (item) => {
  return state.lang === 'ar' ? (item.nameAr ?? '') : (item.nameEn ?? '')
}

const { ingestBarcode } = useBarcodeCart({
  addItem: addItemToCart,
  getItemName,
  $t,
  requireAvailableStock: () => !draftReceiptId.value
})

function onBarcodeDecoded(code) {
  ingestBarcode(code)
}

useHardwareBarcode(onBarcodeDecoded, {
  enabled: computed(() => !showPayDialog.value && !showCostDialog.value)
})

// Display list: merge receiptItems with cached catalog item
const orderedCart = computed(() => {
  const list = receipt.receiptItems.map(ri => {
    const catalog = getCatalogItem(ri.itemId) || {}
    const unit = getUnitPrice(ri.itemId)
    return {
      id: ri.itemId,
      nameAr: catalog.nameAr,
      nameEn: catalog.nameEn,
      sellingPrice: catalog.sellingPrice,
      sellingCurrency: catalog.sellingCurrency,
      qty: ri.quantity,
      unit,
      discountType: ri.isDiscountPercent ? 'percentage' : 'amount',
      discountPercent: ri.isDiscountPercent ? (Number(ri.itemDiscount) || 0) : 0,
      discountAmount: ri.isDiscountPercent ? 0 : (Number(ri.itemDiscount) || 0),
      total: Number(ri.subTotal) || 0
    }
  })
  return state.dir === 'rtl' ? [...list].reverse() : list
})

const subtotal = computed(() => {
  return receipt.receiptItems.reduce((sum, ri) => {
    const unitPrice = getUnitPrice(ri.itemId)
    return sum + (ri.quantity || 0) * unitPrice
  }, 0)
})

const totalDiscount = computed(() => {
  return receipt.receiptItems.reduce((sum, ri) => {
    const unitPrice = getUnitPrice(ri.itemId)
    const lineBefore = (ri.quantity || 0) * unitPrice
    const discountAmount = ri.isDiscountPercent
      ? (lineBefore * (Number(ri.itemDiscount) || 0)) / 100
      : Math.min((Number(ri.itemDiscount) || 0) * (ri.quantity || 0), lineBefore)
    return sum + discountAmount
  }, 0)
})


const cartQuantityByItemId = computed(() => {
  const quantities = {}
  receipt.receiptItems.forEach((ri) => {
    quantities[String(ri.itemId)] = Number(ri.quantity) || 0
  })
  return quantities
})

defineExpose({
  addItemToCart,
  clearReceipt,
  loadDraft,
  syncCatalogStock,
  receipt,
  draftReceiptId,
  cartQuantityByItemId,
  draftReservedByItemId
})

const getCurrencySymbol = () => {
  if (isDollarCurrency(receipt.currency)) {
    return state.lang === 'ar' ? 'دولار' : 'USD'
  }
  return state.lang === 'ar' ? 'ل.ل.' : 'LBP'
}

/** Cart total in the other currency (USD when the receipt is LBP, and vice versa). */
const totalSecondary = computed(() => {
  const total = Number(receipt.total)
  const rate = Number(state.exchangeRate)
  if (!Number.isFinite(total) || total <= 0 || !(rate > 0)) return ''
  if (isDollarCurrency(receipt.currency)) {
    return `${Math.round(total * rate).toLocaleString('en-US')} ${state.lang === 'ar' ? 'ل.ل.' : 'LBP'}`
  }
  return `$${(total / rate).toFixed(2)}`
})

const formatPrice = (price) => {
  if (!price && price !== 0) return '0'
  const numPrice = typeof price === 'number' ? price : parseFloat(price)
  // Values are already in receipt currency — do not multiply by rate again
  const displayValue = numPrice

  let formattedValue
  let currencySymbol

  if (isDollarCurrency(receipt.currency)) {
    formattedValue = Number(displayValue).toFixed(2)
    currencySymbol = state.lang === 'ar' ? 'دولار' : 'USD'
  } else {
    formattedValue = Math.round(displayValue).toLocaleString('en-US')
    currencySymbol = state.lang === 'ar' ? 'ل.ل.' : 'LBP'
  }

  // In Arabic (RTL), use left-to-right mark to keep currency on the right
  if (state.lang === 'ar') {
    return `${currencySymbol}\u200E ${formattedValue}`
  }

  return `${formattedValue} ${currencySymbol}`
}

function getReceiptItem(itemId) {
  return receipt.receiptItems.find(ri => ri.itemId === itemId)
}

const increaseQuantity = (item) => {
  const ri = getReceiptItem(item.id)
  if (!ri) return
  const currentQty = Number(ri.quantity) || 1
  const nextQty = currentQty + 1
  if (!canSellQuantity(item.id, nextQty)) {
    notifyInsufficientStock()
    return
  }
  ri.quantity = nextQty
  recalcReceiptItemSubTotal(ri)
  recalcReceiptTotal()
}

const decreaseQuantity = (item) => {
  const ri = getReceiptItem(item.id)
  if (!ri) return
  const currentQty = Number(ri.quantity) || 1
  if (currentQty > 1) {
    ri.quantity = currentQty - 1
    recalcReceiptItemSubTotal(ri)
    recalcReceiptTotal()
  } else {
    receipt.receiptItems = receipt.receiptItems.filter(r => r.itemId !== item.id)
    recalcReceiptTotal()
  }
}

const updateQuantity = (item, event) => {
  const value = parseInt(event.target.value, 10)
  if (value > 0) {
    const ri = getReceiptItem(item.id)
    if (ri) {
      if (!canSellQuantity(item.id, value)) {
        notifyInsufficientStock()
        event.target.value = ri.quantity
        return
      }
      ri.quantity = value
      recalcReceiptItemSubTotal(ri)
      recalcReceiptTotal()
    }
  }
}

const validateQuantity = (item) => {
  const ri = getReceiptItem(item.id)
  if (!ri || ri.quantity >= 1) return
  ri.quantity = 1
  recalcReceiptItemSubTotal(ri)
  recalcReceiptTotal()
}


const getDiscountValue = (item) => {
  if (!item.discountType || item.discountType === 'percentage') {
    return roundDiscountForCurrency(item.discountPercent || 0)
  }
  return roundDiscountForCurrency(item.discountAmount || 0)
}

/** Max value for discount input: 100 for %, or unit price in receipt currency for amount (per-unit discount) */
function getDiscountMax(item) {
  if (!item) return 100
  if (!item.discountType || item.discountType === 'percentage') {
    return 100
  }
  return Number(item.unit ?? getUnitPrice(item.id) ?? 0) || 0
}

const toggleDiscountType = (item) => {
  const ri = getReceiptItem(item.id)
  if (!ri) return
  if (ri.isDiscountPercent) {
    ri.isDiscountPercent = false
    ri.itemDiscount = 0
  } else {
    ri.isDiscountPercent = true
    ri.itemDiscount = 0
  }
  recalcReceiptItemSubTotal(ri)
  recalcReceiptTotal()
}

const updateDiscount = (item, event) => {
  const value = parseFloat(event.target.value)
  const ri = getReceiptItem(item.id)
  if (!ri) return
  ri.itemDiscount = isNaN(value) ? 0 : value
  recalcReceiptItemSubTotal(ri)
  recalcReceiptTotal()
}

const validateDiscount = (item) => {
  const ri = getReceiptItem(item.id)
  if (!ri) return
  const maxPerUnit = getUnitPrice(ri.itemId)
  if (ri.isDiscountPercent) {
    if (ri.itemDiscount < 0) ri.itemDiscount = 0
    if (ri.itemDiscount > 100) ri.itemDiscount = 100
  } else {
    if (ri.itemDiscount < 0) ri.itemDiscount = 0
    if (ri.itemDiscount > maxPerUnit) ri.itemDiscount = maxPerUnit
  }
  ri.itemDiscount = roundDiscountForCurrency(ri.itemDiscount)
  recalcReceiptItemSubTotal(ri)
  recalcReceiptTotal()
}

function chargedUnitPrice(item) {
  const unit = Number(item?.unit) || 0
  if (item?.discountType === 'amount') {
    return Math.max(0, unit - (Number(item.discountAmount) || 0))
  }
  const percent = Number(item?.discountPercent) || 0
  return Math.max(0, unit * (1 - percent / 100))
}

function openCostDialog(item) {
  if (!userStore.isAdmin || item?.id == null) return
  const unit = Number(item.unit) || 0
  const charged = chargedUnitPrice(item)
  costItem.value = {
    id: item.id,
    nameAr: item.nameAr || '',
    nameEn: item.nameEn || '',
    quantity: item.qty || 1,
    unitPrice: charged,
    listPrice: unit,
    currency: receipt.currency,
    discounted: Math.abs(charged - unit) > 0.0001
  }
  showCostDialog.value = true
}

const openPayDialog = () => {
  if (orderedCart.value.length === 0) return
  showPayDialog.value = true
}

const handleSaveFromDialog = () => {
  showPayDialog.value = false
  handlePlaceOrder()
}

const handleOpenDrawer = async () => {
  try {
    await openCashDrawer()
  } catch (e) {
    console.error(e)
    $notification?.($t(printerErrorKey(e, 'drawer')), 'error', 4000)
  }
}

const handlePlaceOrder = () => {
  emit('place-order', {
    receipt: {
      ...receipt,
      id: draftReceiptId.value
    }
  })
}

const handleSaveDraft = () => {
  if (orderedCart.value.length === 0) return
  emit('save-draft', {
    receipt: {
      ...receipt,
      id: draftReceiptId.value
    }
  })
}

function loadDraft({ id, details, items }) {
  clearReceipt()
  draftReceiptId.value = id

  if (details) {
    receipt.customerName = details.customerName || ''
    const currencyEnum =
      details.currency != null
        ? uiCurrencyToEnum(details.currency)
        : uiCurrencyToEnum(details.isReceiptDollar === false ? 'LBP' : 'USD')
    receipt.currency = currencyEnum
    receipt.isReceiptDiscountPercent = details.isReceiptDiscountPercent !== false
    receipt.receiptDiscount = Number(details.receiptDiscount) || 0
    receipt.payWish = Number(details.payWish) || 0
    receipt.isPayWishDollar = details.isPayWishDollar !== false
    receipt.payDollar = Number(details.payDollar) || 0
    receipt.payLebanese = Number(details.payLebanese) || 0
    receipt.returnedToUserValue = Number(details.returnedToUserValue) || 0
    receipt.total = Number(details.total) || 0
    state.currency = enumToUiCurrency(currencyEnum)
    localStorage.setItem('currency', state.currency)
  }

  if (items?.length) {
    items.forEach((row) => {
      if (row.item?.id != null) cartCatalog[String(row.item.id)] = row.item
    })
    receipt.receiptItems = items.map((row) => {
      const itemId = row.item?.id ?? row.itemId
      const reserved = Number(row.reservedQuantity)
      if (itemId != null && Number.isFinite(reserved) && reserved > 0) {
        const key = String(itemId)
        draftReservedByItemId[key] = (Number(draftReservedByItemId[key]) || 0) + reserved
      }
      return {
        itemId,
        quantity: Math.max(1, Number(row.quantity) || 1),
        itemDiscount: Number(row.itemDiscount) || 0,
        isDiscountPercent: row.isDiscountPercent !== false,
        subTotal: Number(row.subTotal) || 0
      }
    })
    receipt.receiptItems.forEach(recalcReceiptItemSubTotal)
    recalcReceiptTotal()
  }
}
</script>

<style scoped>
.order-items-container {
  --oil-ink: #16363a;
  --oil-muted: #5f7a7e;
  --oil-line: rgba(25, 119, 131, 0.16);
  --oil-teal: #197783;
  --oil-teal-bright: #20b4c6;
  --oil-surface: #ffffff;
  --oil-panel: linear-gradient(180deg, #eaf5f6 0%, #f5f9fa 45%, #eef4f5 100%);
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 0.85rem 0.85rem 0.75rem;
  background: var(--oil-panel);
  position: relative;
}

.order-items-container::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 65% 36% at 100% 0%, rgba(50, 216, 238, 0.1), transparent 55%),
    radial-gradient(ellipse 48% 28% at 0% 100%, rgba(25, 119, 131, 0.07), transparent 50%);
}

.oil-top,
.order-items-list,
.order-summary {
  position: relative;
  z-index: 1;
}

.oil-top {
  flex-shrink: 0;
  margin-bottom: 0.7rem;
  animation: oil-fade-in 0.35s ease both;
}

.oil-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.55rem;
  padding: 0 0.2rem;
}

.oil-title {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--oil-muted);
}

.oil-count {
  min-width: 1.55rem;
  height: 1.55rem;
  padding: 0 0.42rem;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 0.75rem;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, var(--oil-teal), var(--oil-teal-bright));
  box-shadow: 0 4px 10px rgba(25, 119, 131, 0.22);
}

.order-items-list-header {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin-bottom: 0.55rem;
  flex-shrink: 0;
}

.customer-name-row {
  margin-bottom: 0.15rem;
  flex-shrink: 0;
}

.customer-name-field :deep(.v-field) {
  border-radius: 14px;
  background: #ffffff;
  transition: box-shadow 0.2s ease, background 0.2s ease;
}

.customer-name-field :deep(.v-field--focused) {
  box-shadow: 0 0 0 3px rgba(32, 180, 198, 0.18);
}

.customer-name-field :deep(.v-field__outline) {
  opacity: 1;
  color: var(--oil-line);
}

.customer-name-field :deep(.v-field__prepend-inner .v-icon),
.customer-name-field :deep(.v-field__append-inner .v-icon) {
  color: var(--oil-teal);
  opacity: 0.9;
}

.customer-name-field-rtl :deep(.v-field__input),
.customer-name-field-rtl :deep(.v-field__input input),
.customer-name-field-rtl :deep(.v-field__input input::placeholder) {
  text-align: right;
}

.order-header-btn {
  flex: 1;
  height: 42px;
  min-height: 42px;
}

.order-items-list {
  flex: 1;
  overflow-y: auto;
  padding-inline: 0.1rem;
  -ms-overflow-style: none;
  scrollbar-width: none;
}

.order-items-list::-webkit-scrollbar {
  display: none;
}

.order-item-card {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  gap: 0.55rem;
  background: var(--oil-surface);
  border: 1px solid rgba(25, 119, 131, 0.1);
  border-left: 3px solid var(--oil-teal);
  border-radius: 14px;
  padding: 0.55rem 0.6rem;
  min-height: 5.75rem;
  margin-bottom: 0.45rem;
  box-shadow: 0 6px 16px rgba(22, 54, 58, 0.05);
  position: relative;
  overflow: hidden;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
  animation: oil-rise 0.3s ease both;
}

.order-item-card:hover {
  transform: translateY(-1px);
  box-shadow: 0 12px 24px rgba(22, 54, 58, 0.08);
  border-color: rgba(32, 180, 198, 0.38);
  border-left-color: var(--oil-teal-bright);
}

.order-item-content {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  gap: 0.4rem;
  justify-content: center;
}

.order-item-main-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 0.45rem;
}

.oil-line-gap {
  flex: 1 1 auto;
  min-width: 0.35rem;
}

.subtotal-value {
  color: var(--oil-teal);
  font-size: 0.78rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  padding: 0.08rem 0.45rem;
  border-radius: 999px;
  background: rgba(25, 119, 131, 0.08);
  white-space: nowrap;
}

.order-item-image {
  width: 3.6rem;
  height: 3.6rem;
  align-self: center;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  background: #e8f2f3;
  box-shadow: inset 0 0 0 1px rgba(25, 119, 131, 0.08);
}

.item-thumbnail {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.item-thumbnail-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #e7f3f5, #f3f8f9);
  color: #8aa8ad;
}

.order-item-details {
  flex: 1;
  min-width: 0;
}

.order-item-header {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin-bottom: 0;
}

.order-item-name {
  flex: 1;
  min-width: 0;
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--oil-ink);
  line-height: 1.2;
  text-align: left;
  display: -webkit-box;
  line-clamp: 2;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.order-item-card--cost {
  cursor: pointer;
}

.order-item-card--cost input {
  cursor: text;
}

.order-item-price {
  font-size: 0.8rem;
  color: var(--oil-muted);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  text-align: left;
  margin: 0;
  line-height: 1.2;
}

.order-item-quantity {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0;
  flex-shrink: 0;
  width: 6.6rem;
}

.quantity-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  background: #f2f7f8;
  border: 1px solid var(--oil-line);
  border-radius: 999px;
  padding: 0.12rem;
  gap: 0.15rem;
}

.discount-controls {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.order-item-discount-line {
  display: flex;
  flex-direction: row;
  align-items: center;
  align-self: stretch;
  width: 100%;
  gap: 0.35rem;
  min-width: 0;
}

.discount-label {
  flex: 0 1 auto;
  min-width: 0;
  text-align: left;
  font-size: 0.72rem;
  color: var(--oil-muted);
  font-weight: 600;
  white-space: nowrap;
}

.discount-toggle-btn {
  width: auto !important;
  min-width: 2.6rem !important;
  height: 1.5rem !important;
  background-color: #eef6f7 !important;
  border: 1px solid var(--oil-line) !important;
  border-radius: 999px !important;
  color: var(--oil-teal) !important;
  font-size: 0.7rem !important;
  font-weight: 700 !important;
  padding: 0 0.4rem !important;
  margin: 0;
  letter-spacing: 0.02em;
}

.discount-toggle-btn:hover {
  background-color: #e2f4f7 !important;
  border-color: rgba(32, 180, 198, 0.45) !important;
}

.discount-input {
  width: 4.4rem;
  flex: 0 0 4.4rem;
  height: 1.5rem;
  box-sizing: border-box;
  text-align: center;
  text-align-last: center;
  direction: ltr;
  font-weight: 600;
  font-size: 0.8rem;
  line-height: normal;
  border: 1px solid var(--oil-line);
  border-radius: 999px;
  background: #f2f7f8;
  outline: none;
  padding: 0;
  color: var(--oil-ink);
  font-variant-numeric: tabular-nums;
  appearance: textfield;
  -moz-appearance: textfield;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.discount-input::-webkit-outer-spin-button,
.discount-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.discount-input:focus {
  border-color: var(--oil-teal-bright);
  background: #fff;
  box-shadow: 0 0 0 3px rgba(32, 180, 198, 0.15);
}

.quantity-btn {
  min-width: 1.5rem !important;
  width: 1.5rem !important;
  height: 1.5rem !important;
  margin: 0 !important;
  background-color: #ffffff !important;
  border: 1px solid transparent;
  border-radius: 999px !important;
  transition: border-color 0.2s, background-color 0.2s, transform 0.15s;
}

.quantity-btn:hover {
  border-color: rgba(32, 180, 198, 0.45);
  background-color: #eefafc !important;
  transform: scale(1.04);
}

.quantity-btn :deep(.v-icon) {
  color: var(--oil-ink);
}

.quantity-value {
  flex: 1;
  min-width: 1.5rem;
  width: 1.7rem;
  height: 1.5rem;
  box-sizing: border-box;
  text-align: center;
  text-align-last: center;
  direction: ltr;
  font-weight: 700;
  font-size: 0.8rem;
  line-height: normal;
  color: var(--oil-ink);
  border: none;
  background: transparent;
  outline: none;
  padding: 0;
  margin: 0;
  font-variant-numeric: tabular-nums;
  appearance: textfield;
  -moz-appearance: textfield;
}

.quantity-value::-webkit-outer-spin-button,
.quantity-value::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.empty-cart {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 3.5rem 1rem;
  color: var(--oil-muted);
  text-align: center;
  width: 100%;
  min-height: 58vh;
  animation: oil-fade-in 0.4s ease both;
}

.empty-cart-orb {
  width: 4.5rem;
  height: 4.5rem;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, rgba(255, 255, 255, 0.95), rgba(232, 244, 246, 0.9));
  border: 1px solid var(--oil-line);
  color: var(--oil-teal);
  box-shadow: 0 10px 24px rgba(25, 119, 131, 0.08);
  animation: oil-pulse 2.8s ease-in-out infinite;
}

.empty-cart-title {
  margin-top: 1.15rem;
  margin-bottom: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--oil-ink);
}

.empty-cart-hint {
  margin: 0.4rem 0 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--oil-muted);
}

.order-summary {
  border-radius: 16px;
  padding: 0.9rem 1.15rem;
  margin-top: 0.55rem;
  background: linear-gradient(135deg, #156974 0%, #1a8f9c 48%, #28c4d6 100%);
  color: #ffffff;
  box-shadow: 0 10px 28px rgba(21, 105, 116, 0.28);
  flex-shrink: 0;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.summary-row.total-row {
  font-weight: 700;
}

.summary-label {
  font-size: 1.05rem;
  color: #ffffff;
  font-weight: 700;
  margin-left: 0.35rem;
}

/* Fixed visual order in both languages: LBP | USD */
.summary-amounts {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
  direction: ltr;
  margin-inline-end: 0.35rem;
}

.summary-amounts .summary-value,
[dir="rtl"] .summary-amounts .summary-value {
  margin: 0;
  line-height: 1;
}

.summary-divider {
  flex-shrink: 0;
  width: 1.5px;
  height: 1.25rem;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.5);
}

.summary-secondary {
  font-size: 0.85rem;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: rgba(255, 255, 255, 0.85);
  white-space: nowrap;
  direction: ltr;
  unicode-bidi: isolate;
}

.summary-value {
  font-size: 1.05rem;
  color: #ffffff;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
  margin-right: 0.35rem;
}

.add-items-action-btn {
  border-radius: 12px !important;
  background-image: linear-gradient(135deg, #197783, #28c4d6) !important;
  color: #ffffff !important;
  box-shadow: 0 6px 14px rgba(25, 119, 131, 0.22) !important;
  letter-spacing: 0.01em;
  transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease !important;
}

.add-items-action-btn:hover {
  filter: brightness(1.05);
  transform: translateY(-1px);
  box-shadow: 0 8px 18px rgba(25, 119, 131, 0.28) !important;
}

.oil-draft-btn {
  background-image: linear-gradient(135deg, #2a6f78, #3aa8b4) !important;
}

.add-items-action-btn :deep(.v-btn__content),
.add-items-action-btn :deep(.v-btn__prepend) {
  color: #ffffff;
  font-weight: 700;
}

@keyframes oil-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes oil-rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes oil-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.04); }
}

/* RTL Support — mirrors original layout via explicit row-reverse */
[dir="rtl"] .order-items-list-header {
  flex-direction: row-reverse;
}

[dir="rtl"] .oil-title-row {
  flex-direction: row-reverse;
}

[dir="rtl"] .order-item-card {
  flex-direction: row-reverse;
  padding: 0.55rem 0.6rem;
  border-left: 1px solid rgba(25, 119, 131, 0.1);
  border-right: 3px solid var(--oil-teal);
}

[dir="rtl"] .order-item-card:hover {
  border-left-color: rgba(32, 180, 198, 0.38);
  border-right-color: var(--oil-teal-bright);
}

[dir="rtl"] .order-item-main-row {
  flex-direction: row-reverse;
}

[dir="rtl"] .order-item-header {
  flex-direction: row-reverse;
}

[dir="rtl"] .order-item-name {
  text-align: right;
}

[dir="rtl"] .order-item-price {
  text-align: right;
  margin-left: 0;
  margin-right: 0;
}

[dir="rtl"] .order-item-discount-line,
[dir="rtl"] .order-item-discount-row {
  flex-direction: row-reverse;
}

[dir="rtl"] .discount-label {
  text-align: right;
}

[dir="rtl"] .order-item-quantity {
  flex-direction: column;
}

[dir="rtl"] .quantity-controls {
  flex-direction: row-reverse;
}

[dir="rtl"] .discount-controls {
  justify-content: flex-end;
}

[dir="rtl"] .discount-toggle-btn {
  margin: 0;
}

[dir="rtl"] .summary-row {
  flex-direction: row-reverse;
}

[dir="rtl"] .summary-label {
  margin-left: 0;
  margin-right: 0.35rem;
}

[dir="rtl"] .summary-value {
  margin-right: 0;
  margin-left: 0.35rem;
}

/* Monitors (same breakpoint as the 6-column item grid) get a taller line than the laptop size above. */
@media (min-width: 1700px) {
  .order-item-card,
  [dir="rtl"] .order-item-card {
    gap: 0.85rem;
    padding: 0.7rem 0.85rem;
    margin-bottom: 0.6rem;
    min-height: 8.5rem;
  }

  .order-item-content {
    gap: 0.55rem;
    justify-content: center;
  }

  .order-item-image {
    width: 6.25rem;
    height: auto;
    min-height: 6.5rem;
    align-self: stretch;
    border-radius: 12px;
  }

  .order-item-name {
    font-size: 1.02rem;
  }

  .order-item-price {
    font-size: 0.9rem;
  }

  .discount-label {
    font-size: 0.82rem;
  }

  .subtotal-value {
    font-size: 0.95rem;
    padding: 0.18rem 0.6rem;
  }

  .discount-input {
    width: 5.2rem;
    flex-basis: 5.2rem;
    height: 2rem;
  }

  .discount-toggle-btn {
    height: 2rem !important;
    min-width: 2.8rem !important;
  }

  .quantity-btn {
    min-width: 1.85rem !important;
    width: 1.85rem !important;
    height: 1.85rem !important;
  }

  .quantity-value {
    height: 1.85rem;
    font-size: 0.95rem;
  }

  .order-item-quantity {
    width: 8rem;
  }
}
</style>
