import { useEffect, useRef, useCallback } from 'react'
import { io } from 'socket.io-client'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import useUIStore from '../store/uiStore'
import useAuthStore from '../store/authStore'

// Singleton socket reference — one connection shared across the app
let socketInstance = null

/**
 * useSocket
 * Manages the singleton Socket.io connection.
 * Call once at the app level (in a layout component or App.jsx).
 * Returns helpers to join/leave job card rooms.
 */
const useSocket = () => {
  const { user } = useAuthStore()
  const { setSocketConnected, incrementLowStockCount, incrementPendingAppointments } = useUIStore()
  const isConnected = useRef(false)
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!user || socketInstance) return

    // Determine the socket URL. In production, this matches the origin if served together,
    // or falls back to standard VITE_SOCKET_URL if defined.
    const serverUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;

    socketInstance = io(serverUrl, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    })

    socketInstance.on('connect', () => {
      isConnected.current = true
      setSocketConnected(true)
      console.log('🔌 Socket connected:', socketInstance.id)

      // Auto-join appropriate dashboard room based on role
      if (user.role === 'owner' || user.role === 'admin' || user.role === 'employee') {
        socketInstance.emit('join:dashboard', { role: user.role })
      }
    })

    socketInstance.on('disconnect', () => {
      isConnected.current = false
      setSocketConnected(false)
      console.log('🔌 Socket disconnected')
    })

    socketInstance.on('connect_error', (err) => {
      console.warn('Socket connection error:', err.message)
      setSocketConnected(false)
    })

    // ── Owner/Staff Dashboard Events ──
    socketInstance.on('appointment:new', (data) => {
      incrementPendingAppointments()
      queryClient.invalidateQueries({ queryKey: ['report-metrics'] })
      queryClient.invalidateQueries({ queryKey: ['appointments'] })
      toast.info(`📅 New booking from ${data.customer || 'a customer'} on ${data.date}`, {
        duration: 6000,
      })
    })

    socketInstance.on('inventory:low-stock', (data) => {
      incrementLowStockCount()
      queryClient.invalidateQueries({ queryKey: ['report-metrics'] })
      queryClient.invalidateQueries({ queryKey: ['inventory'] })
      toast.warning(`⚠️ Low stock: ${data.partName} (${data.currentStock} remaining)`, {
        duration: 8000,
      })
    })

    socketInstance.on('payment:received', (data) => {
      queryClient.invalidateQueries({ queryKey: ['report-metrics'] })
      toast.success(`💳 Payment of ${data.amount} received`, {
        duration: 5000,
      })
    })

    socketInstance.on('parts:approval-requested', (data) => {
      toast.info(`⚙️ Parts approval requested for ${data.customerName || 'a customer'} (Total: LKR ${data.totalCost.toLocaleString()})`)
    })

    socketInstance.on('parts:approval-responded', (data) => {
      if (data.status === 'approved') {
        toast.success(`✅ ${data.customerName || 'A customer'} approved the parts!`)
      } else {
        toast.error(`❌ ${data.customerName || 'A customer'} rejected the parts.`)
      }
    })

    return () => {
      // Don't disconnect on component unmount — keep the singleton alive
      // Only disconnect when user logs out (handled in authStore clearUser)
    }
  }, [user])

  // Call this when logging out to cleanly close the socket
  const disconnectSocket = useCallback(() => {
    if (socketInstance) {
      socketInstance.disconnect()
      socketInstance = null
      setSocketConnected(false)
    }
  }, [setSocketConnected])

  /**
   * joinJobCardRoom — called by Customer TrackJobPage to receive live milestone updates
   * @param {string} jobCardId
   * @param {function} onMilestoneUpdate — callback({ stage, percentage, notes, updatedBy, timestamp })
   */
  const joinJobCardRoom = useCallback((jobCardId, onMilestoneUpdate) => {
    if (!socketInstance) return

    socketInstance.emit('join:jobcard', { jobCardId })
    socketInstance.on('milestone:updated', (data) => {
      if (data.jobCardId === jobCardId || data.jobCardId?.toString() === jobCardId?.toString()) {
        onMilestoneUpdate(data)
      }
    })

    return () => {
      socketInstance.emit('leave:jobcard', { jobCardId })
      socketInstance.off('milestone:updated')
    }
  }, [])

  const leaveJobCardRoom = useCallback((jobCardId) => {
    if (!socketInstance) return
    socketInstance.emit('leave:jobcard', { jobCardId })
    socketInstance.off('milestone:updated')
  }, [])

  return { joinJobCardRoom, leaveJobCardRoom, disconnectSocket, socket: socketInstance }
}

// Expose socket instance so it can be accessed outside React
export const getSocket = () => socketInstance

export default useSocket
