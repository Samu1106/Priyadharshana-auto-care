import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export const useGetInvoices = (params = {}) =>
  useQuery({ queryKey: ['invoices', params], queryFn: () => api.get('/invoices', { params }).then(r => r.data) })

export const useGetInvoiceById = (id) =>
  useQuery({ queryKey: ['invoice', id], queryFn: () => api.get(`/invoices/${id}`).then(r => r.data.data), enabled: !!id })

export const useGenerateInvoice = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.post('/invoices', data),
    onSuccess: () => { toast.success('Invoice generated'); qc.invalidateQueries(['invoices']); qc.invalidateQueries(['jobcards']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to generate invoice'),
  })
}

export const useRecordPayment = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }) => api.patch(`/invoices/${id}/payment`, data),
    onSuccess: () => { toast.success('Payment recorded'); qc.invalidateQueries(['invoices']); qc.invalidateQueries(['invoice']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to record payment'),
  })
}

export const useMarkAsPaid = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }) => api.post(`/payments/${id}/cash`, data),
    onSuccess: () => {
      toast.success('Invoice marked as paid! 🎉')
      qc.invalidateQueries(['invoices'])
      qc.invalidateQueries(['invoice'])
      qc.invalidateQueries(['jobcards'])
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to mark invoice as paid'),
  })
}
