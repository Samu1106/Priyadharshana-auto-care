import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export const useGetSlots = (date) =>
  useQuery({
    queryKey: ['slots', date],
    queryFn: () => api.get('/appointments/slots', { params: { date } }).then(r => r.data),
    enabled: !!date,
    staleTime: 1000 * 60 * 2, // 2-min cache — slots change often
  })

export const useGetAppointments = (params = {}) =>
  useQuery({
    queryKey: ['appointments', params],
    queryFn: () => api.get('/appointments', { params }).then(r => r.data),
  })

export const useGetAppointment = (id) =>
  useQuery({
    queryKey: ['appointment', id],
    queryFn: () => api.get(`/appointments/${id}`).then(r => r.data.data),
    enabled: !!id,
  })

export const useCreateAppointment = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.post('/appointments', data),
    onSuccess: () => {
      toast.success('Appointment booked! Awaiting owner confirmation.')
      qc.invalidateQueries(['appointments'])
      qc.invalidateQueries(['slots'])
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Booking failed'),
  })
}

export const useUpdateAppointment = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...data }) => api.patch(`/appointments/${id}`, data),
    onSuccess: (_, vars) => {
      qc.invalidateQueries(['appointments'])
      qc.invalidateQueries(['appointment', vars.id])
      qc.invalidateQueries(['slots'])
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Update failed'),
  })
}

export const useCancelAppointment = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => api.delete(`/appointments/${id}`),
    onSuccess: () => { toast.success('Appointment cancelled'); qc.invalidateQueries(['appointments']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to cancel'),
  })
}
