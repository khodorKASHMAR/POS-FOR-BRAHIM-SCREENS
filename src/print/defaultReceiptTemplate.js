import { textStyleDefaults } from './blockTypes'

/**
 * Default RECEIPT_80 template used as API fallback and builder reset.
 */
export function createDefaultReceiptBlocks() {
  return [
    {
      id: 'hdr-1',
      type: 'HEADER',
      enabled: true,
      props: {
        shopName: 'POS Shop',
        shopNameAr: 'متجر نقاط البيع',
        address: '',
        addressAr: '',
        phone: '',
        ...textStyleDefaults('header')
      }
    },
    {
      id: 'meta-1',
      type: 'META',
      enabled: true,
      props: { ...textStyleDefaults('meta') }
    },
    {
      id: 'items-1',
      type: 'ITEMS',
      enabled: true,
      props: {
        showBasePrice: true,
        showDiscount: true,
        showPriceAfterDiscount: true,
        ...textStyleDefaults('itemName'),
        ...textStyleDefaults('itemDetails'),
        ...textStyleDefaults('itemAmount')
      }
    },
    {
      id: 'totals-1',
      type: 'TOTALS',
      enabled: true,
      props: {
        showTotalUsd: true,
        showTotalLbp: true,
        showSubtotal: true,
        showTotalDiscount: true,
        ...textStyleDefaults('totals')
      }
    },
    {
      id: 'custom-1',
      type: 'CUSTOM_TEXT',
      enabled: false,
      props: { textEn: '', textAr: '', ...textStyleDefaults('customText') }
    },
    {
      id: 'footer-1',
      type: 'FOOTER',
      enabled: true,
      props: {
        footerEn: 'Thank you for your visit',
        footerAr: 'شكراً لزيارتكم',
        ...textStyleDefaults('footer')
      }
    },
    {
      id: 'barcode-1',
      type: 'BARCODE',
      enabled: true,
      props: {}
    }
  ]
}

export function createDefaultReceiptTemplate() {
  return {
    code: 'RECEIPT_80',
    nameEn: 'Receipt 80mm',
    nameAr: 'فاتورة 80مم',
    templateType: 'RECEIPT_80',
    paperWidthMm: 80,
    receiptCurrency: 'SYSTEM',
    receiptLanguage: 'SYSTEM',
    blocks: createDefaultReceiptBlocks()
  }
}

/** Sample receipt used in the builder live preview. */
export function createSampleReceiptData() {
  return {
    details: {
      receiptId: '3f1c2a80-7b44-4e1a-9c2d-6a8e0b1f4d27',
      customerName: 'Walk-in',
      employeeName: 'Cashier',
      receiptDate: '2026-08-12T14:30:00',
      receiptTime: '14:30:00',
      total: 31.45,
      currency: 0,
      receiptDiscount: 5,
      isReceiptDiscountPercent: true,
      payWish: 0,
      isPayWishDollar: true,
      payDollar: 30,
      payLebanese: 200000,
      returnedToUserValue: 70000,
      returnValueCurrencyRate: 89500,
      currencyRate: 1
    },
    items: [
      {
        itemId: '1',
        itemNameEn: 'Espresso',
        itemNameAr: 'إسبريسو',
        sellingPrice: 3.5,
        sellingCurrency: 0,
        quantity: 2,
        itemDiscount: 0,
        isDiscountPercent: true,
        subTotal: 7
      },
      {
        itemId: '2',
        itemNameEn: 'Johnson And Johnson Top To Toe Wash 500 ML',
        itemNameAr: 'شامبو جونسون للأطفال من الرأس حتى القدمين 500 مل',
        sellingPrice: 4,
        sellingCurrency: 0,
        quantity: 1,
        itemDiscount: 10,
        isDiscountPercent: true,
        subTotal: 3.6
      },
      {
        itemId: '3',
        itemNameEn: 'Orange Juice',
        itemNameAr: 'عصير برتقال',
        sellingPrice: 8,
        sellingCurrency: 0,
        quantity: 3,
        itemDiscount: 0.5,
        isDiscountPercent: false,
        subTotal: 22.5
      }
    ],
    itemsSubtotal: 33.1
  }
}
