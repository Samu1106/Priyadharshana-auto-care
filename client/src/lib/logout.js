/**
 * performLogout — Central logout utility.
 *
 * Calls the server logout endpoint (to clear the HttpOnly JWT cookie),
 * then unconditionally wipes ALL client-side storage and redirects to /login.
 *
 * Using window.location.href (hard redirect) instead of navigate() ensures
 * React Query, Zustand, and any in-memory state are fully reset by a page reload.
 */
import api from './api'

export async function performLogout({ clearUser, resetUI, disconnectSocket, queryClient } = {}) {
  // 1. Best-effort server call — clear the HttpOnly cookie on the server side.
  //    We do NOT await success; cleanup happens regardless.
  try {
    await api.post('/auth/logout')
  } catch {
    // Swallow errors — we always log out client-side even if server is unreachable.
  }

  // 2. Wipe Zustand persisted auth state from sessionStorage.
  sessionStorage.removeItem('auth-storage')

  // 3. Clear everything else in localStorage & sessionStorage (belt-and-suspenders).
  localStorage.clear()
  sessionStorage.clear()

  // 4. Expire all accessible (non-HttpOnly) cookies for this origin.
  document.cookie.split(';').forEach((cookie) => {
    const name = cookie.split('=')[0].trim()
    // Expire on root path and current path
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=${window.location.pathname};`
  })

  // 5. Reset in-memory stores (triggers soft redirect via ProtectedRoute)
  if (typeof disconnectSocket === 'function') disconnectSocket()
  if (typeof clearUser === 'function')       clearUser()
  if (typeof resetUI === 'function')         resetUI()
  if (queryClient)                           queryClient.clear()
}
