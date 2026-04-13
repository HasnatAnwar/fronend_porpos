'use client'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Link from 'next/link'
import { productApi } from '@/lib/api'
import { useStoreState } from '@/store/useStore'
import { Plus, Search, Edit2, Trash2, X, Layers } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export default function CategoriesPage() {
  const { activeStore } = useStoreState()
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [form, setForm] = useState({ name: '', description: '' })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (activeStore) load()
  }, [activeStore])

  const load = async () => {
    setLoading(true)
    try {
      const res = await productApi.categories()
      const list = res.data.results || res.data
      setCategories(Array.isArray(list) ? list : [])
    } catch {
      toast.error('Could not load categories.')
      setCategories([])
    } finally {
      setLoading(false)
    }
  }

  const filtered = categories.filter((c) =>
    c.name?.toLowerCase().includes(search.trim().toLowerCase())
  )

  const openCreate = () => {
    setEditing(null)
    setForm({ name: '', description: '' })
    setModalOpen(true)
  }

  const openEdit = (c: any) => {
    setEditing(c)
    setForm({
      name: c.name || '',
      description: c.description || '',
    })
    setModalOpen(true)
  }

  const handleSave = async () => {
    if (!form.name.trim()) {
      toast.error('Category name is required.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || '',
      }
      if (editing) {
        await productApi.updateCategory(editing.id, payload)
        toast.success('Category updated.')
      } else {
        await productApi.createCategory(payload)
        toast.success('Category created.')
      }
      setModalOpen(false)
      load()
    } catch (err: any) {
      const msg = err?.response?.data
      const detail =
        typeof msg === 'string'
          ? msg
          : msg?.detail || msg?.name?.[0] || 'Save failed.'
      toast.error(detail)
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete category "${name}"? Products in this category will have no category.`)) return
    try {
      await productApi.deleteCategory(id)
      toast.success('Category deleted.')
      load()
    } catch {
      toast.error('Delete failed.')
    }
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: 'var(--text)' }}>
            Categories
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Organize products for faster checkout and reporting.{' '}
            <Link href="/dashboard/products" className="font-medium" style={{ color: 'var(--primary)' }}>
              Products →
            </Link>
          </p>
        </div>
        {/* <button type="button" onClick={openCreate} className="btn-primary flex items-center justify-center gap-2">
          <Plus size={16} /> Add category
        </button> */}
        <Button
          onClick={openCreate}
        >
          <Plus size={20} /> Add Category
        </Button>

      </div>

      <div className="relative max-w-sm">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2"
          style={{ color: 'var(--text-muted)' }}
        />
        <input
          className="input pl-9"
          placeholder="Search categories…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div
            className="animate-spin w-8 h-8 border-2 border-t-transparent rounded-full"
            style={{ borderColor: 'var(--primary)' }}
          />
        </div>
      ) : (
        <div className="card p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                  {['Name', 'Description', 'Products', ''].map((h) => (
                    <th
                      key={h}
                      className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wide"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b hover:bg-[var(--surface-2)] transition-colors"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <td className="px-4 py-3 font-medium" style={{ color: 'var(--text)' }}>
                      {c.name}
                    </td>
                    <td className="px-4 py-3 max-w-[220px] truncate" style={{ color: 'var(--text-muted)' }}>
                      {c.description || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium"
                        style={{ background: 'var(--surface-2)', color: 'var(--text-muted)' }}
                      >
                        {c.product_count ?? 0}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="p-1.5 rounded hover:bg-blue-50 transition-colors"
                          title="Edit"
                        >
                          <Edit2 size={14} style={{ color: 'var(--primary)' }} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id, c.name)}
                          className="p-1.5 rounded hover:bg-red-50 transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={14} style={{ color: 'var(--danger)' }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-16 text-center" style={{ color: 'var(--text-muted)' }}>
                      <Layers size={36} className="mx-auto mb-3 opacity-30" />
                      <p>{search.trim() ? 'No categories match your search.' : 'No categories yet.'}</p>
                      {!search.trim() && (
                        <button type="button" onClick={openCreate} className="btn-primary mt-3 text-sm">
                          Add first category
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="card w-full max-w-md">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-bold text-lg" style={{ color: 'var(--text)' }}>
                {editing ? 'Edit category' : 'New category'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close">
                <X size={20} style={{ color: 'var(--text-muted)' }} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Name *</label>
                <input
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Beverages"
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Description</label>
                <textarea
                  className="input min-h-[88px] resize-y"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Optional notes"
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              

              <Button
              className='flex-1'
                variant="outline"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </Button>


              <Button
                className='flex-1'
                onClick={handleSave}
              >
                {saving ? 'Saving…' : editing ? 'Update' : 'Create'}
              </Button>

            


            </div>
          </div>
        </div>
      )}
    </div>
  )
}
