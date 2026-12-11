import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export const useGetVehicles = (params = {}) =>
  useQuery({ queryKey: ['vehicles', params], queryFn: () => api.get('/vehicles', { params }).then(r => r.data) })

export const useGetMyVehicles = () =>
  useQuery({ queryKey: ['my-vehicles'], queryFn: () => api.get('/vehicles').then(r => r.data) })

export const useGetVehicle = (id) =>
  useQuery({ queryKey: ['vehicle', id], queryFn: () => api.get(`/vehicles/${id}`).then(r => r.data.data), enabled: !!id })

export const useAddVehicle = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.post('/vehicles', data),
    onSuccess: () => { toast.success('Vehicle added'); qc.invalidateQueries(['vehicles']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to add vehicle'),
  })
}

export const useUpdateVehicle = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/vehicles/${id}`, data),
    onSuccess: (_, vars) => { toast.success('Vehicle updated'); qc.invalidateQueries(['vehicle', vars.id]); qc.invalidateQueries(['vehicles']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Update failed'),
  })
}

export const useDeleteVehicle = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.delete(`/vehicles/${id}`),
    onSuccess: () => { toast.success('Vehicle removed'); qc.invalidateQueries(['vehicles']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed'),
  })
}
