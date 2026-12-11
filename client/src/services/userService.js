import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export const useGetStaff = (params = {}) =>
  useQuery({ queryKey: ['staff', params], queryFn: () => api.get('/users', { params }).then(r => r.data) })

export const useGetStaffById = (id) =>
  useQuery({ queryKey: ['staff', id], queryFn: () => api.get(`/users/${id}`).then(r => r.data.data), enabled: !!id })

export const useCreateStaff = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.post('/users', data),
    onSuccess: () => { toast.success('Staff account created'); qc.invalidateQueries(['staff']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to create staff'),
  })
}

export const useUpdateStaff = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/users/${id}`, data),
    onSuccess: () => { toast.success('Staff updated'); qc.invalidateQueries(['staff']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Update failed'),
  })
}

export const useDeactivateStaff = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.delete(`/users/${id}`),
    onSuccess: () => { toast.success('Staff account deactivated'); qc.invalidateQueries(['staff']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed'),
  })
}

export const useResetStaffPassword = () =>
  useMutation({
    mutationFn: (id) => api.patch(`/users/${id}/reset-password`),
    onSuccess: (res) => toast.success(res.data?.message || 'Password reset email sent successfully'),
    onError: (e) => toast.error(e.response?.data?.message || 'Reset failed'),
  })
