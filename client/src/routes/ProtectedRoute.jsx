import { Navigate, useLocation } from 'react-router-dom'
import useAuthStore from '../store/authStore'

/**
 * ProtectedRoute — wraps routes that require authentication.
 * @param {string[]} allowedRoles  — array of roles allowed to access this route
 * @param {ReactNode} children     — the protected component(s)
 */
const ProtectedRoute = ({ allowedRoles = [], children }) => {
  const { user, isAuthenticated } = useAuthStore()
  const location = useLocation()

  // Not logged in → redirect to login, preserving intended URL
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Wrong role → redirect to unauthorized page
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />
  }

  return children
}

export default ProtectedRoute
