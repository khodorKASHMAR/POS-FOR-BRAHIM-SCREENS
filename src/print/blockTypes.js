/**
 * Size (px) and weight of each styled text area of the receipt. Props are `<name>FontSize` and
 * `<name>FontWeight`; the label keys are `print<Name>Size` / `print<Name>Weight`.
 * Weights run from 400 to 700. The receipt font only has regular (400) and bold (700), so the weights in between
 * are drawn by adding a thin outline to the regular weight.
 */
export const TEXT_STYLES = {
  header: { label: 'Header', size: { min: 10, max: 20, default: 12 }, weight: 700 },
  meta: { label: 'Meta', size: { min: 9, max: 16, default: 12 }, weight: 500 },
  itemName: { label: 'ItemName', size: { min: 10, max: 18, default: 13 }, weight: 700 },
  itemDetails: { label: 'ItemDetails', size: { min: 8, max: 16, default: 10 }, weight: 500 },
  itemAmount: { label: 'ItemAmount', size: { min: 10, max: 18, default: 14 }, weight: 700 },
  totals: { label: 'Totals', size: { min: 10, max: 18, default: 12 }, weight: 700 },
  footer: { label: 'Footer', size: { min: 9, max: 18, default: 12 }, weight: 500 },
  customText: { label: 'CustomText', size: { min: 9, max: 18, default: 12 }, weight: 500 }
}

export const TEXT_WEIGHT = { min: 400, max: 700, step: 100 }

/** The size and weight slider fields of one text style. */
function styleFields(name) {
  const style = TEXT_STYLES[name]
  return [
    {
      key: `${name}FontSize`,
      labelKey: `print${style.label}Size`,
      input: 'slider',
      min: style.size.min,
      max: style.size.max,
      step: 1,
      default: style.size.default,
      unit: 'px'
    },
    {
      key: `${name}FontWeight`,
      labelKey: `print${style.label}Weight`,
      input: 'slider',
      ...TEXT_WEIGHT,
      default: style.weight,
      unit: ''
    }
  ]
}

/** Default props of one text style, merged into the default template blocks. */
export function textStyleDefaults(name) {
  const style = TEXT_STYLES[name]
  return { [`${name}FontSize`]: style.size.default, [`${name}FontWeight`]: style.weight }
}

function clampTo(value, min, max, fallback) {
  const n = Math.round(Number(value))
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

/** Inline CSS for one text style of a block's props. */
export function textStyle(props, name) {
  const style = TEXT_STYLES[name]
  const size = clampTo(props?.[`${name}FontSize`], style.size.min, style.size.max, style.size.default)
  const weight = clampTo(props?.[`${name}FontWeight`], TEXT_WEIGHT.min, TEXT_WEIGHT.max, style.weight)
  // 400 is regular, 500-600 are regular plus a thin outline, 700 is bold.
  const stroke = weight < 700 ? ((weight - 400) / 100) * 0.25 : 0
  return {
    fontSize: `${size}px`,
    fontWeight: weight < 700 ? 400 : 700,
    WebkitTextStroke: stroke > 0 ? `${stroke}px currentColor` : '0'
  }
}

/**
 * Catalog of print template block types and their editable fields.
 * `toggleable` blocks can be switched off; the rest are always printed.
 * Boolean fields are shown in chip rows by `group`; missing values fall back to `default` (true when unset).
 * Within a group, at least one `requireOne` field must stay on. `dependsOn` disables a chip while that field is off.
 * BARCODE is reserved for ITEM_LABEL templates (future).
 */
export const BLOCK_TYPES = {
  HEADER: {
    type: 'HEADER',
    labelKey: 'printBlockHeader',
    icon: 'mdi-storefront-outline',
    toggleable: true,
    fields: [
      { key: 'shopName', labelKey: 'shopName', input: 'text' },
      { key: 'shopNameAr', labelKey: 'shopNameAr', input: 'text' },
      { key: 'address', labelKey: 'shopAddress', input: 'text' },
      { key: 'addressAr', labelKey: 'shopAddressAr', input: 'text' },
      { key: 'phone', labelKey: 'shopPhone', input: 'text' },
      ...styleFields('header')
    ]
  },
  META: {
    type: 'META',
    labelKey: 'printBlockMeta',
    icon: 'mdi-information-outline',
    toggleable: true,
    fields: [...styleFields('meta')]
  },
  ITEMS: {
    type: 'ITEMS',
    labelKey: 'printBlockItems',
    icon: 'mdi-cart-outline',
    toggleable: false,
    fields: [
      { key: 'showBasePrice', labelKey: 'showBasePrice', input: 'boolean', group: 'itemLineDetails' },
      { key: 'showDiscount', labelKey: 'showItemDiscount', input: 'boolean', group: 'itemLineDetails' },
      { key: 'showPriceAfterDiscount', labelKey: 'showPriceAfterDiscount', input: 'boolean', group: 'itemLineDetails' },
      ...styleFields('itemName'),
      ...styleFields('itemDetails'),
      ...styleFields('itemAmount')
    ]
  },
  TOTALS: {
    type: 'TOTALS',
    labelKey: 'printBlockTotals',
    icon: 'mdi-cash',
    toggleable: false,
    fields: [
      { key: 'showTotalLbp', labelKey: 'totalInLbp', input: 'boolean', group: 'totalCurrencies', requireOne: true },
      { key: 'showTotalUsd', labelKey: 'totalInUsd', input: 'boolean', group: 'totalCurrencies', requireOne: true },
      { key: 'showSubtotal', labelKey: 'subtotal', input: 'boolean', group: 'totalsExtraDetails' },
      { key: 'showTotalDiscount', labelKey: 'totalDiscount', input: 'boolean', group: 'totalsExtraDetails' },
      ...styleFields('totals')
    ]
  },
  PAYMENT: {
    type: 'PAYMENT',
    labelKey: 'printBlockPayment',
    icon: 'mdi-credit-card-outline',
    toggleable: false,
    fields: []
  },
  CUSTOM_TEXT: {
    type: 'CUSTOM_TEXT',
    labelKey: 'printBlockCustomText',
    icon: 'mdi-text',
    toggleable: true,
    fields: [
      { key: 'textEn', labelKey: 'customTextEn', input: 'textarea' },
      { key: 'textAr', labelKey: 'customTextAr', input: 'textarea' },
      ...styleFields('customText')
    ]
  },
  FOOTER: {
    type: 'FOOTER',
    labelKey: 'printBlockFooter',
    icon: 'mdi-page-layout-footer',
    toggleable: true,
    fields: [
      { key: 'footerEn', labelKey: 'footerTextEn', input: 'text' },
      { key: 'footerAr', labelKey: 'footerTextAr', input: 'text' },
      ...styleFields('footer')
    ]
  },
  BARCODE: {
    type: 'BARCODE',
    labelKey: 'printBlockBarcode',
    icon: 'mdi-barcode',
    toggleable: true,
    fields: []
  }
}

export const RECEIPT_BLOCK_ORDER = [
  'HEADER',
  'META',
  'ITEMS',
  'TOTALS',
  'CUSTOM_TEXT',
  'FOOTER',
  'BARCODE'
]

export const RECEIPT_CURRENCY_OPTIONS = ['USD', 'LBP', 'SYSTEM']
export const RECEIPT_LANGUAGE_OPTIONS = ['AR', 'EN', 'SYSTEM']

export function blockMeta(type) {
  return BLOCK_TYPES[type] || { type, labelKey: type, icon: 'mdi-puzzle-outline', toggleable: true, fields: [] }
}

export function isFieldOn(props, field) {
  const value = props?.[field.key]
  return value == null ? field.default !== false : value !== false
}

/**
 * Receipt blocks in the fixed print order: one per type, missing ones taken from `defaults`,
 * and non-toggleable blocks forced on.
 */
export function normalizeReceiptBlocks(blocks, defaults) {
  const byType = new Map()
  for (const b of blocks || []) {
    if (b?.type && !byType.has(b.type)) byType.set(b.type, b)
  }
  return RECEIPT_BLOCK_ORDER.map((type) => {
    const source = byType.get(type) || defaults.find((d) => d.type === type)
    const fallbackProps = defaults.find((d) => d.type === type)?.props || {}
    return {
      id: source.id,
      type,
      enabled: blockMeta(type).toggleable ? source.enabled !== false : true,
      props: { ...fallbackProps, ...(source.props || {}) }
    }
  })
}
