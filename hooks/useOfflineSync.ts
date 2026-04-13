'use client'
import { useEffect, useState } from 'react'
import { salesApi } from '@/lib/api'

const STORAGE_KEY = 'offline_sales'

export function useOfflineSync() {
  const [isOnline, setIsOnline] = useState(true)
  const [pendingCount, setPendingCount] = useState(0)

  useEffect(() => {
    setIsOnline(navigator.onLine)
    const handleOnline = () => {
      setIsOnline(true)
      syncPending()
    }
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    updatePendingCount()
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const updatePendingCount = () => {
    const data = getPendingSales()
    setPendingCount(data.length)
  }

  const getPendingSales = (): any[] => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  }

  const saveOfflineSale = (saleData: any) => {
    const existing = getPendingSales()
    const newSale = {
      ...saleData,
      offline_id: `offline_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      saved_at: new Date().toISOString(),
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...existing, newSale]))
    updatePendingCount()
    return newSale
  }

  const syncPending = async () => {
    const pending = getPendingSales()
    if (pending.length === 0) return
    try {
      const { data } = await salesApi.sync(pending)
      const failedIds = new Set(data.errors.map((e: any) => e.offline_id))
      const remaining = pending.filter((s) => failedIds.has(s.offline_id))
      localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining))
      updatePendingCount()
      return data
    } catch {
      // still offline, keep pending
    }
  }

  return { isOnline, pendingCount, saveOfflineSale, syncPending }
}
