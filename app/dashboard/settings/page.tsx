'use client'
import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { storeApi } from '@/lib/api'
import { useStoreState } from '@/store/useStore'
import { useAuth } from '@/store/useAuth'
import { Settings, Store, User, Moon, Sun } from 'lucide-react'

export default function SettingsPage() {
  const { activeStore, setActiveStore } = useStoreState()
  const { user } = useAuth()
  const [storeForm, setStoreForm] = useState({ name: '', address: '', phone: '', currency: 'PKR' })
  const [saving, setSaving] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>('light')

  useEffect(() => {
    if (activeStore) {
      setStoreForm({
        name: activeStore.name,
        address: (activeStore as any).address || '',
        phone: (activeStore as any).phone || '',
        currency: activeStore.currency || 'PKR',
      })
    }
    const saved = localStorage.getItem('theme') as 'light' | 'dark' || 'light'
    setTheme(saved)
  }, [activeStore])

  const handleStoreSave = async () => {
    if (!activeStore) return
    setSaving(true)
    try {
      const { data } = await storeApi.update(activeStore.id, storeForm)
      setActiveStore({ ...activeStore, ...data })
      toast.success('Store settings saved!')
    } catch { toast.error('Save failed.') }
    finally { setSaving(false) }
  }

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    localStorage.setItem('theme', next)
    document.documentElement.setAttribute('data-theme', next)
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Manage your store and preferences</p>
      </div>

      {/* Store Settings */}
      <div className="card space-y-4">
        <div className="flex items-center gap-2 mb-2">
          <Store size={18} style={{ color: 'var(--primary)' }} />
          <h2 className="font-semibold">Store Information</h2>
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Store Name</label>
          <input className="input" value={storeForm.name}
            onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Address</label>
          <input className="input" value={storeForm.address}
            onChange={(e) => setStoreForm({ ...storeForm, address: e.target.value })}
            placeholder="Shop address" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-sm font-medium mb-1 block">Phone</label>
            <input className="input" value={storeForm.phone}
              onChange={(e) => setStoreForm({ ...storeForm, phone: e.target.value })} />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Currency</label>
            <select className="input" value={storeForm.currency}
              onChange={(e) => setStoreForm({ ...storeForm, currency: e.target.value })}>
              <option value="PKR">PKR - Pakistani Rupee</option>
              <option value="USD">USD - US Dollar</option>
              <option value="AED">AED - UAE Dirham</option>
              <option value="INR">INR - Indian Rupee</option>
            </select>
          </div>
        </div>
        <div className="pt-2">
          <div className="text-xs mb-2" style={{ color: 'var(--text-muted)' }}>Industry</div>
          <span className="px-3 py-1 rounded-full text-sm capitalize font-medium"
            style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}>
            {activeStore?.industry}
          </span>
        </div>
        <button onClick={handleStoreSave} disabled={saving}
          className="btn btn-primary disabled:opacity-60">
          {saving ? 'Saving…' : 'Save Store Settings'}
        </button>
      </div>

      {/* Account Info */}
      <div className="card space-y-3">
        <div className="flex items-center gap-2 mb-2">
          <User size={18} style={{ color: 'var(--primary)' }} />
          <h2 className="font-semibold">Account</h2>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--text-muted)' }}>Username</div>
            <div className="font-medium">{user?.username}</div>
          </div>
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--text-muted)' }}>Email</div>
            <div className="font-medium">{user?.email}</div>
          </div>
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--text-muted)' }}>Role</div>
            <div className="font-medium capitalize">{user?.role}</div>
          </div>
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--text-muted)' }}>Phone</div>
            <div className="font-medium">{user?.phone || '—'}</div>
          </div>
        </div>
      </div>

      {/* Appearance */}
      <div className="card">
        <div className="flex items-center gap-2 mb-4">
          <Settings size={18} style={{ color: 'var(--primary)' }} />
          <h2 className="font-semibold">Appearance</h2>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <div className="font-medium text-sm">Dark Mode</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Switch between light and dark theme
            </div>
          </div>
          <button onClick={toggleTheme}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border-2 transition-all"
            style={{
              borderColor: 'var(--border)',
              background: 'var(--surface-2)',
            }}>
            {theme === 'dark'
              ? <><Moon size={16} style={{ color: 'var(--primary)' }} /> Dark</>
              : <><Sun size={16} style={{ color: 'var(--warning)' }} /> Light</>}
          </button>
        </div>
      </div>

      {/* Subscription */}
      <div className="card" style={{ borderColor: 'var(--primary)' }}>
        <div className="flex items-center justify-between">
          <div>
            <div className="font-semibold">Current Plan</div>
            <div className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Upgrade for more features
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-full text-sm font-bold"
            style={{ background: 'var(--primary)', color: '#fff' }}>
            Free Trial
          </span>
        </div>
        <div className="mt-4 pt-4 border-t grid grid-cols-3 gap-3 text-center text-sm"
          style={{ borderColor: 'var(--border)' }}>
          {[
            { label: 'Products', val: '50 max' },
            { label: 'Daily Sales', val: '50 max' },
            { label: 'Reports', val: 'Basic' },
          ].map(({ label, val }) => (
            <div key={label}>
              <div className="font-semibold">{val}</div>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
