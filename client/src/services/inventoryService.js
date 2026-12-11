import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export const useGetInventory = (params = {}) =>
  useQuery({ queryKey: ['inventory', params], queryFn: () => api.get('/inventory', { params }).then(r => r.data) })

export const useGetInventoryItem = (id) =>
  useQuery({ queryKey: ['inventory-item', id], queryFn: () => api.get(`/inventory/${id}`).then(r => r.data.data), enabled: !!id })

export const useGetInventoryLogs = (params = {}) =>
  useQuery({ queryKey: ['inventory-logs', params], queryFn: () => api.get('/inventory/logs', { params }).then(r => r.data) })

export const useCreateInventoryItem = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.post('/inventory', data),
    onSuccess: () => { toast.success('Item added to inventory'); qc.invalidateQueries(['inventory']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to add item'),
  })
}

export const useUpdateInventoryItem = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/inventory/${id}`, data),
    onSuccess: () => { toast.success('Item updated'); qc.invalidateQueries(['inventory']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Update failed'),
  })
}

export const useRecordStockAdjustment = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.post('/inventory/logs', data),
    onSuccess: () => { toast.success('Stock adjusted'); qc.invalidateQueries(['inventory']); qc.invalidateQueries(['inventory-logs']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Adjustment failed'),
  })
}
