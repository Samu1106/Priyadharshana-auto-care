import { useState } from 'react'
import { useGetAppointments, useUpdateAppointment, useCancelAppointment } from '../../services/appointmentService'
import { useGetStaff } from '../../services/userService'
import { toast } from 'sonner'

const STATUS_BADGES = {
  pending:      { cls: 'badge-pending',   label: 'Pending' },
  confirmed:    { cls: 'badge-confirmed', label: 'Confirmed' },
  'in-progress':{ cls: 'badge-active',    label: 'In Progress' },
  completed:    { cls: 'badge-completed', label: 'Completed' },
  cancelled:    { cls: 'badge-cancelled', label: 'Cancelled' },
}

const STATUS_FLOW = {
  pending:      ['confirmed', 'cancelled'],
  confirmed:    ['in-progress', 'cancelled'],
  'in-progress':['completed'],
}

const Modal = ({ title, onClose, children }) => (
  <div className="modal-overlay" onClick={onClose}>
    <div className="modal-card" onClick={e => e.stopPropagation()}>
      <div className="modal-header">
        <h3 className="modal-title">{title}</h3>
        <button className="modal-close" onClick={onClose}>✕</button>
      </div>
      {children}
    </div>
  </div>
)

const AppointmentRow = ({ appt, onStatusChange, onAssign, staff }) => {
  const cust = appt.customerId
  const veh  = appt.vehicleId
  const badge = STATUS_BADGES[appt.status] || STATUS_BADGES.pending
  const nextStatuses = STATUS_FLOW[appt.status] || []
  const date = new Date(appt.date).toLocaleDateString('en-LK', { day: '2-digit', month: 'short', year: 'numeric' })

  return (
    <tr className="table-row">
      <td className="table-cell">
        <p className="font-semibold">{cust?.name || '—'}</p>
        <p className="text-xs text-muted">{cust?.phone || cust?.email}</p>
      </td>
      <td className="table-cell">
        <p className="font-medium">{veh ? `${veh.make} ${veh.model}` : '—'}</p>
        <p className="text-xs text-muted">{veh?.registrationNumber}</p>
      </td>
      <td className="table-cell text-sm">{date}</td>
      <td className="table-cell font-mono text-sm">{appt.timeSlot}</td>
      <td className="table-cell">
        <div className="services-list">
          {appt.services?.slice(0, 2).map(s => <span key={s} className="svc-tag">{s}</span>)}
          {appt.services?.length > 2 && <span className="svc-tag">+{appt.services.length - 2}</span>}
        </div>
      </td>
      <td className="table-cell">
        <span className={`badge ${badge.cls}`}>{badge.label}</span>
      </td>
      <td className="table-cell">
        <p className="text-sm">{appt.assignedTo?.name || <span className="text-muted">Unassigned</span>}</p>
      </td>
      <td className="table-cell">
        <div className="row-actions">
          {nextStatuses.map(ns => (
            <button key={ns} className={`action-btn ${ns === 'cancelled' ? 'action-danger' : ''}`}
              onClick={() => onStatusChange(appt._id, ns)}>
              {ns === 'confirmed' ? '✓ Confirm' : ns === 'in-progress' ? '▶ Start' : ns === 'completed' ? '✅ Complete' : '✕ Cancel'}
            </button>
          ))}
          {!appt.assignedTo && appt.status !== 'cancelled' && appt.status !== 'completed' && (
            <button className="action-btn" onClick={() => onAssign(appt)}>👤 Assign</button>
          )}
        </div>
      </td>
    </tr>
  )
}

const AppointmentsPage = () => {
  const [statusFilter, setStatusFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [assignModal, setAssignModal] = useState(null) // appointment object
  const [selectedMechanic, setSelectedMechanic] = useState('')
  const [cancelModal, setCancelModal] = useState(null) // holds appointment ID

  const params = { page, limit: 15 }
  if (statusFilter) params.status = statusFilter
  if (dateFilter) params.date = dateFilter
  if (search) params.search = search

  const { data, isLoading } = useGetAppointments(params)
  const { data: staffData } = useGetStaff({ role: 'employee' })
  const { mutate: updateAppt, isPending: updating } = useUpdateAppointment()
  const { mutate: cancelAppt } = useCancelAppointment()

  const appointments = data?.data || []
  const pagination = data?.pagination || {}
  const mechanics = staffData?.data || []

  const handleStatusChange = (id, status) => {
    if (status === 'cancelled') {
      setCancelModal(id)
    } else {
      updateAppt({ id, status }, {
        onSuccess: () => {
          toast.success(status === 'in-progress' ? 'Job Card auto-created! 🔧' : `Appointment ${status}`)
        },
      })
    }
  }

  const confirmCancel = () => {
    if (cancelModal) {
      cancelAppt(cancelModal)
      setCancelModal(null)
    }
  }

  const handleAssign = () => {
    if (!selectedMechanic) return toast.error('Select a mechanic')
    updateAppt(
      { id: assignModal._id, assignedTo: selectedMechanic },
      { onSuccess: () => { toast.success('Mechanic assigned'); setAssignModal(null); setSelectedMechanic('') } }
    )
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Appointments</h1>
          <p className="page-sub">View, confirm, and manage all appointment bookings</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <input 
            type="text" 
            className="filter-select" 
            placeholder="Search by customer/vehicle..." 
            value={search} 
            onChange={e => { setSearch(e.target.value); setPage(1) }} 
            style={{ minWidth: '240px', background: 'white' }}
          />
          <input 
            type="date" 
            className="filter-select" 
            value={dateFilter} 
            onChange={e => { setDateFilter(e.target.value); setPage(1) }} 
            style={{ background: 'white' }}
          />
        </div>
      </div>

      <div className="table-card">
        <div className="table-toolbar" style={{ borderBottom: '1px solid var(--color-border)', paddingBottom: '1rem', paddingTop: '1rem' }}>
          <div className="stage-tabs-container">
            <div className="stage-tabs">
              {[
                { value: '', label: 'All Appointments' },
                { value: 'pending', label: 'Pending' },
                { value: 'confirmed', label: 'Confirmed' },
                { value: 'in-progress', label: 'In Progress' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' },
              ].map(tab => (
                <button 
                  key={tab.value}
                  className={`stage-tab ${statusFilter === tab.value ? 'tab-active' : ''}`}
                  onClick={() => { setStatusFilter(tab.value); setPage(1) }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          <div className="table-count-badge">
            <strong>{pagination.total ?? 0}</strong> Total Appointments
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="table-th">Customer</th>
                <th className="table-th">Vehicle</th>
                <th className="table-th">Date</th>
                <th className="table-th">Time</th>
                <th className="table-th">Services</th>
                <th className="table-th">Status</th>
                <th className="table-th">Assigned</th>
                <th className="table-th">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                [...Array(5)].map((_, i) => <tr key={i}><td colSpan={8}><div className="skeleton" style={{ height: 50, margin: '4px 0' }} /></td></tr>)
              ) : appointments.length > 0 ? (
                appointments.map(a => (
                  <AppointmentRow key={a._id} appt={a} staff={mechanics}
                    onStatusChange={handleStatusChange}
                    onAssign={(appt) => setAssignModal(appt)} />
                ))
              ) : (
                <tr><td colSpan={8} className="table-empty">No appointments found</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {pagination.pages > 1 && (
          <div className="pagination">
            <button className="page-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Prev</button>
            <span className="page-info">Page {page} of {pagination.pages}</span>
            <button className="page-btn" onClick={() => setPage(p => Math.min(pagination.pages, p + 1))} disabled={page === pagination.pages}>Next →</button>
          </div>
        )}
      </div>

      {/* Assign Mechanic Modal */}
      {assignModal && (
        <Modal title="Assign Mechanic" onClose={() => { setAssignModal(null); setSelectedMechanic('') }}>
          <div className="modal-form">
            <p className="text-sm" style={{ color: 'var(--color-text-secondary)', marginBottom: '1rem' }}>
              Assign a mechanic to this appointment for <strong>{assignModal.customerId?.name}</strong>
            </p>
            <div className="mechanic-list">
              {mechanics.length > 0 ? mechanics.filter(m => m.isActive).map(m => (
                <button key={m._id} type="button"
                  className={`mechanic-option ${selectedMechanic === m._id ? 'mechanic-selected' : ''}`}
                  onClick={() => setSelectedMechanic(m._id)}>
                  <div className="mech-avatar">{m.name?.[0]?.toUpperCase()}</div>
                  <div className="mech-info">
                    <p className="mech-name">{m.name}</p>
                    <div className="mech-specs">
                      {(m.specializations || []).slice(0, 3).map(s => <span key={s} className="spec-chip">{s}</span>)}
                    </div>
                  </div>
                  {selectedMechanic === m._id && <span className="mech-check">✓</span>}
                </button>
              )) : (
                <p className="text-sm text-muted" style={{ textAlign: 'center', padding: '1rem' }}>No active mechanics found</p>
              )}
            </div>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setAssignModal(null)}>Cancel</button>
              <button className="btn-red" onClick={handleAssign} disabled={updating || !selectedMechanic}>
                {updating ? 'Assigning…' : 'Assign Mechanic'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Cancel Confirmation Modal */}
      {cancelModal && (
        <Modal title="Cancel Appointment" onClose={() => setCancelModal(null)}>
          <div className="modal-form">
            <p className="text-sm" style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
              Are you sure you want to cancel this appointment? This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setCancelModal(null)}>No, Keep it</button>
              <button className="btn-red" onClick={confirmCancel}>Yes, Cancel</button>
            </div>
          </div>
        </Modal>
      )}

      <style>{`
        .page { padding:2rem; }


        .table-card { background:#fff; border:1px solid var(--color-border); border-radius:var(--radius-lg); overflow:hidden; box-shadow:var(--shadow-sm); }
        .table-toolbar { display:flex; align-items:center; justify-content:space-between; padding:1.25rem 1.5rem; border-bottom:1px solid var(--color-border); gap:1.5rem; flex-wrap:wrap; background: #fafafa; }
        
        .stage-tabs-container { flex: 1; display: flex; }
        .stage-tabs { display:inline-flex; background:var(--color-surface-2); padding:0.35rem; border-radius:var(--radius-full); gap:0.25rem; border:1px solid var(--color-border); flex-wrap: wrap; }
        .stage-tab { padding:0.45rem 1.25rem; background:transparent; border:none; border-radius:var(--radius-full); font-size:0.8125rem; font-weight:600; color:var(--color-text-secondary); cursor:pointer; transition:all 0.2s ease; }
        .stage-tab:hover:not(.tab-active) { color:var(--color-text-primary); }
        .tab-active { background:var(--color-primary) !important; color:white !important; box-shadow:0 2px 8px rgba(220,38,38,0.25); }
        
        .table-count-badge { display:flex; align-items:center; gap:0.5rem; padding:0.5rem 1.25rem; background:white; border:1px solid var(--color-border); border-radius:var(--radius-full); font-size:0.8125rem; color:var(--color-text-secondary); box-shadow:var(--shadow-sm); margin-left: auto; }
        .table-count-badge strong { color:var(--color-text-primary); font-weight:700; font-size:0.9rem; }
        
        .filter-select { padding:0.5rem 0.875rem; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; color:var(--color-text-primary); outline:none; transition:border-color 0.2s ease; }
        .filter-select:focus { border-color:var(--color-primary); box-shadow:0 0 0 3px rgba(220,38,38,0.1); }
        .table-scroll { overflow-x:auto; }
        .data-table { width:100%; border-collapse:collapse; }
        .table-th { padding:0.75rem 1rem; text-align:left; font-size:0.7rem; font-weight:600; color:var(--color-text-secondary); text-transform:uppercase; letter-spacing:0.05em; border-bottom:1px solid var(--color-border); background:var(--color-surface-2); white-space:nowrap; }
        .table-row { border-bottom:1px solid var(--color-border); transition:background var(--transition-fast); }
        .table-row:hover { background:var(--color-surface-2); }
        .table-row:last-child { border-bottom:none; }
        .table-cell { padding:0.75rem 1rem; font-size:0.8125rem; color:var(--color-text-primary); vertical-align:middle; }
        .table-empty { padding:3rem; text-align:center; color:var(--color-text-muted); font-size:0.9rem; }

        .font-semibold { font-weight:600; }
        .font-medium { font-weight:500; }
        .font-mono { font-family:monospace; }
        .text-xs { font-size:0.75rem; }
        .text-sm { font-size:0.8125rem; }
        .text-muted { color:var(--color-text-muted); }

        .services-list { display:flex; flex-wrap:wrap; gap:0.25rem; }
        .svc-tag { padding:0.1rem 0.45rem; background:var(--color-surface-3); border-radius:var(--radius-full); font-size:0.65rem; color:var(--color-text-secondary); white-space:nowrap; }

        .row-actions { display:flex; flex-wrap:wrap; gap:0.375rem; }
        .action-btn { padding:0.25rem 0.6rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:none; font-size:0.7rem; font-weight:500; cursor:pointer; color:var(--color-text-secondary); transition:all var(--transition-fast); white-space:nowrap; }
        .action-btn:hover { border-color:var(--color-primary); color:var(--color-primary); }
        .action-danger:hover { border-color:var(--color-error); color:var(--color-error); }

        .btn-red { padding:0.5rem 1.25rem; background:var(--color-primary); color:#fff; border:none; border-radius:var(--radius-md); font-size:0.875rem; font-weight:600; cursor:pointer; }
        .btn-red:hover { background:var(--color-primary-hover); }
        .btn-red:disabled { opacity:0.6; cursor:not-allowed; }
        .btn-outline { padding:0.5rem 1.25rem; background:none; color:var(--color-text-secondary); border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; cursor:pointer; }

        .pagination { display:flex; align-items:center; justify-content:center; gap:1rem; padding:1rem; border-top:1px solid var(--color-border); }
        .page-btn { padding:0.35rem 0.75rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:none; font-size:0.8rem; cursor:pointer; color:var(--color-text-secondary); }
        .page-btn:hover:not(:disabled) { border-color:var(--color-primary); color:var(--color-primary); }
        .page-btn:disabled { opacity:0.4; cursor:not-allowed; }
        .page-info { font-size:0.8rem; color:var(--color-text-muted); }

        /* Modal */
        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:100; padding:1rem; }
        .modal-card { background:#fff; border-radius:var(--radius-xl); box-shadow:var(--shadow-xl); width:100%; max-width:480px; overflow:hidden; animation:fadeIn 0.2s ease; }
        .modal-header { display:flex; align-items:center; justify-content:space-between; padding:1.25rem 1.5rem; border-bottom:1px solid var(--color-border); }
        .modal-title { font-size:1.05rem; font-weight:700; color:var(--color-text-primary); }
        .modal-close { background:none; border:none; cursor:pointer; color:var(--color-text-muted); font-size:1rem; }
        .modal-form { padding:1.5rem; }
        .modal-actions { display:flex; gap:0.75rem; justify-content:flex-end; margin-top:1.25rem; }

        .mechanic-list { display:flex; flex-direction:column; gap:0.5rem; max-height:280px; overflow-y:auto; }
        .mechanic-option { display:flex; align-items:center; gap:0.75rem; padding:0.75rem 1rem; border:2px solid var(--color-border); border-radius:var(--radius-lg); cursor:pointer; background:#fff; transition:all var(--transition-fast); text-align:left; width:100%; }
        .mechanic-option:hover { border-color:var(--color-primary-muted); }
        .mechanic-selected { border-color:var(--color-primary) !important; background:var(--color-primary-light) !important; }
        .mech-avatar { width:36px; height:36px; border-radius:50%; background:var(--color-primary); color:#fff; font-size:0.9rem; font-weight:700; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
        .mech-info { flex:1; }
        .mech-name { font-size:0.9rem; font-weight:600; color:var(--color-text-primary); }
        .mech-specs { display:flex; flex-wrap:wrap; gap:0.25rem; margin-top:0.25rem; }
        .spec-chip { padding:0.1rem 0.45rem; background:var(--color-surface-3); border-radius:var(--radius-full); font-size:0.65rem; color:var(--color-text-secondary); }
        .mech-check { width:24px; height:24px; border-radius:50%; background:var(--color-primary); color:#fff; display:flex; align-items:center; justify-content:center; font-size:0.75rem; font-weight:700; flex-shrink:0; }
      `}</style>
    </div>
  )
}

export default AppointmentsPage
