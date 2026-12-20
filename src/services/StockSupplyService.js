import PosAxios from './index.js'

export default {
  search(params = {}) {
    const query = {
      page: params.page ?? 0,
      size: params.size ?? 15,
      onlyAvailable: !!params.onlyAvailable
    }
    if (params.itemId) query.itemId = params.itemId
    if (params.supplier) query.supplier = params.supplier
    if (params.fromDate) query.fromDate = params.fromDate
    if (params.toDate) query.toDate = params.toDate
    return PosAxios.get('/stock-supplies', { params: query })
  },

  getById(id) {
    return PosAxios.get(`/stock-supplies/${id}`)
  },

  getLines(id, params = {}) {
    return PosAxios.get(`/stock-supplies/${id}/lines`, {
      params: {
        page: params.page ?? 0,
        size: params.size ?? 10
      }
    })
  },

  updateSupply(id, payload) {
    return PosAxios.put(`/stock-supplies/${id}`, payload)
  },

  deleteSupply(id) {
    return PosAxios.delete(`/stock-supplies/${id}`)
  }
}
