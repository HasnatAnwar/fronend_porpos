'use client'
import { useEffect, useState, useCallback } from 'react'
import toast from 'react-hot-toast'
import { inventoryApi, productApi } from '@/lib/api'
import { useStoreState } from '@/store/useStore'
import { formatDateTime } from '@/lib/utils'
import { Plus, X, Warehouse, TrendingUp, TrendingDown, Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react'
import Pagination from '@/components/ui/Pagination'
import { Button } from '@/components/ui/Button'
const PAGE_SIZE = 20

const MOVEMENT_TYPES = [
  { value: '', label: 'All types' },
  { value: 'in', label: 'In' },
  { value: 'out', label: 'Out' },
  { value: 'adjustment', label: 'Adjustment' },
  { value: 'return', label: 'Return' },
]

export default function InventoryPage() {
  const { activeStore } = useStoreState()
  const [movements, setMovements] = useState<any[]>([])
  const [movementCount, setMovementCount] = useState(0)
  const [movPage, setMovPage] = useState(1)
  const [movSearch, setMovSearch] = useState('')
  const [debouncedMovSearch, setDebouncedMovSearch] = useState('')
  const [filterType, setFilterType] = useState('')
  const [filterProductId, setFilterProductId] = useState('')
  const [ordering, setOrdering] = useState('-created_at')

  const [products, setProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({ product_id: '', quantity: '', reason: '' })
  const [saving, setSaving] = useState(false)

  const [pageSize, setPageSize] = useState(10)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedMovSearch(movSearch.trim()), 350)
    return () => clearTimeout(t)
  }, [movSearch])

  useEffect(() => {
    setMovPage(1)
  }, [debouncedMovSearch, filterType, filterProductId, ordering, pageSize])

  const loadProductsForFilters = useCallback(async () => {
    if (!activeStore) return
    try {
      const { data } = await productApi.list({ is_active: true, page_size: 100, ordering: 'name' })
      const list = data.results || data
      setProducts(Array.isArray(list) ? list : [])
    } catch {
      setProducts([])
    }
  }, [activeStore])

  const loadMovements = useCallback(async () => {
    if (!activeStore) return
    setLoading(true)
    try {
      const { data } = await inventoryApi.movements({
        page: movPage,
        // page_size: PAGE_SIZE,
        page_size: pageSize,
        search: debouncedMovSearch || undefined,
        movement_type: filterType || undefined,
        product: filterProductId || undefined,
        ordering: ordering || undefined,
      })
      if (data.results) {
        setMovements(data.results)
        setMovementCount(typeof data.count === 'number' ? data.count : data.results.length)
      } else {
        const list = Array.isArray(data) ? data : []
        setMovements(list)
        setMovementCount(list.length)
      }
    } catch {
      toast.error('Could not load movements.')
      setMovements([])
      setMovementCount(0)
    } finally {
      setLoading(false)
    }
  }, [activeStore, movPage, debouncedMovSearch, filterType, filterProductId, ordering])

  useEffect(() => {
    if (activeStore) {
      loadProductsForFilters()
    }
  }, [activeStore, loadProductsForFilters])

  useEffect(() => {
    if (activeStore) loadMovements()
  }, [activeStore, loadMovements])

  const handleAddStock = async () => {
    if (!form.product_id || !form.quantity) {
      toast.error('Product and quantity required.')
      return
    }
    setSaving(true)
    try {
      await inventoryApi.addStock({
        product_id: parseInt(form.product_id, 10),
        quantity: parseInt(form.quantity, 10),
        reason: form.reason || 'Stock added',
      })
      toast.success('Stock updated.')
      setModalOpen(false)
      setForm({ product_id: '', quantity: '', reason: '' })
      loadMovements()
      loadProductsForFilters()
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Failed to update stock.')
    } finally {
      setSaving(false)
    }
  }

  const typeColors: Record<string, string> = {
    in: 'bg-green-100 text-green-700',
    out: 'bg-red-100 text-red-700',
    adjustment: 'bg-blue-100 text-blue-700',
    return: 'bg-purple-100 text-purple-700',
  }

  const totalPages = Math.max(1, Math.ceil(movementCount / pageSize))

  const startItem =
    movementCount === 0 ? 0 : (movPage - 1) * pageSize + 1

  const endItem = Math.min(movPage * pageSize, movementCount)

  // Jump state
  const [jumpToPage, setJumpToPage] = useState("")

  const goToPage = (p: number) => {
    if (p < 1 || p > totalPages) return
    setMovPage(p)
  }

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault()

    const pageNum = Number(jumpToPage)
    if (!pageNum || pageNum < 1 || pageNum > totalPages) return

    setMovPage(pageNum)
    setJumpToPage("")
  }

  return (
    <div className="max-w-6xl space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Inventory</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Stock movements · {PAGE_SIZE} per page · {movementCount} records
          </p>
        </div>

        <Button onClick={() => setModalOpen(true)} className="flex items-center gap-2">
          <Plus size={16} /> Add stock
        </Button>

      </div>

      {/* <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium" style={{ color: 'var(--text)' }}>
          <Filter size={16} style={{ color: 'var(--text-muted)' }} />
          Filters
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative sm:col-span-2">
          
            <input className="input pl-9" placeholder="Search product name or reason…"
              value={movSearch} onChange={(e) => setMovSearch(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Type</label>
            <select className="input" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              {MOVEMENT_TYPES.map((o) => (
                <option key={o.value || 'all'} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Product</label>
            <select className="input" value={filterProductId} onChange={(e) => setFilterProductId(e.target.value)}>
              <option value="">All products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Sort</label>
            <select className="input" value={ordering} onChange={(e) => setOrdering(e.target.value)}>
              <option value="-created_at">Newest first</option>
              <option value="created_at">Oldest first</option>
              <option value="-quantity">Largest qty</option>
              <option value="quantity">Smallest qty</option>
            </select>
          </div>
        </div>
      </div> */}


      <div className="card p-5 space-y-4">
        {/* Header */}
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Filter size={16} className="text-muted-foreground" />
          <span>Filters</span>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">

          {/* Search */}
          <div className="relative lg:col-span-5 sm:col-span-2">
            <label className="text-xs font-medium mb-1 block text-muted-foreground">
              Seach Text
            </label>
            <input
              className="input w-full pl-9"
              placeholder="Search product name or reason…"
              value={movSearch}
              onChange={(e) => setMovSearch(e.target.value)}
            />
          </div>

          {/* Type */}
          <div className="lg:col-span-2">
            <label className="text-xs font-medium mb-1 block text-muted-foreground">
              Type
            </label>
            <select
              className="input w-full"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
            >
              {MOVEMENT_TYPES.map((o) => (
                <option key={o.value || 'all'} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {/* Product */}
          <div className="lg:col-span-3">
            <label className="text-xs font-medium mb-1 block text-muted-foreground">
              Product
            </label>

            <select
              className="input w-full"
              value={filterProductId}
              onChange={(e) => setFilterProductId(e.target.value)}
            >
              <option value="">All products</option>

              {products.map((p) => {
                const ex = p.extra_data || {}

                const composition =
                  typeof ex === "string"
                    ? (() => {
                      try {
                        return JSON.parse(ex)?.composition
                      } catch {
                        return ""
                      }
                    })()
                    : ex?.composition

                return (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {composition ? ` — ${composition}` : ""}
                  </option>
                )
              })}
            </select>
          </div>

          {/* Sort */}
          <div className="lg:col-span-2">
            <label className="text-xs font-medium mb-1 block text-muted-foreground">
              Sort
            </label>
            <select
              className="input w-full"
              value={ordering}
              onChange={(e) => setOrdering(e.target.value)}
            >
              <option value="-created_at">Newest</option>
              <option value="created_at">Oldest</option>
              <option value="-quantity">Largest</option>
              <option value="quantity">Smallest</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin w-8 h-8 border-2 border-t-transparent rounded-full"
            style={{ borderColor: 'var(--primary)' }} />
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="px-4 py-3 border-b font-semibold text-sm"
            style={{ borderColor: 'var(--border)', background: 'var(--surface-2)' }}>
            Stock movements
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['Product', 'Type', 'Qty', 'Before', 'After', 'Reason', 'Date'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase"
                      style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id} className="border-b hover:bg-[var(--surface-2)]"
                    style={{ borderColor: 'var(--border)' }}>
                    <td className="px-4 py-3 font-medium">{m.product_name}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium capitalize ${typeColors[m.movement_type] || ''}`}>
                        {m.movement_type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-1">
                        {m.movement_type === 'in' || m.movement_type === 'return'
                          ? <TrendingUp size={12} style={{ color: 'var(--success)' }} />
                          : <TrendingDown size={12} style={{ color: 'var(--danger)' }} />}
                        {m.quantity}
                      </span>
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-muted)' }}>{m.previous_stock}</td>
                    <td className="px-4 py-3 font-semibold">{m.new_stock}</td>
                    <td className="px-4 py-3 max-w-[160px] truncate" style={{ color: 'var(--text-muted)' }}
                      title={m.reason || ''}>
                      {m.reason || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                      {formatDateTime(m.created_at)}
                    </td>
                  </tr>
                ))}
                {movements.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-16 text-center" style={{ color: 'var(--text-muted)' }}>
                      <Warehouse size={36} className="mx-auto mb-3 opacity-30" />
                      <p>No movements match your filters.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>


          <div
            className="px-4 py-3 border-t"
            style={{
              borderColor: "var(--border)",
              background: "var(--surface-2)",
            }}
          >
            <Pagination
              currentPage={movPage}
              totalPages={totalPages}
              totalCount={movementCount}
              startItem={startItem}
              endItem={endItem}
              onPageChange={goToPage}
              jumpToPage={jumpToPage}
              setJumpToPage={setJumpToPage}
              onJumpSubmit={handlePageJump}
              pageSize={pageSize}
              onPageSizeChange={(size: number) => {
                setPageSize(size)
                setMovPage(1)
              }}
            />
          </div>

        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="card w-full max-w-sm">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg">Add stock</h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X size={20} style={{ color: 'var(--text-muted)' }} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Product *</label>
                <select className="input" value={form.product_id}
                  onChange={(e) => setForm({ ...form, product_id: e.target.value })}>
                  <option value="">Select product…</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (stock: {p.stock})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Quantity to add *</label>
                <input className="input" type="number" value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  placeholder="e.g. 50" />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Reason</label>
                <input className="input" value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  placeholder="e.g. New shipment" />
              </div>
            </div>
            <div className="flex gap-3 mt-6">

              <Button variant="outline" className='flex-1' onClick={() => setModalOpen(false)}>
                Cancel
              </Button>

              <Button
                className='flex-1'
                onClick={handleAddStock}
                disabled={saving}
              >
                {saving ? 'Saving…' : 'Add stock'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
