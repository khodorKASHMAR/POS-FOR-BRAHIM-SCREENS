/** Backend error codes (errors[0].message) mapped to i18n keys. */
const API_ERROR_KEYS = {
  'errors.item.out.of.stock': 'itemOutOfStock',
  "errors.resource.doesn't.exist": 'barcodeNotFound',
  'errors.only.draft.receipt.can.be.deleted': 'onlyDraftCanBeDeleted',
  'errors.stock.available.would.be.negative': 'stockAvailableWouldBeNegative',
  'errors.stock.batch.used.in.receipt.cannot.delete': 'stockBatchUsedInReceiptCannotDelete',
  'errors.stock.batch.used.in.receipt.cannot.update.cost': 'stockCostLockedByReceipt',
  'errors.stock.supply.used.in.receipt.cannot.delete': 'stockSupplyUsedInReceiptCannotDelete'
}

export function readApiError(err) {
  return err?.response?.data?.errors?.[0]?.message || err?.response?.data?.message || ''
}

/**
 * Translate a failed API call into a user-facing message.
 *
 * @param err the caught error
 * @param $t translation function
 * @param fallbackKey i18n key used when no message (or an unknown `errors.*` code) is returned
 * @param overrides per-call code -> i18n key map that wins over the global map
 */
export function translateApiError(err, $t, fallbackKey, overrides = {}) {
  const raw = readApiError(err)
  if (!raw) return $t(fallbackKey)
  const key = overrides[raw] || API_ERROR_KEYS[raw]
  if (key) return $t(key)
  // Unknown backend code: never show it raw, use the screen's fallback instead.
  if (raw.startsWith('errors.')) return $t(fallbackKey)
  return raw
}
