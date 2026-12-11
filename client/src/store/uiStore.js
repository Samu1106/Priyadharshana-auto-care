import { create } from 'zustand'

const useUIStore = create((set) => ({
  // Sidebar state
  sidebarCollapsed: false,
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

  // Real-time alert counters (updated by Socket.io events)
  lowStockCount: 0,
  pendingAppointmentsCount: 0,

  setLowStockCount: (count) => set({ lowStockCount: count }),
  incrementLowStockCount: () => set((s) => ({ lowStockCount: s.lowStockCount + 1 })),
  setPendingAppointmentsCount: (count) => set({ pendingAppointmentsCount: count }),
  incrementPendingAppointments: () =>
    set((s) => ({ pendingAppointmentsCount: s.pendingAppointmentsCount + 1 })),

  // Socket connection status
  socketConnected: false,
  setSocketConnected: (connected) => set({ socketConnected: connected }),

  // Reset all counters (on logout)
  resetUI: () => set({
    lowStockCount: 0,
    pendingAppointmentsCount: 0,
    sidebarCollapsed: false,
    socketConnected: false,
  }),
}))

export default useUIStore
