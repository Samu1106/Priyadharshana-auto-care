import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'

export const useGetSettings = () =>
  useQuery({ queryKey: ['settings'], queryFn: () => api.get('/settings').then(r => r.data), staleTime: 1000 * 60 * 10 })

export const useUpdateSetting = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ key, value }) => api.patch(`/settings/${key}`, { value }),
    onSuccess: () => { toast.success('Setting updated'); qc.invalidateQueries(['settings']) },
    onError: (e) => toast.error(e.response?.data?.message || 'Update failed'),
  })
}
