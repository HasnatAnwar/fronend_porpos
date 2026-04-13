import { create } from 'zustand'
import { cartLineId, formatVariationLabel } from '@/lib/productVariations'

export interface CartItem {
  lineId: string
  product_id: number
  name: string
  price: number
  quantity: number
  discount: number
  stock: number
  variation_label: string
  extra_data?: Record<string, unknown>
}

interface CartState {
  items: CartItem[]
  discount: number
  tax: number
  addItem: (product: any, opts?: { quantity?: number; variation?: Record<string, string> }) => void
  removeItem: (lineId: string) => void
  updateQty: (lineId: string, qty: number) => void
  updateItemDiscount: (lineId: string, discount: number) => void
  setDiscount: (discount: number) => void
  setTax: (tax: number) => void
  clearCart: () => void
  subtotal: () => number
  total: () => number
}

export const useCart = create<CartState>((set, get) => ({
  items: [],
  discount: 0,
  tax: 0,

  addItem: (product, opts) => {
    const qtyAdd = Math.max(1, Math.floor(opts?.quantity ?? 1))
    const variation_label = formatVariationLabel(opts?.variation || {})
    const lineId = cartLineId(product.id, variation_label)
    const displayName = variation_label ? `${product.name} (${variation_label})` : product.name
    const items = get().items
    const existing = items.find((i) => i.lineId === lineId)
    if (existing) {
      if (existing.quantity + qtyAdd > product.stock) return
      set({
        items: items.map((i) =>
          i.lineId === lineId ? { ...i, quantity: i.quantity + qtyAdd } : i
        ),
      })
    } else {
      if (qtyAdd > product.stock) return
      set({
        items: [
          ...items,
          {
            lineId,
            product_id: product.id,
            name: displayName,
            price: parseFloat(product.price),
            quantity: qtyAdd,
            discount: 0,
            stock: product.stock,
            variation_label,
            extra_data: product.extra_data || {},
          },
        ],
      })
    }
  },

  removeItem: (lineId) => {
    set({ items: get().items.filter((i) => i.lineId !== lineId) })
  },

  updateQty: (lineId, qty) => {
    if (qty < 1) return
    set({
      items: get().items.map((i) =>
        i.lineId === lineId ? { ...i, quantity: Math.min(qty, i.stock) } : i
      ),
    })
  },

  updateItemDiscount: (lineId, discount) => {
    set({
      items: get().items.map((i) =>
        i.lineId === lineId ? { ...i, discount } : i
      ),
    })
  },

  setDiscount: (discount) => set({ discount }),
  setTax: (tax) => set({ tax }),
  clearCart: () => set({ items: [], discount: 0, tax: 0 }),

  subtotal: () =>
    get().items.reduce((sum, i) => sum + (i.price - i.discount) * i.quantity, 0),

  total: () => {
    const sub = get().subtotal()
    return sub - get().discount + get().tax
  },
}))
