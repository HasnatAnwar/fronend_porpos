'use client'
import { useEffect, useState, useCallback } from 'react'
import toast from 'react-hot-toast'
import { productApi } from '@/lib/api'
import { useStoreState } from '@/store/useStore'
import { formatCurrency } from '@/lib/utils'
import { Plus, Search, Edit2, Trash2, X, Package, AlertTriangle, ChevronLeft, ChevronRight, Filter } from 'lucide-react'
import { getVariationDefs, getExtraPharmacyLabels } from '@/lib/productVariations'
import Pagination from '@/components/ui/Pagination'





const UNITS = ['piece', 'kg', 'gram', 'liter', 'ml', 'box', 'dozen', 'meter']



function variantDetailsText(p: any): string {
  const ex = (p?.extra_data || {}) as Record<string, unknown>
  const { composition, salt } = getExtraPharmacyLabels(ex)
  const defs = getVariationDefs(ex)
  const bits: string[] = []
  if (composition) bits.push(composition)
  if (salt) bits.push(`Salt: ${salt}`)
  if (defs.length) bits.push(defs.map((d) => `${d.key}: ${d.values.join(', ')}`).join(' · '))
  return bits.length ? bits.join(' · ') : '—'
}

export default function ProductsPage() {
  const { activeStore } = useStoreState()
  const [products, setProducts] = useState<any[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [page, setPage] = useState(1)
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [filterCategory, setFilterCategory] = useState('')
  const [filterActive, setFilterActive] = useState<string>('')
  const [filterLowStock, setFilterLowStock] = useState(false)
  const [ordering, setOrdering] = useState('name')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [form, setForm] = useState(defaultForm())
  const [saving, setSaving] = useState(false)

  const [pageSize, setPageSize] = useState(10)




  const currentPage = page;

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const startItem =
    totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;

  const endItem = Math.min(currentPage * pageSize, totalCount);

  // Jump state
  const [jumpToPage, setJumpToPage] = useState("");

  // Page change handler
  const goToPage = (p: number) => {
    if (p < 1 || p > totalPages) return;
    setPage(p);
  };

  // Jump submit
  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();

    const pageNum = Number(jumpToPage);

    if (!pageNum || pageNum < 1 || pageNum > totalPages) return;

    setPage(pageNum);
    setJumpToPage("");
  };




  function defaultForm() {
    return {
      name: '', description: '', sku: '', barcode: '',
      price: '', cost_price: '', stock: '', min_stock: '5',
      unit: 'piece', category: '', extra_data: '{}', is_active: true,
      composition: '', salt: '',
      variationRows: [{ key: '', values: '' }] as { key: string; values: string }[],
    }
  }

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => clearTimeout(t)
  }, [search])


  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, filterCategory, filterActive, filterLowStock, ordering, pageSize])

  const load = useCallback(async () => {
    if (!activeStore) return
    setLoading(true)
    try {
      const [pRes, cRes] = await Promise.all([
        productApi.list({
          page,
          // page_size: PAGE_SIZE,
          page_size: pageSize,
          search: debouncedSearch || undefined,
          category: filterCategory || undefined,
          is_active: filterActive === '' ? undefined : filterActive,
          low_stock: filterLowStock ? 'true' : undefined,
          ordering: ordering || undefined,
        }),
        productApi.categories(),
      ])
      const pdata = pRes.data
      if (pdata.results) {
        setProducts(pdata.results)
        setTotalCount(typeof pdata.count === 'number' ? pdata.count : pdata.results.length)
      } else {
        const list = Array.isArray(pdata) ? pdata : []
        setProducts(list)
        setTotalCount(list.length)
      }
      setCategories(cRes.data.results || cRes.data)
    } finally {
      setLoading(false)
    }
  }, [activeStore, page, debouncedSearch, filterCategory, filterActive, filterLowStock, ordering])

  useEffect(() => {
    if (activeStore) load()
  }, [activeStore, load])

  const openCreate = () => { setEditing(null); setForm(defaultForm()); setModalOpen(true) }

  const openEdit = (p: any) => {
    setEditing(p)
    const ex = (p.extra_data || {}) as Record<string, unknown>
    const defs = getVariationDefs(ex)
    const variationRows =
      defs.length > 0
        ? defs.map((d) => ({ key: d.key, values: d.values.join(', ') }))
        : [{ key: '', values: '' }]
    const { composition: _c, salt: _s, variations: _v, ...restExtra } = ex as Record<string, unknown>
    setForm({
      name: p.name, description: p.description || '', sku: p.sku || '',
      barcode: p.barcode || '', price: p.price, cost_price: p.cost_price,
      stock: p.stock, min_stock: p.min_stock, unit: p.unit,
      category: p.category || '', extra_data: JSON.stringify(restExtra),
      is_active: p.is_active,
      composition: typeof ex.composition === 'string' ? ex.composition : '',
      salt: typeof ex.salt === 'string' ? ex.salt : '',
      variationRows,
    })
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!form.name || !form.price) { toast.error('Name and price are required!'); return }
    setSaving(true)
    try {
      let base: Record<string, unknown> = {}
      try { base = JSON.parse(form.extra_data || '{}') } catch { }
      const variations = form.variationRows
        .filter((r) => r.key.trim() && r.values.trim())
        .map((r) => ({
          key: r.key.trim(),
          values: r.values.split(',').map((s) => s.trim()).filter(Boolean),
        }))
      const extra: Record<string, unknown> = { ...base }
      if (variations.length > 0) extra.variations = variations
      else delete extra.variations
      if (form.composition.trim()) extra.composition = form.composition.trim()
      else delete extra.composition
      if (form.salt.trim()) extra.salt = form.salt.trim()
      else delete extra.salt

      const {
        variationRows: _vr,
        composition: _co,
        salt: _sa,
        ...formFields
      } = form as typeof form & { variationRows: unknown; composition: string; salt: string }
      const payload = { ...formFields, extra_data: extra, store_id: activeStore!.id }
      if (editing) {
        await productApi.update(editing.id, payload)
        toast.success('Product updated!')
      } else {
        await productApi.create(payload)
        toast.success('Product created!')
      }
      setModalOpen(false)
      load()
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Save failed.')
    } finally { setSaving(false) }
  }

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete "${name}"?`)) return
    try {
      await productApi.delete(id)
      toast.success('Deleted.')
      load()
    } catch { toast.error('Delete failed.') }
  }

  const currency = activeStore?.currency || 'PKR'
  const industryFeatures = activeStore?.features || []

  return (
    <div className="max-w-6xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Products</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {/* {totalCount} products · {PAGE_SIZE} per page */}
            {totalCount} products · {pageSize} per page
          </p>
        </div>
        <button onClick={openCreate} className=" btn btn-primary flex items-center gap-2">
          <Plus size={16} /> Add Product
        </button>
      </div>

      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-medium" style={{ color: 'var(--text)' }}>
          <Filter size={16} style={{ color: 'var(--text-muted)' }} />
          Search &amp; filters
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          <div className="relative sm:col-span-2">
            {/* <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--text-muted)' }} /> */}
              <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Text</label>
            <input className="input pl-9" placeholder="Type Here for Search name, SKU, barcode…"
              value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Category</label>
            <select className="input" value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}>
              <option value="">All</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Status</label>
            <select className="input" value={filterActive}
              onChange={(e) => setFilterActive(e.target.value)}>
              <option value="">All</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium block mb-1" style={{ color: 'var(--text-muted)' }}>Sort</label>
            <select className="input" value={ordering} onChange={(e) => setOrdering(e.target.value)}>
              <option value="name">Name A–Z</option>
              <option value="-name">Name Z–A</option>
              <option value="-created_at">Newest</option>
              <option value="created_at">Oldest</option>
              <option value="price">Price low</option>
              <option value="-price">Price high</option>
              <option value="stock">Stock low</option>
              <option value="-stock">Stock high</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer pt-6 sm:pt-8">
            <input type="checkbox" checked={filterLowStock}
              onChange={(e) => setFilterLowStock(e.target.checked)} />
            <span style={{ color: 'var(--text)' }}>Low stock only</span>
          </label>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin w-8 h-8 border-2 border-t-transparent rounded-full"
            style={{ borderColor: 'var(--primary)' }} />
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                  {['Name', 'Category', 'Variants / details', 'Price', 'Cost', 'Stock', 'Status', ''].map((h) => (
                    <th key={h} className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide"
                      style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-b hover:bg-[var(--surface-2)] transition-colors"
                    style={{ borderColor: 'var(--border)' }}>
                    <td className="px-4 py-3">
                      <div className="font-medium">{p.name}</div>
                      {p.barcode && <div className="text-xs" style={{ color: 'var(--text-muted)' }}>#{p.barcode}</div>}
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-muted)' }}>
                      {p.category_name || '—'}
                    </td>
                    <td className="px-4 py-3 max-w-[220px]">
                      <div className="text-xs line-clamp-3" style={{ color: 'var(--text-muted)' }}
                        title={variantDetailsText(p)}>
                        {variantDetailsText(p)}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold" style={{ color: 'var(--primary)' }}>
                      {formatCurrency(parseFloat(p.price), currency)}
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-muted)' }}>
                      {formatCurrency(parseFloat(p.cost_price), currency)}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${p.stock <= 0 ? 'bg-red-100 text-red-700' :
                        p.is_low_stock ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'
                        }`}>
                        {p.is_low_stock && p.stock > 0 && <AlertTriangle size={10} />}
                        {p.stock} {p.unit}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                        }`}>
                        {p.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => openEdit(p)}
                          className="p-1.5 rounded hover:bg-blue-50 transition-colors">
                          <Edit2 size={14} style={{ color: 'var(--primary)' }} />
                        </button>
                        <button onClick={() => handleDelete(p.id, p.name)}
                          className="p-1.5 rounded hover:bg-red-50 transition-colors">
                          <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-16 text-center" style={{ color: 'var(--text-muted)' }}>
                      <Package size={36} className="mx-auto mb-3 opacity-30" />
                      <p>No products yet.</p>
                      <button onClick={openCreate} className=" btn btn-primary mt-3 text-sm">
                        Add First Product
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>


          {/* pagination */}


          <div
            className="px-4 py-3 border-t"
            style={{
              borderColor: "var(--border)",
              background: "var(--surface-2)",
            }}
          >

            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalCount={totalCount}
              startItem={startItem}
              endItem={endItem}
              onPageChange={goToPage}
              jumpToPage={jumpToPage}
              setJumpToPage={setJumpToPage}
              onJumpSubmit={handlePageJump}
              pageSize={pageSize}
              onPageSizeChange={(size: number) => {
                setPageSize(size)
                setPage(1)
              }}
            />

          </div>


        </div>
      )}

      {/* Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="card w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg">{editing ? 'Edit Product' : 'Add Product'}</h2>
              <button onClick={() => setModalOpen(false)}>
                <X size={20} style={{ color: 'var(--text-muted)' }} />
              </button>
            </div>
            <div className="space-y-4">
              {/* Name */}
              <div>
                <label className="text-sm font-medium mb-1 block">Product Name *</label>
                <input className="input" value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Basmati Rice 1kg" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium mb-1 block">Sale Price *</label>
                  <input className="input" type="number" value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="0.00" />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Cost Price</label>
                  <input className="input" type="number" value={form.cost_price}
                    onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                    placeholder="0.00" />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Stock</label>
                  <input className="input" type="number" value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    placeholder="0" />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Min Stock Alert</label>
                  <input className="input" type="number" value={form.min_stock}
                    onChange={(e) => setForm({ ...form, min_stock: e.target.value })}
                    placeholder="5" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium mb-1 block">Unit</label>
                  <select className="input" value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                    {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Category</label>
                  <select className="input" value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option value="">No Category</option>
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium mb-1 block">SKU</label>
                  <input className="input" value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="Optional" />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Barcode</label>
                  <input className="input" value={form.barcode}
                    onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    placeholder="Optional" />
                </div>
              </div>

              <div className="border-t pt-4 space-y-3" style={{ borderColor: 'var(--border)' }}>
                <p className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                  POS variations & labels
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Pharmacy: composition / salt. Any store: options shoppers pick at checkout (e.g. Strength: 1mg, 2mg — Size: 34, 36).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Composition</label>
                    <input
                      className="input"
                      value={form.composition}
                      onChange={(e) => setForm({ ...form, composition: e.target.value })}
                      placeholder="e.g. Paracetamol"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Salt / active</label>
                    <input
                      className="input"
                      value={form.salt}
                      onChange={(e) => setForm({ ...form, salt: e.target.value })}
                      placeholder="e.g. Paracetamol BP"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium block">Variation options (POS)</label>
                  {form.variationRows.map((row, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row gap-2">
                      <input
                        className="input sm:flex-1"
                        placeholder="Label e.g. Strength, Size"
                        value={row.key}
                        onChange={(e) => {
                          const next = [...form.variationRows]
                          next[idx] = { ...next[idx], key: e.target.value }
                          setForm({ ...form, variationRows: next })
                        }}
                      />
                      <input
                        className="input sm:flex-[2]"
                        placeholder="Values comma-separated e.g. 1mg, 2mg, 5ml"
                        value={row.values}
                        onChange={(e) => {
                          const next = [...form.variationRows]
                          next[idx] = { ...next[idx], values: e.target.value }
                          setForm({ ...form, variationRows: next })
                        }}
                      />
                      {form.variationRows.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-ghost text-sm shrink-0"
                          onClick={() =>
                            setForm({
                              ...form,
                              variationRows: form.variationRows.filter((_, i) => i !== idx),
                            })
                          }
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn btn-ghost text-sm"
                    onClick={() =>
                      setForm({
                        ...form,
                        variationRows: [...form.variationRows, { key: '', values: '' }],
                      })
                    }
                  >
                    + Add variation type
                  </button>
                </div>
              </div>

              {/* Industry-specific fields */}
              {industryFeatures.includes('expiry') && (
                <div>
                  <label className="text-sm font-medium mb-1 block">Expiry Date</label>
                  <input className="input" type="date"
                    onChange={(e) => {
                      let ed = {}
                      try { ed = JSON.parse(form.extra_data) } catch { }
                      setForm({ ...form, extra_data: JSON.stringify({ ...ed, expiry_date: e.target.value }) })
                    }} />
                </div>
              )}
              {industryFeatures.includes('size') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Size</label>
                    <input className="input" placeholder="S, M, L, XL"
                      onChange={(e) => {
                        let ed = {}; try { ed = JSON.parse(form.extra_data) } catch { }
                        setForm({ ...form, extra_data: JSON.stringify({ ...ed, size: e.target.value }) })
                      }} />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Color</label>
                    <input className="input" placeholder="Black, Red…"
                      onChange={(e) => {
                        let ed = {}; try { ed = JSON.parse(form.extra_data) } catch { }
                        setForm({ ...form, extra_data: JSON.stringify({ ...ed, color: e.target.value }) })
                      }} />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2">
                <input type="checkbox" id="is_active" checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                <label htmlFor="is_active" className="text-sm">Active (visible in POS)</label>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button onClick={() => setModalOpen(false)} className="btn btn-ghost flex-1">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="btn btn-primary flex-1 disabled:opacity-60">
                {saving ? 'Saving…' : editing ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
