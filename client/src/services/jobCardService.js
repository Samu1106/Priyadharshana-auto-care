import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../lib/api'
import { toast } from 'sonner'

// ─── Fetch all job cards (role-filtered on server) ──────────────────────────
export const useGetJobCards = (params = {}) => {
  const query = new URLSearchParams(params).toString()
  return useQuery({
    queryKey: ['jobcards', params],
    queryFn: () => api.get(`/jobcards?${query}`).then((r) => r.data),
    staleTime: 30_000,
  })
}

// ─── Fetch a single job card ────────────────────────────────────────────────
export const useGetJobCardById = (id) => {
  return useQuery({
    queryKey: ['jobcard', id],
    queryFn: () => api.get(`/jobcards/${id}`).then((r) => r.data.data),
    enabled: !!id,
    staleTime: 10_000,
  })
}

// ─── Fetch customer's own job cards ─────────────────────────────────────────
export const useGetMyJobCards = () => {
  return useQuery({
    queryKey: ['my-jobcards'],
    queryFn: () => api.get('/jobcards/my').then((r) => r.data),
    staleTime: 0,          // Always re-fetch — parts approval status must be live
    refetchOnWindowFocus: true,
  })
}


// ─── Update milestone ────────────────────────────────────────────────────────
export const useUpdateMilestone = (jobCardId) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ stage, notes }) =>
      api.patch(`/jobcards/${jobCardId}/milestone`, { stage, notes }).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobcard', jobCardId] })
      queryClient.invalidateQueries({ queryKey: ['jobcards'] })
    },
  })
}

export const usePreviewPartsApproval = (token) =>
  useQuery({ 
    queryKey: ['parts-approval-preview', token], 
    queryFn: () => api.get(`/jobcards/approve-parts/${token}/preview`).then(r => r.data.data),
    enabled: !!token,
    retry: false
  })

export const useApproveParts = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ token, decision }) => api.get(`/jobcards/approve-parts/${token}?decision=${decision}`),
    onSuccess: (data) => { 
      toast.success(data.data.message || 'Decision submitted'); 
      qc.invalidateQueries(['parts-approval-preview']);
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to submit decision'),
  })
}

// ─── Customer: Approve/Reject parts (In-App) ──────────────────────────────────
export const useApprovePartsInApp = (jobCardId) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ decision }) => api.patch(`/jobcards/${jobCardId}/approve-parts`, { decision }),
    onSuccess: (data) => {
      toast.success(data.data?.message || 'Decision submitted successfully')
      qc.invalidateQueries({ queryKey: ['jobcard', jobCardId] })
      qc.invalidateQueries({ queryKey: ['jobcards'] })
      qc.invalidateQueries({ queryKey: ['my-jobcards'] })
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to submit decision'),
  })
}

// ─── Assign mechanic ─────────────────────────────────────────────────────────
export const useAssignMechanic = (jobCardId) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ mechanicId }) =>
      api.patch(`/jobcards/${jobCardId}/assign`, { mechanicId }).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobcard', jobCardId] })
      queryClient.invalidateQueries({ queryKey: ['jobcards'] })
    },
  })
}

// ─── ALGORITHMIC FEATURE: Task Management ────────────────────────────────────
export const useAddTasks = (jobCardId) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (tasks) =>
      api.post(`/jobcards/${jobCardId}/tasks`, { tasks }).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobcard', jobCardId] })
      queryClient.invalidateQueries({ queryKey: ['jobcards'] })
      queryClient.invalidateQueries({ queryKey: ['my-jobcards'] })
      toast.success('Tasks added successfully')
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to add tasks'),
  })
}

export const useUpdateTaskStatus = (jobCardId) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ taskId, status, holdReason }) =>
      api.patch(`/jobcards/${jobCardId}/tasks/${taskId}`, { status, holdReason }).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobcard', jobCardId] })
      queryClient.invalidateQueries({ queryKey: ['jobcards'] })
      queryClient.invalidateQueries({ queryKey: ['my-jobcards'] })
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Failed to update task'),
  })
}
