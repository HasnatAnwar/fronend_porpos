'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { storeApi } from '@/lib/api'
import { useStoreState } from '@/store/useStore'

const INDUSTRIES = [
  { value: 'grocery', label: '🛒 Grocery Store', desc: 'Supermarket, kiryana, daily items' },
  { value: 'medical', label: '💊 Medical / Pharmacy', desc: 'Medicine, expiry tracking, batch' },
  { value: 'garments', label: '👕 Garments', desc: 'Clothing, size & color variants' },
  { value: 'mobile', label: '📱 Mobile Accessories', desc: 'Phones, accessories, IMEI' },
  { value: 'general', label: '🏪 General Store', desc: 'Any other retail business' },
]

export default function SetupPage() {
  const [step, setStep] = useState(1)
  const [selected, setSelected] = useState('')
  const [storeName, setStoreName] = useState('')
  const [address, setAddress] = useState('')
  const [loading, setLoading] = useState(false)
  const { setActiveStore, setStores } = useStoreState()
  const router = useRouter()

  const handleCreate = async () => {
    if (!storeName || !selected) return
    setLoading(true)
    try {
      const { data } = await storeApi.create({
        name: storeName,
        industry: selected,
        address,
      })
      setStores([data])
      setActiveStore(data)
      toast.success(`${storeName} store created! 🎉`)
      router.push('/dashboard/sales')
    } catch (err: any) {
      toast.error('Could not create store. Try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-12"
      style={{ background: 'var(--bg)' }}>
      <div className="card w-full max-w-lg">
        {/* Progress */}
        <div className="flex items-center gap-2 mb-8">
          {[1, 2].map((s) => (
            <div key={s} className="flex items-center gap-2 flex-1">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                step >= s
                  ? 'text-white'
                  : 'text-[var(--text-muted)]'
              }`}
                style={{ background: step >= s ? 'var(--primary)' : 'var(--border)' }}>
                {s}
              </div>
              {s < 2 && <div className="flex-1 h-1 rounded" style={{
                background: step > s ? 'var(--primary)' : 'var(--border)'
              }} />}
            </div>
          ))}
        </div>

        {step === 1 && (
          <>
            <h2 className="text-xl font-bold mb-1" style={{ color: 'var(--text)' }}>
              Select your industry
            </h2>
            <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
              This configures your POS features automatically
            </p>
            <div className="space-y-3">
              {INDUSTRIES.map((ind) => (
                <button
                  key={ind.value}
                  onClick={() => setSelected(ind.value)}
                  className="w-full text-left p-4 rounded-xl border-2 transition-all"
                  style={{
                    borderColor: selected === ind.value ? 'var(--primary)' : 'var(--border)',
                    background: selected === ind.value ? 'var(--primary-light)' : 'var(--surface)',
                  }}
                >
                  <div className="font-semibold">{ind.label}</div>
                  <div className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>{ind.desc}</div>
                </button>
              ))}
            </div>
            <button
              disabled={!selected}
              onClick={() => setStep(2)}
              className="btn-primary w-full mt-6 disabled:opacity-40"
            >
              Continue →
            </button>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="text-xl font-bold mb-1" style={{ color: 'var(--text)' }}>
              Store details
            </h2>
            <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
              Enter your store information
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Store Name *</label>
                <input
                  className="input"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="My Awesome Store"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Address (optional)</label>
                <input
                  className="input"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Shop #1, Main Bazaar..."
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setStep(1)} className="btn-ghost flex-1">← Back</button>
              <button
                disabled={!storeName || loading}
                onClick={handleCreate}
                className="btn-primary flex-1 disabled:opacity-40"
              >
                {loading ? 'Creating…' : 'Create Store 🚀'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
