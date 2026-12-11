import { Link } from 'react-router-dom'
import { useGetMyVehicles, useDeleteVehicle } from '../../services/vehicleService'
import { useGetMyJobCards } from '../../services/jobCardService'
import { useGetInvoices } from '../../services/invoiceService'
import { useGetAppointments, useCancelAppointment } from '../../services/appointmentService'
import ConfirmModal from '../../components/common/ConfirmModal'
import { useState } from 'react'
import { toast } from 'sonner'

// Statuses that count as "ongoing" (everything except Ready for Pickup and Completed)
const ACTIVE_STAGES = [
  'Checked-in',
  'Under Diagnosis',
  'Awaiting Parts Approval',
  'Active Repair',
  'Testing & Quality Check',
]

const STAGE_META = {
  'Checked-in':              { emoji: '✅', color: '#10b981', bg: '#f0fdf4' },
  'Under Diagnosis':         { emoji: '🔍', color: '#d97706', bg: '#fffbeb' },
  'Awaiting Parts Approval': { emoji: '⏳', color: '#dc2626', bg: '#fef2f2' },
  'Active Repair':           { emoji: '🔧', color: '#2563eb', bg: '#eff6ff' },
  'Testing & Quality Check': { emoji: '🧪', color: '#7c3aed', bg: '#f5f3ff' },
  'Ready for Pickup':        { emoji: '🎉', color: '#16a34a', bg: '#f0fdf4' },
  'Completed':               { emoji: '🏁', color: '#475569', bg: '#f1f5f9' },
}

const CustomerDashboard = () => {
  const [cancelModal, setCancelModal] = useState({ isOpen: false, apptId: null })
  const [removeVehicleModal, setRemoveVehicleModal] = useState({ isOpen: false, vehicleId: null })
  const [openSection, setOpenSection] = useState('ongoing')

  const toggleSection = (sec) => {
    setOpenSection(prev => prev === sec ? '' : sec)
  }
  const { data: vehiclesData, isLoading: loadingVehicles } = useGetMyVehicles()
  const { data: jobsData,    isLoading: loadingJobs }     = useGetMyJobCards()
  const { data: invoicesData, isLoading: loadingInvoices } = useGetInvoices({ limit: 10 })
  const { data: apptsData, isLoading: loadingAppts } = useGetAppointments()
  const { mutate: cancelAppt, isPending: isCancelling } = useCancelAppointment()
  const { mutate: removeVehicle, isPending: isRemovingVehicle } = useDeleteVehicle()

  const handleRemoveVehicle = () => {
    if (!removeVehicleModal.vehicleId) return
    removeVehicle(removeVehicleModal.vehicleId, {
      onSuccess: () => {
        toast.success('Vehicle removed from your garage')
        setRemoveVehicleModal({ isOpen: false, vehicleId: null })
      },
      onError: () => toast.error('Failed to remove vehicle')
    })
  }

  const vehicles       = vehiclesData?.data || []
  const allJobs        = jobsData?.data || []
  const allAppts       = apptsData?.data || []
  const unpaidInvoices = (invoicesData?.data || []).filter(inv => inv.paymentStatus?.toUpperCase() !== 'PAID')
  
  const upcomingAppts  = allAppts.filter(a => ['pending', 'confirmed'].includes(a.status))

  // Active = any stage that isn't "Ready for Pickup" or "Completed"
  const activeJobs = allJobs.filter(j => ACTIVE_STAGES.includes(j.currentMilestone?.stage))

  // Jobs with pending parts approval — need urgent customer action
  const partsAlertJobs = activeJobs.filter(
    j => j.currentMilestone?.stage === 'Awaiting Parts Approval' &&
         j.partsApproval?.status === 'pending'
  )

  const isLoading = loadingVehicles || loadingJobs || loadingInvoices || loadingAppts

  if (isLoading) {
    return (
      <div className="cd-page">
        <div className="cd-page-header skeleton" style={{ height: 60, width: 300, marginBottom: '2rem', borderRadius: 12 }} />
        <div className="cd-grid">
          {[...Array(3)].map((_, i) => <div key={i} className="cd-card skeleton" style={{ height: 280 }} />)}
        </div>
      </div>
    )
  }

  return (
    <div className="cd-page">
      {/* ── Page Header ── */}
      <div className="cd-page-header">
        <div>
          <h1 className="cd-page-title">Welcome Back 👋</h1>
          <p className="cd-page-sub">Here is the latest update on your vehicles.</p>
        </div>
        <Link to="/customer/book" className="cd-btn-primary">
          + Book New Appointment
        </Link>
      </div>

      {/* ── Parts Approval Alert Banner ── */}
      {partsAlertJobs.map(job => {
        const totalCost = job.partsApproval?.parts?.reduce(
          (sum, p) => sum + p.unitPrice * p.quantity, 0
        ) || 0
        return (
          <div key={job._id} className="cd-alert-banner">
            <div className="cd-alert-icon">⚠️</div>
            <div className="cd-alert-body">
              <div className="cd-alert-title">
                Action Required — Parts Approval for your {job.vehicleId?.make} {job.vehicleId?.model}
              </div>
              <div className="cd-alert-sub">
                Your mechanic has requested approval for{' '}
                <strong>{job.partsApproval?.parts?.length || 0} part(s)</strong> totalling{' '}
                <strong>LKR {totalCost.toLocaleString()}</strong>.
                Please review and approve or reject to continue the repair.
              </div>
              {job.partsApproval?.parts?.length > 0 && (
                <div className="cd-parts-list">
                  {job.partsApproval.parts.map((p, i) => (
                    <div key={i} className="cd-parts-item">
                      <span>{p.name} × {p.quantity}</span>
                      <span>LKR {(p.unitPrice * p.quantity).toLocaleString()}</span>
                    </div>
                  ))}
                  <div className="cd-parts-total">
                    <span>Total</span>
                    <strong>LKR {totalCost.toLocaleString()}</strong>
                  </div>
                </div>
              )}
              <div className="cd-alert-actions">
                <Link to={`/customer/track/${job._id}`} className="cd-btn-approve">
                  ✓ Review &amp; Approve / Reject
                </Link>
              </div>
            </div>
          </div>
        )
      })}

      {/* ── Dashboard Tabs ── */}
      <div className="cd-tabs-container">
        
        <div className="cd-tabs-header">
          <button 
            className={`cd-tab-btn ${openSection === 'ongoing' ? 'active' : ''}`}
            onClick={() => setOpenSection('ongoing')}
          >
            <span className="cd-tab-icon">🔧</span>
            Ongoing Repairs
            <span className="cd-tab-badge" style={{ background: '#eff6ff', color: '#2563eb' }}>{activeJobs.length}</span>
          </button>
          
          <button 
            className={`cd-tab-btn ${openSection === 'appointments' ? 'active' : ''}`}
            onClick={() => setOpenSection('appointments')}
          >
            <span className="cd-tab-icon">📅</span>
            Upcoming
            <span className="cd-tab-badge" style={{ background: '#dbeafe', color: '#1d4ed8' }}>{upcomingAppts.length}</span>
          </button>

          <button 
            className={`cd-tab-btn ${openSection === 'bills' ? 'active' : ''}`}
            onClick={() => setOpenSection('bills')}
          >
            <span className="cd-tab-icon">💳</span>
            Bills
            {unpaidInvoices.length > 0 && <span className="cd-tab-badge" style={{ background: '#fee2e2', color: '#dc2626' }}>{unpaidInvoices.length}</span>}
          </button>

          <button 
            className={`cd-tab-btn ${openSection === 'garage' ? 'active' : ''}`}
            onClick={() => setOpenSection('garage')}
          >
            <span className="cd-tab-icon">🚗</span>
            My Garage
            <span className="cd-tab-badge" style={{ background: '#dcfce3', color: '#16a34a' }}>{vehicles.length}</span>
          </button>
        </div>

        <div className="cd-tab-content">
          
          {/* Ongoing Repairs */}
          {openSection === 'ongoing' && (
            <div className="cd-tab-pane fade-in">
              {activeJobs.length > 0 ? (
                <div className="cd-list">
                  {activeJobs.map(job => {
                    const stage = job.currentMilestone?.stage
                    const meta  = STAGE_META[stage] || {}
                    const isPendingApproval = stage === 'Awaiting Parts Approval' && job.partsApproval?.status === 'pending'
                    return (
                      <div key={job._id} className="cd-list-item">
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="cd-item-title">
                            {job.vehicleId?.make} {job.vehicleId?.model}
                            <span className="cd-reg-tag">{job.vehicleId?.registrationNumber}</span>
                          </div>
                          <div
                            className="cd-stage-pill"
                            style={{ background: meta.bg, color: meta.color }}
                          >
                            {meta.emoji} {stage}
                          </div>
                          {isPendingApproval && (
                            <div className="cd-inline-alert">
                              ⚠️ Parts approval needed — LKR{' '}
                              {(job.partsApproval?.parts?.reduce(
                                (s, p) => s + p.unitPrice * p.quantity, 0
                              ) || 0).toLocaleString()}
                            </div>
                          )}
                        </div>
                        <Link
                          to={`/customer/track/${job._id}`}
                          className={isPendingApproval ? 'cd-btn-warn-sm' : 'cd-btn-outline-sm'}
                        >
                          {isPendingApproval ? '⚠️ Approve' : 'Track →'}
                        </Link>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="cd-empty">
                  <div className="cd-empty-icon">🏁</div>
                  <p>No vehicles currently in the workshop.</p>
                </div>
              )}
            </div>
          )}

          {/* Upcoming Appointments */}
          {openSection === 'appointments' && (
            <div className="cd-tab-pane fade-in">
              {upcomingAppts.length > 0 ? (
                <div className="cd-list">
                  {upcomingAppts.map(appt => (
                    <div key={appt._id} className="cd-list-item">
                      <div>
                        <div className="cd-item-title">
                          {appt.vehicleId?.make} {appt.vehicleId?.model}
                        </div>
                        <div className="cd-item-sub">
                          {new Date(appt.date).toLocaleDateString()} at {appt.timeSlot}
                        </div>
                        <span className="cd-stage-pill" style={{ background: appt.status === 'confirmed' ? '#dcfce3' : '#f1f5f9', color: appt.status === 'confirmed' ? '#15803d' : '#475569', marginTop: '0.35rem' }}>
                          {appt.status.toUpperCase()}
                        </span>
                      </div>
                      <button 
                        className="cd-btn-cancel-appt" 
                        onClick={() => setCancelModal({ isOpen: true, apptId: appt._id })}
                        disabled={isCancelling}
                        title="Cancel Appointment"
                      >
                        {isCancelling ? (
                          <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
                        ) : (
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line>
                          </svg>
                        )}
                        {isCancelling ? 'Cancelling...' : 'Cancel Booking'}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="cd-empty">
                  <div className="cd-empty-icon">📅</div>
                  <p>No upcoming appointments.</p>
                </div>
              )}
            </div>
          )}

          {/* Outstanding Bills */}
          {openSection === 'bills' && (
            <div className="cd-tab-pane fade-in">
              {unpaidInvoices.length > 0 ? (
                <div className="cd-list">
                  {unpaidInvoices.map(inv => {
                    const balance = inv.totalAmount - inv.paidAmount
                    return (
                      <div key={inv._id} className="cd-list-item">
                        <div>
                          <div className="cd-item-title">{inv.invoiceNumber}</div>
                          <div className="cd-item-sub cd-text-red">
                            Balance Due: LKR {balance.toLocaleString()}
                          </div>
                        </div>
                        <Link to="/customer/invoices?filter=UNPAID" className="cd-btn-outline-sm">View</Link>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="cd-empty">
                  <div className="cd-empty-icon">✅</div>
                  <p className="cd-text-green">All bills are paid. Thank you!</p>
                </div>
              )}
            </div>
          )}

          {/* My Garage */}
          {openSection === 'garage' && (
            <div className="cd-tab-pane fade-in">
              {vehicles.length > 0 ? (
                <div className="cd-list">
                  {vehicles.map(v => (
                    <div key={v._id} className="cd-list-item">
                      <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div className="cd-item-title">{v.year} {v.make} {v.model}</div>
                          <div className="cd-item-sub">{v.registrationNumber} · {v.color}</div>
                        </div>
                        <button 
                          onClick={() => setRemoveVehicleModal({ isOpen: true, vehicleId: v._id })}
                          style={{
                            background: 'transparent', border: 'none', color: '#ef4444', 
                            cursor: 'pointer', padding: '8px', borderRadius: '8px', fontSize: '1.2rem'
                          }}
                          title="Remove Vehicle"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="cd-empty">
                  <div className="cd-empty-icon">🔑</div>
                  <p>No vehicles registered yet.</p>
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      <ConfirmModal 
        isOpen={cancelModal.isOpen}
        title="Cancel Appointment"
        message="Are you sure you want to cancel this appointment? This action cannot be undone."
        onConfirm={() => {
          if (cancelModal.apptId) cancelAppt(cancelModal.apptId, { onSuccess: () => setCancelModal({ isOpen: false, apptId: null }) })
        }}
        onCancel={() => setCancelModal({ isOpen: false, apptId: null })}
        onClose={() => setCancelModal({ isOpen: false, apptId: null })}
        confirmText={isCancelling ? "Cancelling..." : "Yes, Cancel Appointment"}
        cancelText="Keep Appointment"
      />

      {/* Remove Vehicle Modal */}
      <ConfirmModal 
        isOpen={removeVehicleModal.isOpen}
        onCancel={() => setRemoveVehicleModal({ isOpen: false, vehicleId: null })}
        title="Remove Vehicle"
        message="Are you sure you want to remove this vehicle from your garage? This will not delete your past service records."
        onConfirm={handleRemoveVehicle}
        confirmText={isRemovingVehicle ? "Removing..." : "Yes, Remove"}
      />

      <style>{`
        .cd-page { padding: 0.5rem; max-width: 1400px; margin: 0 auto; width: 100%; }

        .cd-page-header {
          display: flex; justify-content: space-between; align-items: flex-start;
          margin-bottom: 1.75rem; flex-wrap: wrap; gap: 1rem;
        }
        .cd-page-title { font-size: 1.875rem; font-weight: 800; color: var(--color-text-primary); margin: 0 0 0.25rem; }
        .cd-page-sub { font-size: 1rem; color: var(--color-text-secondary); margin: 0; }

        /* Alert Banner */
        .cd-alert-banner {
          display: flex; gap: 1rem; align-items: flex-start;
          background: linear-gradient(135deg, #fff1f2, #fff);
          border: 2px solid #fca5a5;
          border-left: 5px solid #dc2626;
          border-radius: 12px; padding: 1.25rem 1.5rem;
          margin-bottom: 1.5rem;
          animation: cdPulse 2s ease-in-out infinite;
        }
        @keyframes cdPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(220,38,38,0); }
          50% { box-shadow: 0 0 0 6px rgba(220,38,38,0.08); }
        }
        .cd-alert-icon { font-size: 1.75rem; flex-shrink: 0; margin-top: 0.1rem; }
        .cd-alert-body { flex: 1; }
        .cd-alert-title { font-size: 1rem; font-weight: 800; color: #991b1b; margin-bottom: 0.375rem; }
        .cd-alert-sub { font-size: 0.875rem; color: #7f1d1d; line-height: 1.6; margin-bottom: 1rem; }
        .cd-parts-list {
          background: var(--color-surface); border: 1px solid #fecaca; border-radius: var(--radius-lg);
          overflow: hidden; margin-bottom: 1rem; font-size: 0.8125rem;
        }
        .cd-parts-item {
          display: flex; justify-content: space-between;
          padding: 0.5rem 0.875rem; border-bottom: 1px solid #fef2f2;
          color: #374151;
        }
        .cd-parts-total {
          display: flex; justify-content: space-between;
          padding: 0.625rem 0.875rem; background: #fef2f2;
          font-weight: 700; color: #dc2626;
        }
        .cd-alert-actions { display: flex; gap: 0.75rem; }
        .cd-btn-approve {
          display: inline-block; padding: 0.625rem 1.25rem;
          background: #dc2626; color: white; border-radius: 8px;
          font-size: 0.875rem; font-weight: 700; text-decoration: none;
          transition: background 0.15s;
        }
        .cd-btn-approve:hover { background: #b91c1c; }

        /* Tabs */
        .cd-tabs-container {
          background: var(--color-surface);
          border-radius: var(--radius-xl);
          border: 1px solid var(--color-border);
          box-shadow: var(--shadow-sm);
          overflow: hidden;
        }

        .cd-tabs-header {
          display: flex;
          background: #f8fafc;
          border-bottom: 1px solid var(--color-border);
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }
        .cd-tabs-header::-webkit-scrollbar { display: none; }
        .cd-tabs-header { -ms-overflow-style: none; scrollbar-width: none; }

        .cd-tab-btn {
          flex: 1;
          min-width: max-content;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.625rem;
          padding: 1.125rem 1.5rem;
          background: transparent;
          border: none;
          border-bottom: 3px solid transparent;
          font-size: 0.9375rem;
          font-weight: 700;
          color: var(--color-text-secondary);
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .cd-tab-btn:hover {
          color: var(--color-primary);
          background: rgba(0,0,0,0.02);
        }
        .cd-tab-btn.active {
          color: var(--color-primary);
          border-bottom-color: var(--color-primary);
          background: white;
        }

        .cd-tab-icon {
          font-size: 1.125rem;
        }
        .cd-tab-badge {
          font-size: 0.7rem;
          font-weight: 800;
          padding: 0.125rem 0.5rem;
          border-radius: 9999px;
        }

        .cd-tab-content {
          padding: 1.5rem;
          background: white;
          min-height: 250px;
        }

        .fade-in {
          animation: fadeIn 0.3s ease-in-out;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(5px); }
          to { opacity: 1; transform: translateY(0); }
        }

        /* Badges */
        .cd-badge { font-size: 0.75rem; font-weight: 700; padding: 0.2rem 0.625rem; border-radius: 9999px; }
        .cd-badge-primary { background: var(--color-primary-light); color: var(--color-primary); }
        .cd-badge-error   { background: var(--color-error-light);   color: var(--color-error); }
        .cd-badge-success { background: var(--color-success-light); color: var(--color-success); }

        /* List / Grid */
        .cd-list {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 1.25rem;
          padding-top: 0.5rem;
        }
        .cd-list-item {
          display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start;
          padding: 1.25rem; gap: 1rem;
          background: #fff;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-lg);
          transition: all 0.2s ease;
          position: relative;
        }
        .cd-list-item:hover {
          box-shadow: var(--shadow-md);
          border-color: #cbd5e1;
          transform: translateY(-2px);
        }

        .cd-item-title {
          font-weight: 700; color: var(--color-text-primary);
          font-size: 0.9375rem; display: flex; align-items: center; gap: 0.5rem;
          flex-wrap: wrap; margin-bottom: 0.35rem;
        }
        .cd-item-sub { font-size: 0.8125rem; color: var(--color-text-secondary); margin-top: 0.15rem; }
        .cd-reg-tag {
          font-size: 0.7rem; font-weight: 600; padding: 0.125rem 0.5rem;
          background: #f1f5f9; color: #64748b; border-radius: 4px;
        }
        .cd-stage-pill {
          display: inline-block; font-size: 0.75rem; font-weight: 700;
          padding: 0.2rem 0.625rem; border-radius: 9999px; margin-bottom: 0.25rem;
        }
        .cd-inline-alert {
          font-size: 0.75rem; font-weight: 600; color: #dc2626;
          background: #fef2f2; padding: 0.25rem 0.625rem;
          border-radius: 6px; margin-top: 0.25rem;
          border: 1px solid #fecaca;
        }

        /* Buttons */
        .cd-btn-primary {
          padding: 0.625rem 1.25rem; background: var(--color-primary); color: #fff;
          border: none; border-radius: 8px; font-size: 0.875rem; font-weight: 600;
          cursor: pointer; text-decoration: none; display: inline-block;
          transition: background 0.15s;
        }
        .cd-btn-primary:hover { background: var(--color-primary-hover); }
        .cd-btn-outline-sm {
          padding: 0.375rem 0.875rem; background: none; color: var(--color-text-secondary);
          border: 1px solid var(--color-border); border-radius: 7px;
          font-size: 0.8rem; font-weight: 600; text-decoration: none;
          transition: all 0.15s; white-space: nowrap; flex-shrink: 0;
          display: inline-block; align-self: flex-end; margin-top: auto;
        }
        .cd-btn-outline-sm:hover { border-color: var(--color-primary); color: var(--color-primary); }
        .cd-btn-warn-sm {
          padding: 0.375rem 0.875rem; background: #fef2f2; color: #dc2626;
          border: 1px solid #fca5a5; border-radius: 7px;
          font-size: 0.8rem; font-weight: 700; text-decoration: none;
          transition: all 0.15s; white-space: nowrap; flex-shrink: 0;
          display: inline-block; align-self: flex-end; margin-top: auto;
        }
        .cd-btn-warn-sm:hover { background: #fee2e2; border-color: #dc2626; }

        .cd-btn-cancel-appt {
          display: inline-flex; align-items: center; justify-content: center;
          gap: 0.4rem; padding: 0.4rem 0.85rem; background: #fef2f2;
          color: #dc2626; border: 1px solid #fca5a5; border-radius: var(--radius-md);
          font-size: 0.8125rem; font-weight: 600; cursor: pointer;
          transition: all 0.15s; white-space: nowrap; flex-shrink: 0;
          align-self: flex-end; margin-top: auto;
        }
        .cd-btn-cancel-appt:hover:not(:disabled) {
          background: #fee2e2; border-color: #ef4444; color: #b91c1c;
        }
        .cd-btn-cancel-appt:disabled { opacity: 0.6; cursor: not-allowed; }

        /* Empty states */
        .cd-empty {
          display: flex; flex-direction: column; align-items: center;
          justify-content: center; padding: 2rem 0; gap: 0.5rem;
          text-align: center; color: var(--color-text-muted);
          font-size: 0.9375rem; margin: auto 0;
        }
        .cd-empty-icon { font-size: 2.25rem; }
        .cd-empty p { margin: 0; }

        .cd-text-red   { color: #ef4444; font-weight: 600; }
        .cd-text-green { color: #16a34a; font-weight: 600; }

        /* Skeleton */
        .skeleton {
          background: #e2e8f0;
          background-image: linear-gradient(90deg, #e2e8f0 0px, #f1f5f9 40px, #e2e8f0 80px);
          background-size: 200vw 100%;
          animation: cdShimmer 1.5s infinite linear;
          border: none !important;
        }
        @keyframes cdShimmer { to { background-position: 200vw 0; } }
      `}</style>
    </div>
  )
}

export default CustomerDashboard
