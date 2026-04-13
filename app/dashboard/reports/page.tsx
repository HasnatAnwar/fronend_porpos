'use client'
import { useEffect, useState } from 'react'
import { reportsApi } from '@/lib/api'
import { useStoreState } from '@/store/useStore'
import { formatCurrency, formatDate } from '@/lib/utils'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis,
  Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend
} from 'recharts'

const COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#8b5cf6']

export default function ReportsPage() {
  const { activeStore } = useStoreState()
  const [period, setPeriod] = useState('daily')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [salesData, setSalesData] = useState<any[]>([])
  const [topProducts, setTopProducts] = useState<any[]>([])
  const [paymentData, setPaymentData] = useState<any[]>([])
  const [profit, setProfit] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => { if (activeStore) load() }, [activeStore, period, dateFrom, dateTo])

  const load = async () => {
    setLoading(true)
    const params = { period, date_from: dateFrom || undefined, date_to: dateTo || undefined }
    try {
      const [sRes, tRes, pRes, prRes] = await Promise.all([
        reportsApi.sales(params),
        reportsApi.topProducts(params),
        reportsApi.paymentMethods(params),
        reportsApi.profit(params),
      ])
      setSalesData(sRes.data.map((d: any) => ({
        label: new Date(d.period).toLocaleDateString('en-PK', {
          day: 'numeric', month: 'short'
        }),
        sales: parseFloat(d.total_sales || 0),
        count: d.sale_count,
      })))
      setTopProducts(tRes.data)
      setPaymentData(pRes.data.map((d: any) => ({
        name: d.payment_method,
        value: parseFloat(d.total || 0),
        count: d.count,
      })))
      setProfit(prRes.data)
    } finally { setLoading(false) }
  }

  const currency = activeStore?.currency || 'PKR'

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Reports & Analytics</h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Track your business performance
        </p>
      </div>

      {/* Filters */}
      <div className="card flex flex-wrap gap-4 items-center">
        <div className="flex gap-2">
          {['daily', 'weekly', 'monthly'].map((p) => (
            <button key={p} onClick={() => setPeriod(p)}
              className="px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors"
              style={{
                background: period === p ? 'var(--primary)' : 'var(--surface-2)',
                color: period === p ? '#fff' : 'var(--text)',
              }}>
              {p}
            </button>
          ))}
        </div>
        <div className="flex gap-2 items-center ml-auto">
          <input type="date" className="input text-sm py-1.5 w-36"
            value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          <span style={{ color: 'var(--text-muted)' }}>to</span>
          <input type="date" className="input text-sm py-1.5 w-36"
            value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
        </div>
      </div>

      {/* Profit Cards */}
      {profit && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Revenue', value: formatCurrency(profit.total_revenue, currency), color: 'var(--primary)' },
            { label: 'Cost', value: formatCurrency(profit.total_cost, currency), color: 'var(--danger)' },
            { label: 'Gross Profit', value: formatCurrency(profit.gross_profit, currency), color: 'var(--success)' },
            { label: 'Margin', value: `${profit.profit_margin_pct}%`, color: '#8b5cf6' },
          ].map(({ label, value, color }) => (
            <div key={label} className="card">
              <div className="text-xs uppercase tracking-wide mb-1" style={{ color: 'var(--text-muted)' }}>
                {label}
              </div>
              <div className="text-xl font-bold" style={{ color }}>{value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Chart */}
        <div className="card lg:col-span-2">
          <h2 className="font-semibold mb-4">Sales Over Time</h2>
          {loading ? (
            <div className="h-48 flex items-center justify-center">
              <div className="animate-spin w-6 h-6 border-2 border-t-transparent rounded-full"
                style={{ borderColor: 'var(--primary)' }} />
            </div>
          ) : salesData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={salesData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip
                  contentStyle={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8 }}
                  formatter={(val: number) => [formatCurrency(val, currency), 'Sales']}
                />
                <Bar dataKey="sales" fill="var(--primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center" style={{ color: 'var(--text-muted)' }}>
              No data for this period
            </div>
          )}
        </div>

        {/* Payment Methods Pie */}
        <div className="card">
          <h2 className="font-semibold mb-4">Payment Methods</h2>
          {paymentData.length > 0 ? (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={paymentData} dataKey="value" nameKey="name"
                  cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) =>
                    `${name} ${(percent * 100).toFixed(0)}%`}>
                  {paymentData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => formatCurrency(val, currency)} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center" style={{ color: 'var(--text-muted)' }}>
              No payment data
            </div>
          )}
        </div>
      </div>

      {/* Top Products Table */}
      <div className="card">
        <h2 className="font-semibold mb-4">Top Products by Revenue</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                <th className="text-left py-2 px-3 font-semibold text-xs uppercase"
                  style={{ color: 'var(--text-muted)' }}>#</th>
                <th className="text-left py-2 px-3 font-semibold text-xs uppercase"
                  style={{ color: 'var(--text-muted)' }}>Product</th>
                <th className="text-right py-2 px-3 font-semibold text-xs uppercase"
                  style={{ color: 'var(--text-muted)' }}>Qty Sold</th>
                <th className="text-right py-2 px-3 font-semibold text-xs uppercase"
                  style={{ color: 'var(--text-muted)' }}>Revenue</th>
              </tr>
            </thead>
            <tbody>
              {topProducts.map((p, i) => (
                <tr key={i} style={{ borderBottom: '1px solid var(--border)' }}
                  className="hover:bg-[var(--surface-2)]">
                  <td className="py-2.5 px-3" style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                  <td className="py-2.5 px-3 font-medium">{p.product_name}</td>
                  <td className="py-2.5 px-3 text-right">{p.total_qty}</td>
                  <td className="py-2.5 px-3 text-right font-semibold" style={{ color: 'var(--primary)' }}>
                    {formatCurrency(parseFloat(p.total_revenue), currency)}
                  </td>
                </tr>
              ))}
              {topProducts.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center" style={{ color: 'var(--text-muted)' }}>
                    No sales data for this period
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
