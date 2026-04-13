'use client'
import { useEffect, useState } from 'react'
import { reportsApi, productApi } from '@/lib/api'
import { useStoreState } from '@/store/useStore'
import { formatCurrency } from '@/lib/utils'
import {
  TrendingUp, TrendingDown, ShoppingCart,
  Package, AlertTriangle, DollarSign
} from 'lucide-react'
import {
  ResponsiveContainer, AreaChart, Area,
  XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts'
import Link from 'next/link'

export default function DashboardPage() {
  const { activeStore } = useStoreState()
  const [stats, setStats] = useState<any>(null)
  const [salesChart, setSalesChart] = useState<any[]>([])
  const [lowStock, setLowStock] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!activeStore) return
    Promise.all([
      reportsApi.dashboard(),
      reportsApi.sales({ period: 'daily' }),
      productApi.lowStock(),
    ]).then(([dashRes, salesRes, stockRes]) => {
      setStats(dashRes.data)
      // Last 7 days
      const all = salesRes.data || []
      setSalesChart(all.slice(-7).map((d: any) => ({
        date: new Date(d.period).toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric' }),
        sales: parseFloat(d.total_sales || 0),
        count: d.sale_count,
      })))
      setLowStock(stockRes.data?.slice(0, 5) || [])
    }).catch(() => {}).finally(() => setLoading(false))
  }, [activeStore])

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin w-8 h-8 border-2 border-t-transparent rounded-full"
        style={{ borderColor: 'var(--primary)' }} />
    </div>
  )

  const currency = activeStore?.currency || 'PKR'
  const todayTotal = stats?.today?.total || 0
  const growthPct = stats?.today?.growth_pct || 0
  const todayCount = stats?.today?.count || 0
  const monthTotal = stats?.month?.total || 0
  const lowStockCount = stats?.low_stock_count || 0

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text)' }}>Dashboard</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
          {new Date().toLocaleDateString('en-PK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Today's Sales"
          value={formatCurrency(todayTotal, currency)}
          sub={`${growthPct >= 0 ? '+' : ''}${growthPct}% vs yesterday`}
          trend={growthPct >= 0 ? 'up' : 'down'}
          icon={<DollarSign size={20} />}
          color="var(--primary)"
        />
        <StatCard
          label="Transactions"
          value={todayCount.toString()}
          sub="Today"
          icon={<ShoppingCart size={20} />}
          color="var(--success)"
        />
        <StatCard
          label="This Month"
          value={formatCurrency(monthTotal, currency)}
          sub="Total revenue"
          icon={<TrendingUp size={20} />}
          color="#8b5cf6"
        />
        <StatCard
          label="Low Stock"
          value={lowStockCount.toString()}
          sub="Items need reorder"
          icon={<AlertTriangle size={20} />}
          color="var(--warning)"
          alert={lowStockCount > 0}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Chart */}
        <div className="card lg:col-span-2">
          <h2 className="font-semibold mb-4" style={{ color: 'var(--text)' }}>
            Sales – Last 7 Days
          </h2>
          {salesChart.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={salesChart}>
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--text-muted)' }} />
                <Tooltip
                  contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8 }}
                  formatter={(val: number) => [formatCurrency(val, currency), 'Sales']}
                />
                <Area type="monotone" dataKey="sales" stroke="var(--primary)"
                  strokeWidth={2} fill="url(#salesGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center"
              style={{ color: 'var(--text-muted)' }}>
              No sales data yet. <Link href="/dashboard/sales" style={{ color: 'var(--primary)' }} className="ml-1">Make a sale →</Link>
            </div>
          )}
        </div>

        {/* Top products & low stock */}
        <div className="space-y-4">
          {/* Top products today */}
          <div className="card">
            <h2 className="font-semibold mb-3" style={{ color: 'var(--text)' }}>Top Products Today</h2>
            {stats?.top_products_today?.length > 0 ? (
              <div className="space-y-2">
                {stats.top_products_today.map((p: any, i: number) => (
                  <div key={i} className="flex items-center justify-between text-sm">
                    <span className="truncate max-w-[140px]">{p.product_name}</span>
                    <span className="font-medium" style={{ color: 'var(--primary)' }}>
                      {p.total_qty} sold
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>No sales today yet.</p>
            )}
          </div>

          {/* Low stock alert */}
          {lowStock.length > 0 && (
            <div className="card" style={{ borderColor: 'var(--warning)' }}>
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle size={16} style={{ color: 'var(--warning)' }} />
                <h2 className="font-semibold text-sm" style={{ color: 'var(--warning)' }}>
                  Low Stock Alert
                </h2>
              </div>
              <div className="space-y-2">
                {lowStock.map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between text-sm">
                    <span className="truncate max-w-[130px]">{p.name}</span>
                    <span className="font-bold" style={{ color: 'var(--danger)' }}>
                      {p.stock} left
                    </span>
                  </div>
                ))}
              </div>
              <Link href="/dashboard/inventory"
                className="block text-center text-xs mt-3 font-medium"
                style={{ color: 'var(--primary)' }}>
                Manage Inventory →
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, sub, icon, color, trend, alert }: any) {
  return (
    <div className="card flex flex-col gap-3" style={alert ? { borderColor: 'var(--warning)' } : {}}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
          {label}
        </span>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: color + '20', color }}>
          {icon}
        </div>
      </div>
      <div className="text-2xl font-bold" style={{ color: 'var(--text)' }}>{value}</div>
      {sub && (
        <div className="flex items-center gap-1 text-xs" style={{
          color: trend === 'up' ? 'var(--success)' : trend === 'down' ? 'var(--danger)' : 'var(--text-muted)'
        }}>
          {trend === 'up' && <TrendingUp size={12} />}
          {trend === 'down' && <TrendingDown size={12} />}
          {sub}
        </div>
      )}
    </div>
  )
}
