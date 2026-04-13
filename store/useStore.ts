import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface Store {
  id: number
  name: string
  industry: string
  currency: string
  features: string[]
}

interface StoreState {
  activeStore: Store | null
  stores: Store[]
  setActiveStore: (store: Store) => void
  setStores: (stores: Store[]) => void
  clearStore: () => void
}

export const useStoreState = create<StoreState>()(
  persist(
    (set) => ({
      activeStore: null,
      stores: [],
      setActiveStore: (store) => {
        localStorage.setItem('active_store_id', store.id.toString())
        set({ activeStore: store })
      },
      setStores: (stores) => set({ stores }),
      clearStore: () => {
        localStorage.removeItem('active_store_id')
        set({ activeStore: null, stores: [] })
      },
    }),
    {
      name: 'store-storage',
    }
  )
)
