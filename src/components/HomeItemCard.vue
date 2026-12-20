<template>
  <v-card
    class="item-card"
    :class="{ 'cursor-pointer': clickable, 'hoverable': clickable, 'with-actions': showActions }"
    :ripple="clickable"
    @click="handleClick"
    elevation="0"
  >
    <div class="item-media">
      <v-img
        v-if="imageSrc"
        :src="imageSrc"
        :alt="itemName"
        cover
        class="item-image"
      />
      <div v-else class="item-image-placeholder">
        <v-icon class="placeholder-icon">mdi-package-variant</v-icon>
      </div>

      <div class="item-media-fade" aria-hidden="true"></div>

      <div
        v-if="showStock"
        class="hic-stock"
        :class="[
          `hic-stock--${stockTone}`,
          lang.dir === 'rtl' ? 'hic-stock-rtl' : 'hic-stock-ltr'
        ]"
        :aria-label="stockLabel"
      >
        <span class="hic-stock__label">{{ $t('availableQty') }}</span>
        <span class="hic-stock__qty">{{ stockQty }}</span>
      </div>

      <v-chip
        v-if="showCategory && displayCategory"
        :color="categoryColor"
        size="x-small"
        variant="flat"
        class="category-tag"
        :class="lang.dir === 'rtl' ? 'category-tag-rtl' : 'category-tag-ltr'"
      >
        {{ displayCategory }}
      </v-chip>
    </div>

    <v-card-text class="item-info">
      <div class="item-text">
        <div
          class="item-name"
          :class="lang.dir === 'rtl' ? 'text-right' : 'text-left'"
        >
          {{ itemName }}
        </div>
        <div
          class="item-price"
          :class="lang.dir === 'rtl' ? 'text-right' : 'text-left'"
        >
          {{ formattedPrice }}
        </div>
      </div>
    </v-card-text>

    <div v-if="showActions" class="item-toolbar" @click.stop>
      <div class="group action-tooltip-wrapper">
        <button type="button" class="action-btn label-btn" @click.stop="handlePrintLabel">
          <svg class="action-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
            />
          </svg>
        </button>
        <div class="action-tooltip">{{ $t('printItemLabel') }}</div>
      </div>
      <div class="group action-tooltip-wrapper">
        <button type="button" class="action-btn edit-btn" @click.stop="handleEdit">
          <svg class="action-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
            />
          </svg>
        </button>
        <div class="action-tooltip">{{ $t('editItem') }}</div>
      </div>
      <div class="group action-tooltip-wrapper">
        <button type="button" class="action-btn delete-btn" @click.stop="handleDelete">
          <svg class="action-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
            />
          </svg>
        </button>
        <div class="action-tooltip">{{ $t('delete') }}</div>
      </div>
    </div>
  </v-card>
</template>

<script>
import { computed } from 'vue'
import { useState } from '../store/state'
import { translations } from '../i18n/translations'
import { displayCatalogPrice } from '../constants/currency'

export default {
  name: 'HomeItemCard',
  props: {
    item: {
      type: Object,
      required: true
    },
    categoryColor: {
      type: String,
      default: 'light-blue-lighten-4'
    },
    clickable: {
      type: Boolean,
      default: true
    },
    showActions: {
      type: Boolean,
      default: false
    },
    availableStock: {
      type: Number,
      default: null
    },
    showCategory: {
      type: Boolean,
      default: true
    }
  },
  emits: ['click', 'edit', 'delete', 'print-label'],
  setup(props, { emit }) {
    const state = useState()
    const lang = computed(() => ({
      lang: state.lang,
      dir: state.dir
    }))
    const $t = (key) => translations[state.lang]?.[key] || key

    const itemName = computed(() => {
      if (!props.item) return ''
      return lang.value.lang === 'ar'
        ? (props.item.nameAr || props.item.nameEn)
        : (props.item.nameEn || props.item.nameAr)
    })

    const displayCategory = computed(() => {
      if (!props.item) return ''
      if (props.item.categoryNameAr || props.item.categoryNameEn) {
        return lang.value.lang === 'ar'
          ? (props.item.categoryNameAr || props.item.categoryNameEn || '')
          : (props.item.categoryNameEn || props.item.categoryNameAr || '')
      }
      const cat = (state.categories || []).find(
        (c) => String(c.id) === String(props.item.categoryId)
      )
      if (!cat) return ''
      return lang.value.lang === 'ar'
        ? (cat.nameAr || cat.nameEn || '')
        : (cat.nameEn || cat.nameAr || '')
    })

    const formattedPrice = computed(() => {
      if (!props.item) return '0'
      const priceValue = displayCatalogPrice(
        props.item.sellingPrice,
        props.item.sellingCurrency,
        state.currency,
        state.exchangeRate
      )

      if (!priceValue && priceValue !== 0) return '0'

      let formattedValue
      let currencySymbol

      if (state.currency === 'LBP') {
        formattedValue = Math.round(priceValue).toLocaleString('en-US')
        currencySymbol = state.lang === 'ar' ? 'ل.ل.' : 'LBP'
      } else {
        formattedValue = Number(priceValue).toFixed(2)
        currencySymbol = state.lang === 'ar' ? 'دولار' : 'USD'
      }

      return `${formattedValue} ${currencySymbol}`
    })

    const stockQty = computed(() => {
      if (props.availableStock !== null && props.availableStock !== undefined) {
        const override = Number(props.availableStock)
        return Number.isFinite(override) ? Math.max(0, override) : 0
      }
      const stock = Number(props.item?.availableStock)
      return Number.isFinite(stock) ? Math.max(0, stock) : null
    })

    const showStock = computed(() => stockQty.value !== null)

    const stockTone = computed(() => {
      const qty = Number(stockQty.value)
      if (qty <= 0) return 'zero'
      if (qty <= 3) return 'low'
      return 'ok'
    })

    const stockLabel = computed(() => `${$t('availableQty')}: ${stockQty.value ?? 0}`)

    const imageSrc = computed(() => {
      const image = props.item?.image
      if (!image) return null
      if (image.startsWith('data:image')) {
        return image
      }
      if (image.startsWith('/9j/') || image.startsWith('iVBORw0KGgo')) {
        const prefix = image.startsWith('/9j/') ? 'data:image/jpeg;base64,' : 'data:image/png;base64,'
        return prefix + image
      }
      return image
    })

    const handleClick = () => {
      if (props.clickable) {
        emit('click')
      }
    }

    const handleEdit = () => {
      emit('edit')
    }

    const handleDelete = () => {
      emit('delete')
    }

    const handlePrintLabel = () => {
      emit('print-label')
    }

    return {
      lang,
      itemName,
      displayCategory,
      formattedPrice,
      showStock,
      stockQty,
      stockTone,
      stockLabel,
      imageSrc,
      handleClick,
      handleEdit,
      handleDelete,
      handlePrintLabel
    }
  }
}
</script>

<style scoped>
.item-card {
  --oil-ink: #16363a;
  --oil-muted: #5f7a7e;
  --oil-line: rgba(25, 119, 131, 0.16);
  --oil-teal: #197783;
  --oil-teal-bright: #20b4c6;
  width: 100%;
  height: auto;
  border-radius: 14px;
  overflow: hidden;
  transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  margin: 0;
  border: 1px solid rgba(25, 119, 131, 0.1);
  box-shadow: 0 4px 12px rgba(22, 54, 58, 0.05);
}

.item-card.with-actions {
  overflow: visible;
  position: relative;
  z-index: 1;
}

.item-card.with-actions:hover,
.item-card.with-actions:focus-within {
  z-index: 80;
}

.item-card.with-actions .item-media {
  border-radius: 14px 14px 0 0;
}

.item-card.hoverable:hover {
  transform: translateY(-3px) scale(1.01);
  box-shadow: 0 14px 28px rgba(22, 54, 58, 0.12);
  border-color: rgba(32, 180, 198, 0.4);
}

.item-card.hoverable:hover .item-image {
  transform: scale(1.04);
}

.item-media {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 2;
  flex-shrink: 0;
  overflow: hidden;
  background: linear-gradient(145deg, #f6fafb, #fcfefe);
}

.item-media-fade {
  position: absolute;
  inset-inline: 0;
  bottom: 0;
  height: 42%;
  pointer-events: none;
  background: linear-gradient(180deg, transparent 0%, rgba(22, 54, 58, 0.1) 100%);
}

.item-image-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #b7c9cd;
}

.item-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.35s ease;
}

.placeholder-icon {
  font-size: clamp(1.4rem, 28%, 2.5rem);
  width: clamp(1.4rem, 28%, 2.5rem);
  height: clamp(1.4rem, 28%, 2.5rem);
  color: #b7c9cd !important;
}

.category-tag {
  position: absolute;
  bottom: 0.4rem;
  z-index: 2;
  font-size: 0.62rem !important;
  font-weight: 700 !important;
  letter-spacing: 0.02em;
  max-width: calc(100% - 0.8rem);
  margin: 0 !important;
}

.category-tag-ltr {
  left: 0.4rem;
}

.category-tag-rtl {
  right: 0.4rem;
}

.category-tag.v-chip {
  background: rgba(255, 255, 255, 0.92) !important;
  color: var(--oil-teal) !important;
  box-shadow: 0 2px 8px rgba(22, 54, 58, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.7);
  height: auto !important;
  min-height: 1.05rem !important;
  padding: 0 0.4rem !important;
  backdrop-filter: blur(6px);
}

.category-tag.v-chip :deep(.v-chip__underlay) {
  display: none !important;
}

.category-tag.v-chip :deep(.v-chip__content) {
  color: var(--oil-teal) !important;
  text-shadow: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 0.62rem;
  line-height: 1.05rem;
}

.item-info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  padding: 0.45rem 0.65rem 0.35rem !important;
  overflow: visible;
  position: relative;
  z-index: 2;
}

.item-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.12rem;
}

.item-name {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--oil-ink);
  line-height: 1.25;
  margin: 0;
  overflow-wrap: anywhere;
  word-break: break-word;
}

.item-name.text-left {
  text-align: left;
}

.item-name.text-right {
  text-align: right;
}

.item-price {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--oil-teal);
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}

.item-price.text-left {
  text-align: left;
}

.item-price.text-right {
  text-align: right;
}

.hic-stock {
  position: absolute;
  top: 0.4rem;
  z-index: 2;
  display: inline-flex;
  align-items: baseline;
  gap: 0.28rem;
  max-width: calc(100% - 0.8rem);
  min-height: 1.35rem;
  padding: 0.14rem 0.48rem 0.16rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.78);
  box-shadow: 0 2px 8px rgba(22, 54, 58, 0.14);
  backdrop-filter: blur(6px);
  font-variant-numeric: tabular-nums;
}

.hic-stock-ltr {
  right: 0.4rem;
}

.hic-stock-rtl {
  left: 0.4rem;
}

.hic-stock__label {
  font-size: 0.58rem;
  font-weight: 700;
  line-height: 1;
  color: var(--oil-muted);
  white-space: nowrap;
}

.hic-stock__qty {
  font-size: 0.82rem;
  font-weight: 800;
  line-height: 1;
  color: var(--oil-ink);
}

.hic-stock--ok {
  background: rgba(227, 248, 237, 0.96);
  border-color: rgba(191, 233, 211, 0.95);
}

.hic-stock--ok .hic-stock__qty {
  color: #087a50;
}

.hic-stock--low {
  background: rgba(255, 243, 221, 0.96);
  border-color: rgba(240, 215, 168, 0.95);
}

.hic-stock--low .hic-stock__label,
.hic-stock--low .hic-stock__qty {
  color: #a35405;
}

.hic-stock--zero {
  background: rgba(253, 233, 233, 0.96);
  border-color: rgba(245, 200, 200, 0.95);
}

.hic-stock--zero .hic-stock__label,
.hic-stock--zero .hic-stock__qty {
  color: #c42f2f;
}

.item-toolbar {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.4rem;
  padding: 0.4rem 0.55rem 0.55rem;
  border-top: 1px solid rgba(25, 119, 131, 0.1);
  background: linear-gradient(180deg, #fbfdfe, #f4f9fa);
}

.action-tooltip-wrapper {
  position: relative;
  display: flex;
  justify-content: center;
}

.action-tooltip {
  position: absolute;
  bottom: calc(100% + 0.35rem);
  inset-inline-start: 50%;
  transform: translateX(-50%);
  padding: 0.3rem 0.5rem;
  background: #0f172a;
  border-radius: 8px;
  font-size: 0.68rem;
  color: #ffffff;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: all 0.15s ease;
  z-index: 200;
  pointer-events: none;
}

[dir="rtl"] .action-tooltip {
  transform: translateX(50%);
}

.group:hover .action-tooltip {
  opacity: 1;
  visibility: visible;
}

.action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 34px;
  border: 1px solid rgba(25, 119, 131, 0.28);
  border-radius: 10px;
  background: #fff;
  color: var(--oil-muted);
  cursor: pointer;
  transition: all 0.2s ease;
  margin: 0;
}

.action-btn:hover {
  background: #f2f9fa;
  border-color: rgba(32, 180, 198, 0.4);
  color: var(--oil-ink);
}

.edit-btn:hover {
  background: #d1fae5;
  border-color: #00ae8b;
  color: #065f46;
}

.label-btn:hover {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #075985;
}

.delete-btn:hover {
  background: #fee2e2;
  border-color: #ef4444;
  color: #dc2626;
}

.action-icon {
  width: 16px;
  height: 16px;
}

.action-btn:focus {
  outline: none;
  box-shadow: 0 0 0 3px rgba(32, 180, 198, 0.15);
}

[dir="rtl"] .item-card {
  direction: rtl;
}
</style>
