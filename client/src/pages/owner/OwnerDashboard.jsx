import { useGetSettings } from '../../services/settingsService'
import { useGetDashboardMetrics } from '../../services/reportService'
import { useGetAppointments } from '../../services/appointmentService'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

// Stat card widget
const StatCard = ({ label, value, icon, color, sub, loading }) => (
  <div className="stat-card">
    <div className="stat-icon" style={{ background: `${color}18`, color }}>{icon}</div>
    <div className="stat-body">
      <p className="stat-label">{label}</p>
      <p className={`stat-value ${loading ? 'stat-loading' : ''}`}>
        {loading ? <span className="stat-skeleton" /> : (value ?? '0')}
      </p>
      {sub && <p className="stat-sub">{sub}</p>}
    </div>
  </div>
)

const OwnerDashboard = () => {
  const { data: settings } = useGetSettings()
  const { data: metrics, isLoading, isError } = useGetDashboardMetrics()
  const { data: appointmentsData, isLoading: apptsLoading } = useGetAppointments({ limit: 50 })
  const navigate = useNavigate()

  const allAppts = appointmentsData?.data || []
  
  const pendingAppts = allAppts.filter(a => a.status === 'pending').sort((a, b) => new Date(b.createdAt || b.date) - new Date(a.createdAt || a.date))
  const approvedAppts = allAppts.filter(a => a.status === 'confirmed').sort((a, b) => new Date(a.date) - new Date(b.date))
  
  const [activeApptTab, setActiveApptTab] = useState('pending')
  const displayedAppts = activeApptTab === 'pending' ? pendingAppts.slice(0, 5) : approvedAppts.slice(0, 5)

  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const { revenue, jobs, appointments, customers, inventory } = metrics?.data || {}
  const currency = settings?.data?.currency || 'LKR'

  return (
    <div className="page">
      {/* ── Header ── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-sub">Welcome back — here's what's happening today.</p>
        </div>
      </div>

      {/* ── Stat Cards ── */}
      <div className="stats-grid">
        <StatCard
          label="Upcoming Appointments"
          value={appointments?.upcoming}
          icon="📅"
          color="#2563EB"
          sub="Total pending"
          loading={isLoading}
        />
        <StatCard
          label="Active Job Cards"
          value={jobs?.active}
          icon="🔧"
          color="#7C3AED"
          sub="In progress"
          loading={isLoading}
        />
        <StatCard
          label="Low Stock Items"
          value={inventory?.lowStock?.length}
          icon="📦"
          color="#DC2626"
          sub="Below minimum threshold"
          loading={isLoading}
        />
        <StatCard
          label="Revenue This Month"
          value={isLoading ? null : `${currency} ${(revenue?.currentMonth ?? 0).toLocaleString('en-LK', { minimumFractionDigits: 2 })}`}
          icon="💰"
          color="#16A34A"
          sub={revenue?.growth != null ? `${revenue.growth >= 0 ? '▲' : '▼'} ${Math.abs(revenue.growth).toFixed(1)}% vs last month` : 'All payments'}
          loading={isLoading}
        />
      </div>

      {/* ── Low Stock Alert (only if items exist) ── */}
      {!isLoading && inventory?.lowStock?.length > 0 && (
        <div className="alert-banner">
          <div className="alert-icon">⚠️</div>
          <div>
            <p className="alert-title">Low Stock Alert — {inventory.lowStock.length} item{inventory.lowStock.length > 1 ? 's' : ''} need restocking</p>
            <p className="alert-text">
              {inventory.lowStock.map(i => `${i.partName} (${i.currentStock} left)`).join(' · ')}
            </p>
          </div>
        </div>
      )}

      {/* ── Priority Appointments Table ── */}
      <div className="dashboard-table-container">
        <div className="dashboard-table-header">
          <div className="dashboard-tabs">
            <button 
              className={`dash-tab ${activeApptTab === 'pending' ? 'active' : ''}`}
              onClick={() => setActiveApptTab('pending')}
            >
              New / Pending {pendingAppts.length > 0 && <span className="tab-badge">{pendingAppts.length}</span>}
            </button>
            <button 
              className={`dash-tab ${activeApptTab === 'approved' ? 'active' : ''}`}
              onClick={() => setActiveApptTab('approved')}
            >
              Approved (Not Started) {approvedAppts.length > 0 && <span className="tab-badge" style={{ background: '#dcfce3', color: '#16a34a' }}>{approvedAppts.length}</span>}
            </button>
          </div>
          <button className="view-all-btn" onClick={() => navigate('/owner/appointments')}>View All <span>→</span></button>
        </div>
        <div className="dashboard-table-card">
          <table className="data-table">
            <thead>
              <tr>
                <th className="table-th">Customer</th>
                <th className="table-th">Vehicle</th>
                <th className="table-th">Date & Time</th>
                <th className="table-th">Status</th>
              </tr>
            </thead>
            <tbody>
              {apptsLoading ? (
                 <tr><td colSpan={4} className="table-empty">Loading...</td></tr>
              ) : displayedAppts.length > 0 ? (
                displayedAppts.map(a => {
                  const badgeClass = `badge-${a.status}`
                  return (
                    <tr key={a._id} className="table-row pointer" onClick={() => navigate('/owner/appointments')}>
                      <td className="table-cell">
                        <p className="font-semibold">{a.customerId?.name || '—'}</p>
                      </td>
                      <td className="table-cell">
                        <p className="font-medium">{a.vehicleId ? `${a.vehicleId.make} ${a.vehicleId.model}` : '—'}</p>
                      </td>
                      <td className="table-cell text-sm">
                        {new Date(a.date).toLocaleDateString('en-LK', { day: '2-digit', month: 'short' })} • {a.timeSlot}
                      </td>
                      <td className="table-cell">
                        <span className={`badge ${badgeClass}`}>{a.status}</span>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr><td colSpan={4} className="table-empty">
                  {activeApptTab === 'pending' ? 'No pending appointments' : 'No approved appointments awaiting start'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>



      <style>{`
        .page { padding: 2rem; }

        .stats-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:1.5rem; margin-bottom:2rem; }
        .stat-card {
          background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-xl);
          padding:1.75rem 1.5rem; display:flex; align-items:center; gap:1.25rem;
          box-shadow:var(--shadow-sm); transition:box-shadow var(--transition-base), transform var(--transition-base);
        }
        .stat-card:hover { box-shadow:var(--shadow-lg); transform:translateY(-4px); }
        .stat-icon { width:56px; height:56px; border-radius:var(--radius-lg); display:flex; align-items:center; justify-content:center; font-size:1.75rem; flex-shrink:0; }
        .stat-body { flex:1; display:flex; flex-direction:column; gap:0.25rem; }
        .stat-label { font-size:0.875rem; color:#111827; font-weight:800; text-transform:uppercase; letter-spacing:0.05em; min-height: 2.4rem; display: flex; align-items: flex-end; margin-bottom: 0.25rem; }
        .stat-value { font-size:1.4rem; font-weight:800; color:var(--color-text-primary); line-height:1.2; letter-spacing:-0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .stat-sub { font-size:0.8125rem; font-weight:500; color:var(--color-text-muted); margin-top:0.25rem; }
        .stat-skeleton { display:inline-block; width:100px; height:2.25rem; border-radius:8px; background:linear-gradient(90deg,#e2e8f0 0px,#f1f5f9 40px,#e2e8f0 80px); background-size:200px 100%; animation:shimmer 1.4s infinite linear; }
        @keyframes shimmer { to { background-position:200px 0; } }

        .alert-banner {
          background:linear-gradient(135deg,#fff7ed,#ffedd5);
          border:1px solid #fb923c;
          border-radius:var(--radius-lg);
          padding:1.125rem 1.5rem;
          display:flex; align-items:flex-start; gap:1rem;
          margin-bottom:1.5rem;
        }
        .alert-icon { font-size:1.25rem; flex-shrink:0; margin-top:0.1rem; }
        .alert-title { font-size:0.875rem; font-weight:600; color:#9a3412; margin-bottom:0.25rem; }
        .alert-text { font-size:0.8rem; color:#c2410c; line-height:1.6; }

        .dashboard-table-container { margin-top: 2rem; }
        .dashboard-table-header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 0.75rem; border-bottom: 1px solid var(--color-border); padding-bottom: 0; }
        
        .dashboard-tabs { display: flex; gap: 1.5rem; }
        .dash-tab { background: none; border: none; padding: 0.5rem 0.25rem 0.75rem; font-size: 0.9rem; font-weight: 600; color: var(--color-text-secondary); cursor: pointer; border-bottom: 2px solid transparent; transition: all var(--transition-fast); position: relative; top: 1px; }
        .dash-tab:hover { color: var(--color-primary-hover); }
        .dash-tab.active { color: var(--color-primary); border-bottom-color: var(--color-primary); }
        .tab-badge { background: var(--color-primary-light); color: var(--color-primary-dark); font-size: 0.65rem; padding: 0.1rem 0.4rem; border-radius: 12px; margin-left: 0.4rem; font-weight: 700; }

        .view-all-btn { background: none; border: none; color: var(--color-primary); font-size: 0.8125rem; font-weight: 600; cursor: pointer; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 0.25rem; }
        .view-all-btn:hover { text-decoration: underline; }
        .dashboard-table-card { background:#fff; border:1px solid var(--color-border); border-radius:var(--radius-lg); overflow:hidden; box-shadow:var(--shadow-sm); }
        .data-table { width:100%; border-collapse:collapse; }
        .table-th { padding:0.75rem 1rem; text-align:left; font-size:0.7rem; font-weight:600; color:var(--color-text-secondary); text-transform:uppercase; letter-spacing:0.05em; border-bottom:1px solid var(--color-border); background:var(--color-surface-2); white-space:nowrap; }
        .table-row { border-bottom:1px solid var(--color-border); transition:background var(--transition-fast); }
        .table-row.pointer { cursor: pointer; }
        .table-row:hover { background:var(--color-surface-2); }
        .table-row:last-child { border-bottom:none; }
        .table-cell { padding:0.75rem 1rem; font-size:0.8125rem; color:var(--color-text-primary); vertical-align:middle; }
        .table-empty { padding:3rem; text-align:center; color:var(--color-text-muted); font-size:0.9rem; }
        .font-semibold { font-weight:600; }
        .font-medium { font-weight:500; }
        .text-sm { font-size:0.8125rem; }

        .badge { display:inline-block; padding:0.2rem 0.6rem; border-radius:var(--radius-full); font-size:0.7rem; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; }
        .badge-pending { background:var(--color-warning-light); color:var(--color-warning); border:1px solid #fcd34d; }
        .badge-confirmed { background:var(--color-info-light); color:var(--color-info); border:1px solid #bfdbfe; }
        .badge-in-progress { background:#f3e8ff; color:#7e22ce; border:1px solid #d8b4fe; }
        .badge-completed { background:var(--color-success-light); color:var(--color-success); border:1px solid #86efac; }
        .badge-cancelled { background:var(--color-error-light); color:var(--color-error); border:1px solid #fca5a5; }
      `}</style>


    </div>
  )
}

export default OwnerDashboard
