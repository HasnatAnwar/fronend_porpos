'use client'
import { useEffect, useState, useRef, useMemo, useCallback } from 'react'
import toast from 'react-hot-toast'
import { productApi, salesApi } from '@/lib/api'
import { useCart } from '@/store/useCart'
import { useStoreState } from '@/store/useStore'
import { useOfflineSync } from '@/hooks/useOfflineSync'
import { formatCurrency } from '@/lib/utils'
import { getVariationDefs, getExtraPharmacyLabels } from '@/lib/productVariations'
import { Search, Plus, Minus, Trash2, Printer, Package, ShoppingCart, ChevronLeft, ChevronRight, Check } from 'lucide-react'

const SALE_PRODUCT_PAGE_SIZE = 15

function variantColumnSummary(p: any): string {
  const cat = p?.category_name || '—'
  const defs = getVariationDefs((p?.extra_data || {}) as Record<string, unknown>)
  if (defs.length === 0) return cat
  return `${cat} · ${defs.map((d) => d.key).join(', ')}`
}

function saltCompColumn(p: any): string {
  const { composition, salt } = getExtraPharmacyLabels((p?.extra_data || {}) as Record<string, unknown>)
  const parts: string[] = []
  if (composition) parts.push(composition)
  if (salt) parts.push(`Salt: ${salt}`)
  return parts.length ? parts.join(' · ') : '—'
}

export default function NewSalePage() {
  const { activeStore } = useStoreState()
  const cart = useCart()
  const { isOnline, saveOfflineSale } = useOfflineSync()
  const [products, setProducts] = useState<any[]>([])
  const [productCount, setProductCount] = useState(0)
  const [productPage, setProductPage] = useState(1)
  const [search, setSearch] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [cartQtyInput, setCartQtyInput] = useState<Record<string, string>>({})
  const [lineQty, setLineQty] = useState('1')
  const [variationPicks, setVariationPicks] = useState<Record<string, string>>({})
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [amountPaid, setAmountPaid] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [lastSale, setLastSale] = useState<any>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const qtyRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!activeStore) return
    searchRef.current?.focus()
  }, [activeStore])

  const fetchProductsPage = useCallback(async () => {
    if (!activeStore) return
    try {
      const { data } = await productApi.list({
        search: search || undefined,
        is_active: true,
        page: productPage,
        page_size: SALE_PRODUCT_PAGE_SIZE,
      })
      if (data.results) {
        setProducts(data.results)
        setProductCount(typeof data.count === 'number' ? data.count : data.results.length)
      } else {
        const list = Array.isArray(data) ? data : []
        setProducts(list)
        setProductCount(list.length)
      }
    } catch {
      toast.error('Could not load products.')
      setProducts([])
      setProductCount(0)
    }
  }, [activeStore, search, productPage])

  useEffect(() => {
    if (!activeStore) return
    const t = setTimeout(() => fetchProductsPage(), 280)
    return () => clearTimeout(t)
  }, [activeStore, search, productPage, fetchProductsPage])

  useEffect(() => {
    setProductPage(1)
  }, [search])

  useEffect(() => {
    setSelectedIndex(0)
  }, [search, productPage])

  useEffect(() => {
    setSelectedIndex((i) => {
      if (products.length === 0) return 0
      return Math.min(Math.max(0, i), products.length - 1)
    })
  }, [products.length])

  const productTotalPages = Math.max(1, Math.ceil(productCount / SALE_PRODUCT_PAGE_SIZE))
  const selectedProduct = products[Math.min(selectedIndex, Math.max(0, products.length - 1))]

  const variationDefs = useMemo(() => {
    if (!selectedProduct?.extra_data) return []
    return getVariationDefs(selectedProduct.extra_data as Record<string, unknown>)
  }, [selectedProduct])

  useEffect(() => {
    const next: Record<string, string> = {}
    for (const d of variationDefs) {
      next[d.key] = d.values[0] || ''
    }
    setVariationPicks(next)
  }, [selectedProduct?.id, variationDefs])

  const picksValid = useCallback(() => {
    for (const d of variationDefs) {
      const v = (variationPicks[d.key] || '').trim()
      if (!v || !d.values.includes(v)) return false
    }
    return true
  }, [variationDefs, variationPicks])

  const addSelectionToCart = useCallback(() => {
    if (!selectedProduct) {
      toast.error('No product selected.')
      return
    }
    if (selectedProduct.stock <= 0) {
      toast.error('Out of stock.')
      return
    }
    if (variationDefs.length > 0 && !picksValid()) {
      toast.error('Choose all options for this product.')
      return
    }
    const q = Math.max(1, parseInt(lineQty, 10) || 1)
    if (q > selectedProduct.stock) {
      toast.error(`Only ${selectedProduct.stock} in stock.`)
      return
    }
    const variation: Record<string, string> = {}
    for (const d of variationDefs) {
      variation[d.key] = variationPicks[d.key] || ''
    }
    cart.addItem(selectedProduct, { quantity: q, variation })
    setSearch('')
    setLineQty('1')
    setSelectedIndex(0)
    requestAnimationFrame(() => searchRef.current?.focus())
  }, [selectedProduct, variationDefs, variationPicks, picksValid, lineQty, cart])

  const maxRowIndex = Math.max(0, products.length - 1)

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      qtyRef.current?.focus()
      return
    }
    if (!products.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((i) => Math.min(i + 1, maxRowIndex))
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((i) => Math.max(i - 1, 0))
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (products.length) requestAnimationFrame(() => qtyRef.current?.focus())
    }
  }

  const onQtyKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      searchRef.current?.focus()
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      addSelectionToCart()
    }
  }

  const handleBarcode = async (barcode: string) => {
    try {
      const { data } = await productApi.byBarcode(barcode)
      cart.addItem(data, { quantity: 1 })
      toast.success(`Added: ${data.name}`)
    } catch {
      toast.error('Product not found for barcode: ' + barcode)
    }
  }

  useEffect(() => {
    let buffer = ''
    let timer: ReturnType<typeof setTimeout>
    const handleKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (
        t &&
        (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
      ) {
        return
      }
      if (e.key === 'Enter' && buffer.length >= 4) {
        handleBarcode(buffer.trim())
        buffer = ''
        return
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        buffer += e.key
        clearTimeout(timer)
        timer = setTimeout(() => {
          buffer = ''
        }, 120)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  const handleCheckout = async () => {
    if (cart.items.length === 0) {
      toast.error('Cart is empty.')
      return
    }
    const paid = parseFloat(amountPaid)
    if (isNaN(paid) || paid < cart.total()) {
      toast.error('Cash received must be at least the total.')
      return
    }
    setCheckoutLoading(true)
    const saleData = {
      store_id: activeStore!.id,
      items: cart.items.map((i) => ({
        product_id: i.product_id,
        quantity: i.quantity,
        discount: i.discount,
        variation_label: i.variation_label || '',
      })),
      discount: cart.discount,
      tax: cart.tax,
      amount_paid: paid,
      payment_method: 'cash' as const,
      customer_name: customerName,
    }
    try {
      if (isOnline) {
        const { data } = await salesApi.create(saleData)
        setLastSale(data)
        toast.success(`Sale complete — ${data.invoice_number}`)
      } else {
        const saved = saveOfflineSale(saleData)
        setLastSale({
          invoice_number: saved.offline_id,
          total_amount: cart.total(),
          amount_paid: paid,
          change_amount: paid - cart.total(),
          customer_name: customerName,
          created_at: new Date().toISOString(),
          items: cart.items.map((i) => ({
            product_name: i.name,
            quantity: i.quantity,
            price: i.price - i.discount,
            line_total: (i.price - i.discount) * i.quantity,
          })),
          offline: true,
        })
        toast.success('Saved offline. Will sync when online.')
      }
      cart.clearCart()
      setAmountPaid('')
      setCustomerName('')
    } catch (err: any) {
      const msg = err?.response?.data
      const text =
        typeof msg === 'string'
          ? msg
          : msg?.detail
            ? String(msg.detail)
            : msg
              ? JSON.stringify(msg)
              : err?.message
      toast.error(text || 'Checkout failed.')
    } finally {
      setCheckoutLoading(false)
    }
  }

  const printReceipt = () => {
    const useDraft = !lastSale && cart.items.length > 0
    if (!lastSale && !useDraft) {
      toast.error('Nothing to print — add items or complete a sale.')
      return
    }
    window.print()
  }

  const currency = activeStore?.currency || 'PKR'
  const storeName = activeStore?.name || 'Store'
  const total = cart.total()
  const change =
    amountPaid && !isNaN(parseFloat(amountPaid))
      ? Math.max(0, parseFloat(amountPaid) - total)
      : 0

  return (
    <div className="max-w-7xl">
      <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--text)' }}>
        New Sale
      </h1>
      <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>
        Product list: {SALE_PRODUCT_PAGE_SIZE} per page. ↑↓ select row; Enter → Qty; → / ← between search and Qty; Enter in Qty adds line. Click cart line to edit qty. Cash only.
      </p>

      <div className="flex flex-col lg:flex-row gap-4 min-h-[calc(100vh-200px)]">
        <div className="flex-1 flex flex-col min-w-0 gap-3">
          <div
            className="card p-3 space-y-2"
            style={{ borderColor: 'var(--primary)', boxShadow: '0 0 0 1px var(--primary-light)' }}
          >

            <div className="border-b pb-2 space-y-2" style={{ borderColor: 'var(--border)' }}>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2 items-end">
                <div className="relative">
                  <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>
                     Search (→ to Qty)
                  </label>
                  
                  <input
                    ref={searchRef}
                    className="input pl-8"
                    placeholder="Filter name, SKU, barcode…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={onSearchKeyDown}
                    autoComplete="off"
                  />
                </div>
                <div className="w-full sm:w-28">
                  <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>
                    Qty (← search)
                  </label>
                  <input
                    ref={qtyRef}
                    className="input text-center font-semibold"
                    type="number"
                    min={1}
                    max={selectedProduct?.stock || 999}
                    value={lineQty}
                    onChange={(e) => setLineQty(e.target.value)}
                    onKeyDown={onQtyKeyDown}
                    disabled={!selectedProduct}
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={addSelectionToCart}
                    className="btn btn-primary text-xs py-2 px-3"
                    disabled={!selectedProduct}
                  >
                    Add
                  </button>
                </div>
              </div>

              {selectedProduct && variationDefs.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {variationDefs.map((d) => (
                    <div key={d.key}>
                      <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>
                        {d.key}
                      </label>
                      <select
                        className="input"
                        value={variationPicks[d.key] ?? ''}
                        onChange={(e) =>
                          setVariationPicks((prev) => ({ ...prev, [d.key]: e.target.value }))
                        }
                      >
                        <option value="">Select…</option>
                        {d.values.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
              Selected product
            </div>

            

            {selectedProduct ? (
              <table className="w-full text-xs sm:text-sm border-collapse">
                <tbody className="divide-y divide-[var(--border)]">
                  {[
                    {
                      label: 'Name',
                      cell: (
                        <span className="font-semibold" style={{ color: 'var(--text)' }}>
                          {selectedProduct.name}
                        </span>
                      ),
                    },
                    {
                      label: 'Price',
                      cell: (
                        <span className="font-bold text-base" style={{ color: 'var(--primary)' }}>
                          {formatCurrency(parseFloat(selectedProduct.price), currency)}
                        </span>
                      ),
                    },
                    {
                      label: 'Variant',
                      cell: (
                        <span style={{ color: 'var(--text)' }}>{variantColumnSummary(selectedProduct)}</span>
                      ),
                    },
                    {
                      label: 'Comp / salt',
                      cell: (
                        <span style={{ color: 'var(--text)' }} title={saltCompColumn(selectedProduct)}>
                          {saltCompColumn(selectedProduct)}
                        </span>
                      ),
                    },
                    {
                      label: 'Stock',
                      cell:
                        selectedProduct.stock <= 0 ? (
                          <span style={{ color: 'var(--danger)' }} className="font-medium">
                            Out
                          </span>
                        ) : (
                          <span style={{ color: 'var(--success)' }} className="font-medium">
                            {selectedProduct.stock}
                          </span>
                        ),
                    },
                  ].map((row) => (
                    <tr key={row.label}>
                      <th
                        scope="row"
                        className="py-1.5 pr-3 align-top text-left font-normal whitespace-nowrap w-[1%] max-w-[100px] sm:max-w-none"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {row.label}
                      </th>
                      <td className="py-1.5 align-top break-words">{row.cell}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Pick a row in the table or search.
              </p>
            )}

            
          </div>

          <div ref={listRef} className="card p-0 flex-1 flex flex-col min-h-[200px] max-h-[50vh] lg:max-h-[min(420px,40vh)] overflow-hidden">
            <div
              className="px-3 py-2 border-b flex flex-wrap justify-between items-center gap-2 text-xs font-semibold uppercase tracking-wide"
              style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}
            >
              <span>Products</span>
              <span className="normal-case font-normal text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {productCount} total · page {productPage} / {productTotalPages}
              </span>
            </div>
            <div className="flex-1 overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                    {['Name', 'Price', 'Variant', 'Composition / salt', 'In stock'].map((h) => (
                      <th
                        key={h}
                        className="text-left px-3 py-2.5 font-semibold text-xs uppercase tracking-wide whitespace-nowrap"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {products.map((p, rowIdx) => {
                    const isSel = rowIdx === selectedIndex
                    return (
                      <tr
                        key={p.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedIndex(rowIdx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setSelectedIndex(rowIdx)
                          }
                        }}
                        className="cursor-pointer border-b transition-colors"
                        style={{
                          borderColor: 'var(--border)',
                          background: isSel ? 'var(--primary-light)' : 'transparent',
                          boxShadow: isSel ? 'inset 0 0 0 2px var(--primary)' : 'none',
                        }}
                      >
                        <td className="px-3 py-2.5 align-top">
                          <div className="font-medium" style={{ color: 'var(--text)' }}>
                            {p.name}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {formatCurrency(parseFloat(p.price), currency)}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top max-w-[140px]">
                          <div className="break-words" style={{ color: 'var(--text-muted)' }}>
                            {variantColumnSummary(p)}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top max-w-[180px]">
                          <div className="break-words line-clamp-3" style={{ color: 'var(--text-muted)' }}>
                            {saltCompColumn(p)}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top whitespace-nowrap">
                          {p.stock <= 0 ? (
                            <span style={{ color: 'var(--danger)' }}>0</span>
                          ) : (
                            <span style={{ color: 'var(--success)' }}>{p.stock}</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                  {products.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center" style={{ color: 'var(--text-muted)' }}>
                        <Package size={32} className="mx-auto mb-2 opacity-30" />
                        No products match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div
              className="flex items-center justify-between gap-2 px-3 py-2 border-t"
              style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}
            >
              <button
                type="button"
                disabled={productPage <= 1}
                onClick={() => setProductPage((p) => Math.max(1, p - 1))}
                className="btn btn-ghost text-xs py-1.5 px-2 flex items-center gap-1 disabled:opacity-40"
              >
                <ChevronLeft size={16} /> Prev
              </button>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {productCount === 0 ? '—' : `${(productPage - 1) * SALE_PRODUCT_PAGE_SIZE + 1}–${Math.min(productPage * SALE_PRODUCT_PAGE_SIZE, productCount)} of ${productCount}`}
              </span>
              <button
                type="button"
                disabled={productPage >= productTotalPages}
                onClick={() => setProductPage((p) => p + 1)}
                className="btn btn-ghost text-xs py-1.5 px-2 flex items-center gap-1 disabled:opacity-40"
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Right: cart + cash + print (no modal) */}
        <div className="w-full lg:w-[380px] shrink-0 flex flex-col gap-3">
          <div className="card p-0 flex flex-col flex-1 min-h-[200px] max-h-[40vh] lg:max-h-none overflow-hidden">
            <div
              className="px-4 py-3 border-b flex justify-between items-center"
              style={{ borderColor: 'var(--border)' }}
            >
              <span className="font-semibold" style={{ color: 'var(--text)' }}>
                Cart ({cart.items.length})
              </span>
              {cart.items.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    cart.clearCart()
                  }}
                  className="text-xs px-2 py-1 rounded"
                  style={{ color: 'var(--danger)', background: '#fee2e220' }}
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {cart.items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-8" style={{ color: 'var(--text-muted)' }}>
                  <ShoppingCart size={32} className="mb-2 opacity-30" />
                  <p className="text-sm">Cart is empty</p>
                </div>
              ) : (
                cart.items.map((item) => {
                  const composition = saltCompColumn({ extra_data: item.extra_data })
                  return (
                    <div
                      key={item.lineId}
                      className="rounded-lg p-2.5 text-left w-full"
                      style={{ background: 'var(--surface-2)' }}
                    >
                      <div className="flex justify-between gap-2 mb-1.5">
                        <span className="text-sm font-medium leading-tight flex-1">{item.name}</span>
                        <button
                          type="button"
                          onClick={() => cart.removeItem(item.lineId)}
                        >
                          <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                        </button>
                      </div>

                      {composition !== '—' && (
                        <div className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
                          <div>{composition}</div>
                        </div>
                      )}

                      {item.variation_label && (
                        <div className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
                          <div>{item.variation_label}</div>
                        </div>
                      )}

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              cart.updateQty(item.lineId, item.quantity - 1)
                              setCartQtyInput((prev) => ({
                                ...prev,
                                [item.lineId]: String(Math.max(1, item.quantity - 1)),
                              }))
                            }}
                            className="w-7 h-7 rounded flex items-center justify-center"
                            style={{ background: 'var(--border)' }}
                          >
                            <Minus size={12} />
                          </button>
                          <input
                            className="w-16 h-7 text-center text-sm font-semibold input py-1 px-0"
                            type="number"
                            min={1}
                            max={item.stock}
                            value={cartQtyInput[item.lineId] ?? String(item.quantity)}
                            onChange={(e) => {
                              const value = e.target.value
                              setCartQtyInput((prev) => ({ ...prev, [item.lineId]: value }))
                              const qty = parseInt(value, 10)
                              if (!Number.isNaN(qty)) {
                                cart.updateQty(item.lineId, qty)
                              }
                            }}
                            onBlur={(e) => {
                              const qty = Math.max(1, Math.min(item.stock, parseInt(e.target.value, 10) || 1))
                              cart.updateQty(item.lineId, qty)
                              setCartQtyInput((prev) => ({ ...prev, [item.lineId]: String(qty) }))
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              cart.updateQty(item.lineId, item.quantity + 1)
                              setCartQtyInput((prev) => ({
                                ...prev,
                                [item.lineId]: String(Math.min(item.stock, item.quantity + 1)),
                              }))
                            }}
                            className="w-7 h-7 rounded flex items-center justify-center"
                            style={{ background: 'var(--border)' }}
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                        <span className="text-sm font-bold" style={{ color: 'var(--primary)' }}>
                          {formatCurrency((item.price - item.discount) * item.quantity, currency)}
                        </span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          <div className="card space-y-3">
            <div className="text-sm space-y-1">
              <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                <span>Subtotal</span>
                <span>{formatCurrency(cart.subtotal(), currency)}</span>
              </div>
              {cart.discount > 0 && (
                <div className="flex justify-between" style={{ color: 'var(--success)' }}>
                  <span>Discount</span>
                  <span>-{formatCurrency(cart.discount, currency)}</span>
                </div>
              )}
              {cart.tax > 0 && (
                <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                  <span>Tax</span>
                  <span>+{formatCurrency(cart.tax, currency)}</span>
                </div>
              )}
              <div
                className="flex justify-between font-bold text-base pt-2 border-t"
                style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
              >
                <span>Total (cash)</span>
                <span style={{ color: 'var(--primary)' }}>{formatCurrency(total, currency)}</span>
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">Customer name (optional)</label>
              <input
                className="input"
                placeholder="Walk-in"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-1 block">Cash received</label>
              <input
                className="input text-lg font-bold"
                type="number"
                placeholder={total > 0 ? `Min ${total.toFixed(2)}` : '0'}
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
              />
            </div>

            {amountPaid && !isNaN(parseFloat(amountPaid)) && parseFloat(amountPaid) >= total && total > 0 && (
              <div className="rounded-lg p-3 text-center text-sm font-semibold" style={{ background: '#dcfce7', color: '#166534' }}>
                Change: {formatCurrency(change, currency)}
              </div>
            )}

            <button
              type="button"
              disabled={cart.items.length === 0 || checkoutLoading}
              onClick={handleCheckout}
              className="btn btn-primary w-full disabled:opacity-40"
            >
              {checkoutLoading ? 'Processing…' : isOnline ? 'Complete sale (cash)' : 'Save sale offline (cash)'}
            </button>

            <button type="button" onClick={printReceipt} className="btn btn-ghost w-full flex items-center justify-center gap-2">
              <Printer size={16} />
              Print bill
            </button>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Prints the last completed sale, or a draft if the cart has items and no sale yet.
            </p>
          </div>
        </div>
      </div>

      {/* Print-only receipt */}
      <ReceiptPrint
        storeName={storeName}
        currency={currency}
        lastSale={lastSale}
        draftItems={cart.items}
        draftTotal={total}
        draftCustomer={customerName}
        draftPaid={parseFloat(amountPaid) || 0}
      />
    </div>
  )
}




function ReceiptPrint({
  storeName,
  currency,
  lastSale,
  draftItems,
  draftTotal,
  draftCustomer,
  draftPaid,
}: {
  storeName: string;
  currency: string;
  lastSale: any;
  draftItems: { name: string; quantity: number; price: number; discount: number }[];
  draftTotal: number;
  draftCustomer: string;
  draftPaid: number;
}) {
  const isDraft = !lastSale && draftItems.length > 0;
  const items = lastSale?.items?.length > 0 
    ? lastSale.items 
    : draftItems.map(i => ({
        product_name: i.name,
        quantity: i.quantity,
        price: i.price - i.discount,
        line_total: (i.price - i.discount) * i.quantity,
      }));

  const invoice = lastSale?.invoice_number || 'DRAFT-MODE';
  const total = lastSale ? parseFloat(lastSale.total_amount) : draftTotal;
  const paid = lastSale ? parseFloat(lastSale.amount_paid) : draftPaid;
  const change = lastSale ? parseFloat(lastSale.change_amount) : Math.max(0, draftPaid - draftTotal);
  const dateStr = lastSale?.created_at ? new Date(lastSale.created_at).toLocaleString() : new Date().toLocaleString();

  return (
    /* The 'hidden' class keeps it off-screen, 
       'print:block' ensures it only appears on the printer.
    */
    <div id="receipt-print" className="hidden print:block w-[80mm] p-4 bg-white text-black font-mono text-[12px] leading-tight">
      <div className="text-center mb-4">
        <h1 className="text-lg font-bold uppercase">{storeName}</h1>
        <p className="text-[10px]">{isDraft ? '*** DRAFT RECEIPT ***' : 'SALES RECEIPT'}</p>
      </div>

      <div className="space-y-1 mb-2">
        <div className="flex justify-between"><span>Inv:</span> <span>{invoice}</span></div>
        <div className="flex justify-between"><span>Date:</span> <span>{dateStr}</span></div>
        {(draftCustomer || lastSale?.customer_name) && (
          <div className="flex justify-between italic">
            <span>Customer:</span> 
            <span>{lastSale?.customer_name || draftCustomer}</span>
          </div>
        )}
      </div>

      <div className="border-b border-dashed border-black my-2"></div>

      <table className="w-full mb-2">
        <thead>
          <tr className="border-b border-black text-left">
            <th className="py-1">Item</th>
            <th className="py-1 text-center">Qty</th>
            <th className="py-1 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-dotted divide-gray-400">
          {items.map((row: any, i: number) => (
            <tr key={i}>
              <td className="py-1 break-words max-w-[40mm]">{row.product_name}</td>
              <td className="py-1 text-center">{row.quantity}</td>
              <td className="py-1 text-right">{formatCurrency(row.line_total, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="border-b border-dashed border-black my-2"></div>

      <div className="space-y-1">
        <div className="flex justify-between font-bold text-sm">
          <span>TOTAL:</span> 
          <span>{formatCurrency(total, currency)}</span>
        </div>
        <div className="flex justify-between">
          <span>Cash Paid:</span> 
          <span>{formatCurrency(paid, currency)}</span>
        </div>
        <div className="flex justify-between">
          <span>Change:</span> 
          <span>{formatCurrency(change, currency)}</span>
        </div>
      </div>

      <div className="text-center mt-6 pt-2 border-t border-dotted border-black">
        <p className="uppercase tracking-widest">Thank You</p>
        <p className="text-[10px] mt-1">Visit us again!</p>
      </div>
    </div>
  );
}