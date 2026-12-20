import { inject } from 'vue'
import ItemService from '../services/ItemService'
import { normalizeBarcode } from '../utils/barcode'
import { translateApiError } from '../utils/apiError'

/**
 * @param {{
 *   addItem: (item: any) => void,
 *   getItemName: (item: any) => string,
 *   $t: (key: string) => string,
 *   requireAvailableStock?: boolean | (() => boolean)
 * }} options requireAvailableStock defaults to true; pass false (or a getter) to allow out-of-stock items.
 */
export function useBarcodeCart({ addItem, getItemName, $t, requireAvailableStock = true }) {
  const $notification = inject('$notification')
  let lastCode = ''
  let lastAt = 0
  let inflight = false

  function notifyError(message) {
    if (typeof $notification === 'function') {
      $notification(message, 'error', 2800)
    }
  }

  async function ingestBarcode(rawCode, { silent } = {}) {
    const code = normalizeBarcode(rawCode)
    if (!code || inflight) return null

    const now = Date.now()
    if (code === lastCode && now - lastAt < 900) return null
    lastCode = code
    lastAt = now

    inflight = true
    let item
    try {
      const mustHaveStock = typeof requireAvailableStock === 'function'
        ? requireAvailableStock()
        : requireAvailableStock
      const response = await ItemService.getItemByBarcode(code, { requireAvailableStock: mustHaveStock })
      item = response?.data?.data
    } catch (error) {
      notifyError(translateApiError(error, $t, 'barcodeNotFound'))
      return null
    } finally {
      inflight = false
    }

    if (!item) {
      notifyError($t('barcodeNotFound'))
      return null
    }

    const added = addItem(item)
    if (added === false) {
      return null
    }
    if (!silent && typeof $notification === 'function') {
      const name = getItemName(item)
      $notification(name ? `${$t('itemScanned')}: ${name}` : $t('itemScanned'), 'success', 1600)
    }
    return item
  }

  return { ingestBarcode }
}
