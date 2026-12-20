export function soldQuantity(baseQuantity, availableQuantity) {
  return Math.max(0, Number(baseQuantity || 0) - Number(availableQuantity || 0))
}

/** Lowest base quantity that keeps available stock at or above zero. */
export function minBaseQuantity(baseQuantity, availableQuantity) {
  return soldQuantity(baseQuantity, availableQuantity)
}

export function fillTranslation(text, vars = {}) {
  return Object.entries(vars).reduce(
    (out, [key, value]) => out.replaceAll(`{${key}}`, String(value)),
    String(text ?? '')
  )
}

export function stockMinQuantityMessage($t, min, sold) {
  if (sold > 0) {
    return fillTranslation($t('stockQtyMinFromReceipts'), { min, sold })
  }
  return $t('stockAvailableWouldBeNegative')
}
