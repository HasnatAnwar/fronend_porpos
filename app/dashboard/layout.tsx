'use client'
import { useEffect, useState, useCallback } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@/store/useAuth'
import { useStoreState } from '@/store/useStore'
import { useOfflineSync } from '@/hooks/useOfflineSync'
import {
  LayoutDashboard, Package, ShoppingCart, BarChart2,
  Warehouse, Settings, LogOut, Menu, X, ChevronDown,
  Wifi, WifiOff, Bell, Layers, Receipt
} from 'lucide-react'

const NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/dashboard/sales', label: 'New Sale', icon: ShoppingCart },
  { href: '/dashboard/sales-history', label: 'Sales', icon: Receipt },
  { href: '/dashboard/products', label: 'Products', icon: Package },
  { href: '/dashboard/categories', label: 'Categories', icon: Layers },
  { href: '/dashboard/inventory', label: 'Inventory', icon: Warehouse },
  { href: '/dashboard/reports', label: 'Reports', icon: BarChart2 },
  { href: '/dashboard/settings', label: 'Settings', icon: Settings },
]

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, logout, isAuthenticated } = useAuth()
  const { activeStore } = useStoreState()
  const { isOnline, pendingCount } = useOfflineSync()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [persistReady, setPersistReady] = useState(false)
  const router = useRouter()
  const pathname = usePathname()

  const syncPersistReady = useCallback(() => {
    if (useAuth.persist.hasHydrated() && useStoreState.persist.hasHydrated()) {
      setPersistReady(true)
    }
  }, [])

  useEffect(() => {
    syncPersistReady()
    const unsubAuth = useAuth.persist.onFinishHydration(syncPersistReady)
    const unsubStore = useStoreState.persist.onFinishHydration(syncPersistReady)
    return () => {
      unsubAuth()
      unsubStore()
    }
  }, [syncPersistReady])

  useEffect(() => {
    if (!persistReady) return
    if (!isAuthenticated) {
      router.replace('/login')
      return
    }
    if (!activeStore) router.replace('/setup')
  }, [persistReady, isAuthenticated, activeStore, router])

  useEffect(() => {
    const saved = localStorage.getItem('theme') as 'light' | 'dark' || 'light'
    setTheme(saved)
    document.documentElement.setAttribute('data-theme', saved)
  }, [])

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    localStorage.setItem('theme', next)
    document.documentElement.setAttribute('data-theme', next)
  }

  const handleLogout = () => {
    logout()
    router.replace('/login')
  }

  if (!persistReady) return null
  if (!isAuthenticated || !activeStore) return null

  return (
    <div className="flex h-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col transition-transform duration-200
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:relative lg:translate-x-0`}
        style={{ background: 'var(--surface)', borderRight: '1px solid var(--border)' }}>

        {/* Logo */}
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold"
              style={{ background: 'var(--primary)' }}>P</div>
            <div>
              <div className="font-bold text-sm truncate max-w-[130px]">{activeStore?.name}</div>
              <div className="text-xs capitalize" style={{ color: 'var(--text-muted)' }}>
                {activeStore?.industry}
              </div>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden">
            <X size={20} style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href
            return (
              <Link key={href} href={href}
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors"
                style={{
                  background: active ? 'var(--primary-light)' : 'transparent',
                  color: active ? 'var(--primary)' : 'var(--text-muted)',
                }}>
                <Icon size={18} />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t space-y-2" style={{ borderColor: 'var(--border)' }}>
          {/* Online status */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs"
            style={{ background: isOnline ? '#dcfce7' : '#fee2e2', color: isOnline ? '#166534' : '#991b1b' }}>
            {isOnline ? <Wifi size={14} /> : <WifiOff size={14} />}
            {isOnline ? 'Online' : `Offline ${pendingCount > 0 ? `(${pendingCount} pending)` : ''}`}
          </div>
          {/* User */}
          <div className="flex items-center justify-between px-3 py-2 rounded-lg"
            style={{ background: 'var(--surface-2)' }}>
            <div>
              <div className="text-sm font-medium truncate max-w-[110px]">{user?.username}</div>
              <div className="text-xs capitalize" style={{ color: 'var(--text-muted)' }}>{user?.role}</div>
            </div>
            <button onClick={handleLogout} title="Logout"
              className="p-1.5 rounded-lg hover:bg-red-100 transition-colors">
              <LogOut size={16} style={{ color: 'var(--danger)' }} />
            </button>
          </div>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="flex items-center justify-between px-5 py-3 border-b shrink-0"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden">
            <Menu size={22} style={{ color: 'var(--text)' }} />
          </button>
          <div className="hidden lg:block text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
            {activeStore?.name}
          </div>
          <div className="flex items-center gap-3">
            <button onClick={toggleTheme}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-lg"
              style={{ background: 'var(--surface-2)' }}>
              {theme === 'light' ? '🌙' : '☀️'}
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-5 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
