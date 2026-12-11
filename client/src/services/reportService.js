import { useQuery } from '@tanstack/react-query'
import api from '../lib/api'

export const useGetDashboardMetrics = () =>
  useQuery({
    queryKey: ['report-metrics'],
    queryFn: () => api.get('/reports/dashboard').then(r => r.data),
    staleTime: 1000 * 60 * 5 // Cache for 5 mins
  })
