import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export const useGetCustomers = (params = {}) =>
  useQuery({ queryKey: ['customers', params], queryFn: () => api.get('/customers', { params }).then(r => r.data) })

export const useGetCustomer = (id) =>
  useQuery({ queryKey: ['customer', id], queryFn: () => api.get(`/customers/${id}`).then(r => r.data.data), enabled: !!id })

export const useCreateCustomer = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.post('/customers', data),
    onSuccess: () => { toast.success('Customer account created'); qc.invalidateQueries(['customers']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to create customer'),
  })
}

export const useUpdateCustomer = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/customers/${id}`, data),
    onSuccess: (_, vars) => { toast.success('Profile updated'); qc.invalidateQueries(['customer', vars.id]) },
    onError: (e) => toast.error(e.response?.data?.message || 'Update failed'),
  })
}

export const useGetCustomerVehicles = (id) =>
  useQuery({ queryKey: ['vehicles', 'customer', id], queryFn: () => api.get(`/customers/${id}/vehicles`).then(r => r.data.data), enabled: !!id })

export const useDeleteCustomer = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.delete(`/customers/${id}`),
    onSuccess: () => { toast.success('Customer removed successfully'); qc.invalidateQueries(['customers']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to remove customer'),
  })
}
