import { Routes, Route, Navigate } from 'react-router-dom'
import ProtectedRoute from './ProtectedRoute'
import useAuthStore from '../store/authStore'

// ── Layouts ──
import StaffLayout from '../components/common/StaffLayout'
import CustomerLayout from '../components/common/CustomerLayout'

// ── Auth Pages ──
import LoginPage from '../pages/auth/LoginPage'
import RegisterPage from '../pages/auth/RegisterPage'

// ── Customer Pages ──
import CustomerDashboard from '../pages/customer/CustomerDashboard'
import BookPage from '../pages/customer/BookPage'
import TrackJobPage from '../pages/customer/TrackJobPage'
import ServiceHistoryPage from '../pages/customer/ServiceHistoryPage'
import CustomerInvoicesPage from '../pages/customer/CustomerInvoicesPage'

// ── Staff / Owner Pages ──
import OwnerDashboard from '../pages/owner/OwnerDashboard'
import AppointmentsPage from '../pages/owner/AppointmentsPage'
import CustomersPage from '../pages/owner/CustomersPage'
import StaffPage from '../pages/owner/StaffPage'
import JobCardsPage from '../pages/owner/JobCardsPage'
import JobCardDetailPage from '../pages/owner/JobCardDetailPage'
import InvoicesPage from '../pages/owner/InvoicesPage'
import ReportsPage from '../pages/owner/ReportsPage'

// ── Mechanic Pages ──
import MechanicDashboard from '../pages/mechanic/MechanicDashboard'
import MechanicJobCardDetail from '../pages/mechanic/JobCardDetailPage'

// ── Shared Pages ──
import InventoryPage from '../pages/shared/InventoryPage'
import PartsApprovalPage from '../pages/shared/PartsApprovalPage'
import SettingsPage from '../pages/shared/SettingsPage'

// ── Placeholder for not-yet-built pages ──
const PlaceholderPage = ({ title }) => (
  <div style={{ padding: '2rem' }}>
    <div style={{ background:'#fff', borderRadius:'12px', padding:'3rem', textAlign:'center', border:'1px solid var(--color-border)' }}>
      <p style={{ fontSize:'2rem', marginBottom:'0.5rem' }}>🚧</p>
      <h2 style={{ color:'var(--color-text-primary)', marginBottom:'0.5rem' }}>{title}</h2>
      <p style={{ color:'var(--color-text-secondary)', fontSize:'0.9rem' }}>This page is currently under development.</p>
    </div>
  </div>
)

// ── Role-based Home Redirect ──
const HomeRedirect = () => {
  const { user, isAuthenticated } = useAuthStore()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  const redirects = { customer: '/customer/dashboard', owner: '/owner/dashboard', employee: '/mechanic/dashboard' }
  return <Navigate to={redirects[user?.role] || '/login'} replace />
}

const AppRouter = () => (
  <Routes>
    {/* ── Public ── */}
    <Route path="/" element={<HomeRedirect />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/approve-parts/:token" element={<PartsApprovalPage />} />
    <Route path="/unauthorized" element={<PlaceholderPage title="403 — Access Denied" />} />

    {/* ── Customer Portal ── */}
    <Route path="/customer" element={
      <ProtectedRoute allowedRoles={['customer']}>
        <CustomerLayout />
      </ProtectedRoute>
    }>
      <Route path="dashboard" element={<CustomerDashboard />} />
      <Route path="book" element={<BookPage />} />
      <Route path="track/:jobId" element={<TrackJobPage />} />
      <Route path="history" element={<ServiceHistoryPage />} />
      <Route path="invoices" element={<CustomerInvoicesPage />} />
      <Route path="settings" element={<SettingsPage />} />
      <Route index element={<Navigate to="dashboard" replace />} />
    </Route>

    {/* ── Owner Dashboard ── */}
    <Route path="/owner" element={
      <ProtectedRoute allowedRoles={['owner']}>
        <StaffLayout />
      </ProtectedRoute>
    }>
      <Route path="dashboard" element={<OwnerDashboard />} />
      <Route path="appointments" element={<AppointmentsPage />} />
      <Route path="jobcards" element={<JobCardsPage />} />
      <Route path="jobcards/:id" element={<JobCardDetailPage />} />
      <Route path="inventory" element={<InventoryPage />} />
      <Route path="invoices" element={<InvoicesPage />} />
      <Route path="customers" element={<CustomersPage />} />
      <Route path="staff" element={<StaffPage />} />
      <Route path="reports" element={<ReportsPage />} />
      <Route path="settings" element={<SettingsPage />} />
      <Route index element={<Navigate to="dashboard" replace />} />
    </Route>

    {/* ── Mechanic View ── */}
    <Route path="/mechanic" element={
      <ProtectedRoute allowedRoles={['employee']}>
        <StaffLayout />
      </ProtectedRoute>
    }>
      <Route path="dashboard" element={<MechanicDashboard />} />
      <Route path="jobcards/:id" element={<MechanicJobCardDetail />} />
      <Route path="settings" element={<SettingsPage />} />
      <Route index element={<Navigate to="dashboard" replace />} />
    </Route>

    {/* ── 404 ── */}
    <Route path="*" element={<PlaceholderPage title="404 — Page Not Found" />} />
  </Routes>
)

export default AppRouter
