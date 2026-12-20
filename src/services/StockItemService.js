import PosAxios from './index.js'

export default {
  saveBatch(payload) {
    return PosAxios.post('/stock-items/batch', payload)
  },

  getItemBatches(itemId) {
    return PosAxios.get(`/stock-items/item/${itemId}`)
  },

  updateBatch(id, payload) {
    return PosAxios.put(`/stock-items/${id}`, payload)
  },

  deleteBatch(id) {
    return PosAxios.delete(`/stock-items/${id}`)
  },

  searchHistory(params = {}) {
    const query = {
      page: params.page ?? 0,
      size: params.size ?? 15,
      onlyAvailable: !!params.onlyAvailable
    }
    if (params.itemId) query.itemId = params.itemId
    if (params.supplier) query.supplier = params.supplier
    if (params.fromDate) query.fromDate = params.fromDate
    if (params.toDate) query.toDate = params.toDate
    return PosAxios.get('/stock-items/history', { params: query })
  }
}