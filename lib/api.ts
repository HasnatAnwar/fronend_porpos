import axios from 'axios'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
})

// ── Request Interceptor: attach JWT ──
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('access_token')
    if (token) config.headers.Authorization = `Bearer ${token}`

    const storeId = localStorage.getItem('active_store_id')
    if (storeId && config.method === 'get') {
      config.params = { ...config.params, store_id: storeId }
    }
  }
  return config
})

// ── Response Interceptor: auto refresh token ──
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      try {
        const refresh = localStorage.getItem('refresh_token')
        const { data } = await axios.post(`${API_BASE}/auth/token/refresh/`, { refresh })
        localStorage.setItem('access_token', data.access)
        original.headers.Authorization = `Bearer ${data.access}`
        return api(original)
      } catch {
        localStorage.clear()
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api

// ── Auth endpoints ──
export const authApi = {
  register: (data: any) => api.post('/auth/register/', data),
  login: (email: string, password: string) => api.post('/auth/login/', { email, password }),
  me: () => api.get('/auth/me/'),
  logout: (refresh: string) => api.post('/auth/logout/', { refresh }),
  changePassword: (data: any) => api.post('/auth/change-password/', data),
}

// ── Store endpoints ──
export const storeApi = {
  list: () => api.get('/stores/'),
  create: (data: any) => api.post('/stores/', data),
  get: (id: number) => api.get(`/stores/${id}/`),
  update: (id: number, data: any) => api.patch(`/stores/${id}/`, data),
  delete: (id: number) => api.delete(`/stores/${id}/`),
  features: (id: number) => api.get(`/stores/${id}/features/`),
  industries: () => api.get('/stores/industries/'),
}

// ── Product endpoints ──
export const productApi = {
  list: (params?: any) => api.get('/products/', { params }),
  create: (data: any) => api.post('/products/', data),
  get: (id: number) => api.get(`/products/${id}/`),
  update: (id: number, data: any) => api.patch(`/products/${id}/`, data),
  delete: (id: number) => api.delete(`/products/${id}/`),
  byBarcode: (barcode: string) => api.get('/products/barcode/', { params: { barcode } }),
  updateStock: (id: number, data: any) => api.post(`/products/${id}/stock/`, data),
  lowStock: () => api.get('/products/low-stock/'),
  categories: (params?: any) => api.get('/products/categories/', { params }),
  createCategory: (data: any) => {
    const storeId = typeof window !== 'undefined' ? localStorage.getItem('active_store_id') : null
    return api.post('/products/categories/', data, {
      params: storeId ? { store_id: storeId } : undefined,
    })
  },
  updateCategory: (id: number, data: any) => api.patch(`/products/categories/${id}/`, data),
  deleteCategory: (id: number) => api.delete(`/products/categories/${id}/`),
}

// ── Sales endpoints ──
export const salesApi = {
  list: (params?: any) => api.get('/sales/', { params }),
  create: (data: any) => api.post('/sales/', data),
  get: (id: number) => api.get(`/sales/${id}/`),
  refund: (id: number, data?: any) => api.post(`/sales/${id}/refund/`, data),
  sync: (sales: any[]) => api.post('/sales/sync/', { sales }),
}

// ── Reports endpoints ──
export const reportsApi = {
  dashboard: () => api.get('/reports/dashboard/'),
  sales: (params?: any) => api.get('/reports/sales/', { params }),
  topProducts: (params?: any) => api.get('/reports/top-products/', { params }),
  paymentMethods: (params?: any) => api.get('/reports/payment-methods/', { params }),
  profit: (params?: any) => api.get('/reports/profit/', { params }),
}

// ── Inventory endpoints ──
export const inventoryApi = {
  movements: (params?: Record<string, unknown>) => api.get('/inventory/movements/', { params }),
  addStock: (data: any) => api.post('/inventory/add-stock/', data),
}

// ── Subscription endpoints ──
export const subscriptionApi = {
  plans: () => api.get('/subscriptions/plans/'),
  mine: () => api.get('/subscriptions/my/'),
}
