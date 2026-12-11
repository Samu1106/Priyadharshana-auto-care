import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../lib/api'
import { performLogout } from '../lib/logout'
import useAuthStore from '../store/authStore'

// ─── Auth Hooks ──────────────────────────────────────────────────────────
export const useGetMe = () =>
  useQuery({ queryKey: ['me'], queryFn: () => api.get('/auth/me').then(r => r.data.user), retry: false })

export const useLogin = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.post('/auth/login', data),
    onSuccess: () => qc.invalidateQueries(['me']),
  })
}

export const useLogout = () => {
  const qc = useQueryClient()
  const { clearUser } = useAuthStore()
  return { mutate: () => performLogout({ clearUser, queryClient: qc }) }
}

export const useUpdateProfilePhoto = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.patch('/auth/profile/photo', data),
    onSuccess: (res) => {
      qc.invalidateQueries(['me'])
      const authState = useAuthStore.getState();
      if (authState.user && res.data?.profilePhoto) {
        authState.setUser({ ...authState.user, profilePhoto: res.data.profilePhoto });
      }
      toast.success('Profile photo updated')
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to update photo')
  })
}

export const useUpdatePassword = () => {
  return useMutation({
    mutationFn: (data) => api.patch('/auth/profile/password', data),
    onSuccess: () => toast.success('Password updated successfully'),
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to update password')
  })
}

export const useUpdateProfile = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (data) => api.patch('/auth/profile', data),
    onSuccess: (res) => {
      qc.invalidateQueries(['me'])
      const authState = useAuthStore.getState();
      if (authState.user && res.data?.data) {
        authState.setUser({ ...authState.user, ...res.data.data });
      }
      toast.success('Profile updated successfully')
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to update profile')
  })
}
