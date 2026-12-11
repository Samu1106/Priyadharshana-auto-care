import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useGetJobCardById, useAssignMechanic, useUpdateMilestone } from '../../services/jobCardService'
import { useGetStaff } from '../../services/userService'
import { useGetInventory } from '../../services/inventoryService'
import PartsRequestPanel from '../../components/parts/PartsRequestPanel'
import TaskManagementPanel from '../../components/common/TaskManagementPanel'
import { toast } from 'sonner'
import { useGetInvoices } from '../../services/invoiceService'
import ReceiptPrint from '../../components/invoice/ReceiptPrint'
import GenerateInvoiceModal from '../../components/invoice/GenerateInvoiceModal'

const MILESTONE_STAGES = [
  { stage: 'Checked-in',              percentage: 10,  icon: '✅' },
  { stage: 'Under Diagnosis',         percentage: 30,  icon: '🔍' },
  { stage: 'Awaiting Parts Approval', percentage: 50,  icon: '⏳' },
  { stage: 'Active Repair',           percentage: 70,  icon: '🔧' },
  { stage: 'Testing & Quality Check', percentage: 90,  icon: '🧪' },
  { stage: 'Ready for Pickup',        percentage: 95, icon: '🎉' },
  { stage: 'Completed',               percentage: 100, icon: '🏁' },
]

const STAGE_COLORS = {
  'Checked-in':              { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' },
  'Under Diagnosis':         { bg: '#fffbeb', text: '#d97706', border: '#fde68a' },
  'Awaiting Parts Approval': { bg: '#fff7ed', text: '#ea580c', border: '#fed7aa' },
  'Active Repair':           { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' },
  'Testing & Quality Check': { bg: '#f5f3ff', text: '#7c3aed', border: '#ddd6fe' },
  'Ready for Pickup':        { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' },
  'Completed':               { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' },
}

const OwnerJobCardDetail = () => {
  const { id } = useParams()
  const { data: jobCard, isLoading, isError } = useGetJobCardById(id)
  const { data: staffData } = useGetStaff()
  const { data: inventoryData } = useGetInventory()
  const inventoryItems = inventoryData?.data || []
  const mechanics = staffData?.data?.filter((u) => u.role === 'employee') || []

  const { mutate: assignMechanic, isPending: isAssigning } = useAssignMechanic(id)
  const { mutateAsync: updateMilestoneAsync, isPending: isUpdating } = useUpdateMilestone(id)

  const [selectedMechanic, setSelectedMechanic] = useState('')
  const [showAssignForm, setShowAssignForm] = useState(false)
  const [selectedStage, setSelectedStage] = useState('')
  const [notes, setNotes] = useState('')
  const [showMilestoneForm, setShowMilestoneForm] = useState(false)
  const [showReceipt, setShowReceipt] = useState(false)
  const [showGenerateModal, setShowGenerateModal] = useState(false)

  // Fetch invoices to find the one linked to this job card
  const { data: allInvoicesData } = useGetInvoices({ limit: 100 })
  const jobCardInvoice = allInvoicesData?.data?.find(inv => {
    const jcId = inv.jobCardId?._id || inv.jobCardId
    return jcId?.toString() === id
  })
  const invoiceIsPaid = jobCardInvoice?.paymentStatus === 'paid'

  const handleAssign = () => {
    if (!selectedMechanic) return toast.error('Please select a mechanic')
    assignMechanic(
      { mechanicId: selectedMechanic },
      {
        onSuccess: () => { toast.success('Mechanic assigned'); setShowAssignForm(false); setSelectedMechanic('') },
        onError: (err) => toast.error(err.response?.data?.message || 'Assignment failed'),
      }
    )
  }

  const handleMilestoneUpdate = async () => {
    if (!selectedStage) return toast.error('Please select a stage')
    try {
      const res = await updateMilestoneAsync({ stage: selectedStage, notes })
      if (res?.success || res?.status === 200 || res?.data) {
        toast.success('Update successful!')
        setSelectedStage(''); setNotes(''); setShowMilestoneForm(false)
      } else {
        toast.error(res?.message || 'Update failed')
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Update failed')
    }
  }

  if (isLoading) return (
    <div className="ojcd-page">
      <div className="ojcd-loading"><div className="ojcd-spinner" /><p>Loading...</p></div>
    </div>
  )

  if (isError || !jobCard) return (
    <div className="ojcd-page">
      <div className="ojcd-loading">
        <p style={{ fontSize: '3rem' }}>🔧</p>
        <h3>Job card not found</h3>
        <Link to="/owner/jobcards" className="ojcd-back-btn">← Back to Job Cards</Link>
      </div>
    </div>
  )

  const currentStage = jobCard.currentMilestone?.stage
  const currentPct = jobCard.currentMilestone?.percentage
  const isComplete = currentStage === 'Completed'
  const colors = STAGE_COLORS[currentStage] || {}
  const currentIdx = MILESTONE_STAGES.findIndex((m) => m.stage === currentStage)

  return (
    <div className="ojcd-page">
      {/* Header */}
      <div className="ojcd-header">
        <Link to="/owner/jobcards" className="ojcd-back-link">← Job Cards</Link>
        <div className="ojcd-header-info">
          <h1 className="ojcd-title">
            {jobCard.vehicleId?.make} {jobCard.vehicleId?.model}
            <span className="ojcd-reg"> · {jobCard.vehicleId?.registrationNumber}</span>
          </h1>
          <span
            className="ojcd-stage-badge"
            style={{ background: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}
          >
            {currentStage} · {currentPct}%
          </span>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem' }}>
          {jobCardInvoice ? (
            <>
              <button
                className="ojcd-print-receipt-btn"
                onClick={() => setShowReceipt(true)}
                title={`View invoice ${jobCardInvoice?.invoiceNumber}`}
                style={{ background: invoiceIsPaid ? '#0f172a' : '#475569' }}
              >
                📄 {invoiceIsPaid ? 'Print Receipt' : 'View Invoice'}
              </button>
              {!invoiceIsPaid && (
                <Link
                  to="/owner/invoices"
                  className="ojcd-pay-btn"
                  title="Go to Invoices to mark as paid"
                >
                  ✓ Mark as Paid
                </Link>
              )}
            </>
          ) : (
            currentPct >= 95 && (
              <button
                className="ojcd-print-receipt-btn"
                onClick={() => setShowGenerateModal(true)}
                style={{ background: 'var(--color-primary)', boxShadow: '0 4px 12px rgba(220, 38, 38, 0.3)', color: '#fff' }}
              >
                + Generate Invoice
              </button>
            )
          )}
        </div>
      </div>

      {/* Progress Timeline */}
      <div className="ojcd-progress-timeline">
        {MILESTONE_STAGES.map((m, idx) => {
          const isDone = idx <= currentIdx
          return (
            <div key={m.stage} className="ojcd-timeline-step">
              <div className={`ojcd-tl-dot ${isDone ? 'tl-dot-done' : 'tl-dot-pending'}`}>
                {isDone ? '✓' : idx + 1}
              </div>
              {idx < MILESTONE_STAGES.length - 1 && (
                <div className={`ojcd-tl-line ${idx < currentIdx ? 'tl-line-done' : ''}`} />
              )}
              <span className={`ojcd-tl-label ${isDone ? 'tl-label-done' : ''}`}>
                {m.stage.split(' ').slice(0, 2).join(' ')}
              </span>
            </div>
          )
        })}
      </div>

      <div className="ojcd-body">
        {/* Left column */}
        <div className="ojcd-left">
          {/* Vehicle & Customer */}
          <div className="ojcd-card">
            <h2 className="ojcd-card-title">🚗 Vehicle & Customer</h2>
            <div className="ojcd-2col">
              <div>
                <p className="ojcd-section-sub">Vehicle</p>
                <OwnerInfoRow label="Make/Model" value={`${jobCard.vehicleId?.year || ''} ${jobCard.vehicleId?.make} ${jobCard.vehicleId?.model}`} />
                <OwnerInfoRow label="Registration" value={jobCard.vehicleId?.registrationNumber} />
                <OwnerInfoRow label="Color" value={jobCard.vehicleId?.color} />
                <OwnerInfoRow label="Fuel Type" value={jobCard.vehicleId?.fuelType} />
                {jobCard.vehicleId?.vin && <OwnerInfoRow label="VIN" value={jobCard.vehicleId.vin} />}
              </div>
              <div>
                <p className="ojcd-section-sub">Customer</p>
                <OwnerInfoRow label="Name" value={jobCard.customerId?.name} />
                <OwnerInfoRow label="Phone" value={jobCard.customerId?.phone} />
                <OwnerInfoRow label="Email" value={jobCard.customerId?.email} />
              </div>
            </div>
          </div>

          {/* Services */}
          {jobCard.appointmentId && (
            <div className="ojcd-card">
              <h2 className="ojcd-card-title">🛠️ Appointment Details</h2>
              {jobCard.appointmentId.services?.length > 0 && (
                <div className="ojcd-services">
                  {jobCard.appointmentId.services.map((s) => (
                    <span key={s} className="ojcd-service-tag">{s}</span>
                  ))}
                </div>
              )}
              {jobCard.appointmentId.description && (
                <p className="ojcd-desc">{jobCard.appointmentId.description}</p>
              )}
              {jobCard.appointmentId.images?.length > 0 && (
                <div className="ojcd-images">
                  {jobCard.appointmentId.images.map((url, i) => (
                    <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                      <img src={url} alt={`Image ${i + 1}`} className="ojcd-img" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Milestone History */}
          <div className="ojcd-card">
            <h2 className="ojcd-card-title">📜 Milestone History</h2>
            {!jobCard.milestoneHistory?.length ? (
              <p className="ojcd-empty-text">No history yet.</p>
            ) : (
              <div className="ojcd-history">
                {[...jobCard.milestoneHistory].reverse().map((h, i) => (
                  <div key={i} className="ojcd-history-item">
                    <div className="ojcd-history-dot" />
                    <div>
                      <div className="ojcd-history-row">
                        <span className="ojcd-history-stage">{h.stage}</span>
                        <span className="ojcd-history-pct">{h.percentage}%</span>
                      </div>
                      <p className="ojcd-history-meta">
                        {new Date(h.timestamp).toLocaleString('en-LK', {
                          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                        })}
                        {h.updatedBy?.name && ` · ${h.updatedBy.name}`}
                      </p>
                      {h.notes && <p className="ojcd-history-notes">{h.notes}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right column */}
        <div className="ojcd-right">
          {/* Mechanic Assignment */}
          <div className="ojcd-card">
            <div className="ojcd-card-head">
              <h2 className="ojcd-card-title" style={{ margin: 0 }}>👤 Assigned Mechanic</h2>
              <button
                className="ojcd-assign-toggle"
                onClick={() => setShowAssignForm(!showAssignForm)}
              >
                {showAssignForm ? 'Cancel' : jobCard.mechanicId ? 'Reassign' : 'Assign'}
              </button>
            </div>

            {jobCard.mechanicId ? (
              <div className="ojcd-mechanic-info">
                <div className="ojcd-mech-avatar">
                  {jobCard.mechanicId.name?.[0]?.toUpperCase()}
                </div>
                <div>
                  <p className="ojcd-mech-name">{jobCard.mechanicId.name}</p>
                  <p className="ojcd-mech-role">{jobCard.mechanicId.role}</p>
                  {jobCard.mechanicId.specializations?.length > 0 && (
                    <div className="ojcd-spec-tags">
                      {jobCard.mechanicId.specializations.map((s) => (
                        <span key={s} className="ojcd-spec-tag">{s}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="ojcd-empty-text">No mechanic assigned yet.</p>
            )}

            {showAssignForm && (
              <div className="ojcd-assign-form">
                <select
                  className="ojcd-select"
                  value={selectedMechanic}
                  onChange={(e) => setSelectedMechanic(e.target.value)}
                >
                  <option value="">— Select mechanic —</option>
                  {mechanics.map((m) => (
                    <option key={m._id} value={m._id}>
                      {m.name} {m.specializations?.length ? `(${m.specializations.join(', ')})` : ''}
                    </option>
                  ))}
                </select>
                <button className="ojcd-assign-btn" onClick={handleAssign} disabled={isAssigning}>
                  {isAssigning ? 'Assigning...' : '✓ Confirm Assignment'}
                </button>
              </div>
            )}
          </div>

          {/* Smart Task Panel (Algorithm) */}
          <TaskManagementPanel 
            jobCardId={jobCard._id}
            tasks={jobCard.tasks}
            overallProgress={jobCard.overallProgress}
            isHold={jobCard.isHold}
            isMechanic={true} /* Owner acts as mechanic here */
            isComplete={isComplete}
          />

          {/* Milestone Override */}
          <div className="ojcd-card">
            <div className="ojcd-card-head">
              <h2 className="ojcd-card-title" style={{ margin: 0 }}>📊 Update Milestone</h2>
              <button className="ojcd-assign-toggle" onClick={() => setShowMilestoneForm(!showMilestoneForm)}>
                {showMilestoneForm ? 'Cancel' : 'Update'}
              </button>
            </div>

            <div className="ojcd-progress-row">
              <div className="ojcd-prog-bar">
                <div className="ojcd-prog-fill" style={{ width: `${currentPct}%` }} />
              </div>
              <span className="ojcd-prog-pct">{currentPct}%</span>
            </div>

            {showMilestoneForm && (
              <div className="ojcd-milestone-form">
                <select className="ojcd-select" value={selectedStage} onChange={(e) => setSelectedStage(e.target.value)}>
                  <option value="">— Choose stage —</option>
                  {MILESTONE_STAGES.map((m) => (
                    <option key={m.stage} value={m.stage} disabled={m.stage === currentStage}>
                      {m.icon} {m.stage} ({m.percentage}%)
                    </option>
                  ))}
                </select>
                <textarea
                  className="ojcd-textarea"
                  placeholder="Add notes for this milestone..."
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
                <button className="ojcd-assign-btn" onClick={handleMilestoneUpdate} disabled={isUpdating || !selectedStage}>
                  {isUpdating ? 'Updating...' : '✓ Confirm Update'}
                </button>
              </div>
            )}
          </div>

          {/* Internal Notes */}
          {jobCard.internalNotes && (
            <div className="ojcd-card">
              <h2 className="ojcd-card-title">📝 Internal Notes</h2>
              <p className="ojcd-desc">{jobCard.internalNotes}</p>
            </div>
          )}

          {/* Parts Approval Status & Override Panel */}
          <PartsRequestPanel
            jobCardId={jobCard._id}
            partsApproval={jobCard.partsApproval}
            inventoryItems={inventoryItems}
            viewerRole="owner"
          />
        </div>
      </div>

      {/* ── Receipt Print ── */}
      {showReceipt && jobCardInvoice && (
        <ReceiptPrint
          invoice={jobCardInvoice}
          onClose={() => setShowReceipt(false)}
        />
      )}

      {/* ── Generate Invoice Modal ── */}
      {showGenerateModal && (
        <GenerateInvoiceModal
          jobCard={jobCard}
          onClose={() => setShowGenerateModal(false)}
        />
      )}

      <style>{`
        .ojcd-page { padding: 1.5rem; }
        .ojcd-loading {
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          min-height: 60vh; gap: 1rem; text-align: center; color: var(--color-text-secondary);
        }
        .ojcd-spinner {
          width: 40px; height: 40px;
          border: 3px solid var(--color-border); border-top-color: var(--color-primary);
          border-radius: 50%; animation: spin 0.8s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .ojcd-back-btn {
          display: inline-block; padding: 0.5rem 1.25rem;
          background: var(--color-primary); color: white;
          border-radius: var(--radius-md); text-decoration: none;
          font-weight: 600; font-size: 0.875rem; margin-top: 0.5rem;
        }
        .ojcd-header { display: flex; align-items: center; gap: 1rem; margin-bottom: 1.25rem; flex-wrap: wrap; }
        .ojcd-back-link {
          color: var(--color-text-secondary); text-decoration: none; font-size: 0.875rem;
          font-weight: 500; padding: 0.375rem 0.75rem; background: white;
          border-radius: var(--radius-md); border: 1px solid var(--color-border);
          transition: all 0.15s ease; white-space: nowrap;
        }
        .ojcd-back-link:hover { background: var(--color-surface-2); }
        .ojcd-print-receipt-btn {
          margin-left: auto;
          padding: 0.5rem 1.25rem;
          background: #0f172a; color: #fff;
          border: none; border-radius: var(--radius-md);
          font-size: 0.875rem; font-weight: 700;
          cursor: pointer; white-space: nowrap;
          transition: background 0.15s ease;
          box-shadow: 0 2px 8px rgba(15,23,42,0.25);
          display: flex; align-items: center; gap: 0.375rem;
        }
        .ojcd-print-receipt-btn:hover { background: #1e293b; }
        .ojcd-pay-btn {
          margin-left: auto;
          padding: 0.5rem 1.25rem;
          background: var(--color-primary); color: white;
          border: none; border-radius: var(--radius-md);
          font-size: 0.875rem; font-weight: 700;
          cursor: pointer; white-space: nowrap;
          text-decoration: none; display: flex; align-items: center; gap: 0.375rem;
          transition: background 0.15s ease;
        }
        .ojcd-pay-btn:hover { background: var(--color-primary-hover); }
        .ojcd-header-info { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; }
        .ojcd-title { font-size: 1.5rem; font-weight: 800; color: var(--color-text-primary); margin: 0; }
        .ojcd-reg { font-weight: 500; color: var(--color-text-secondary); font-size: 1.125rem; }
        .ojcd-stage-badge { font-size: 0.8rem; font-weight: 700; padding: 0.375rem 0.875rem; border-radius: var(--radius-full); }

        /* Progress timeline */
        .ojcd-progress-timeline {
          display: flex; align-items: flex-start;
          background: white; border-radius: var(--radius-xl);
          border: 1px solid var(--color-border); padding: 1.25rem 1.5rem;
          margin-bottom: 1.5rem; overflow-x: auto; gap: 0;
          box-shadow: var(--shadow-sm);
        }
        .ojcd-timeline-step { display: flex; flex-direction: column; align-items: center; position: relative; flex: 1; min-width: 80px; }
        .ojcd-tl-dot {
          width: 32px; height: 32px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 0.75rem; font-weight: 700; flex-shrink: 0; z-index: 1;
        }
        .tl-dot-done { background: var(--color-primary); color: white; }
        .tl-dot-pending { background: #f1f5f9; color: #94a3b8; border: 2px solid #e2e8f0; }
        .ojcd-tl-line {
          position: absolute; top: 16px; left: 50%; right: -50%;
          height: 2px; background: #e2e8f0; z-index: 0;
        }
        .tl-line-done { background: var(--color-primary); }
        .ojcd-tl-label { font-size: 0.65rem; font-weight: 600; color: #94a3b8; margin-top: 0.5rem; text-align: center; line-height: 1.2; }
        .tl-label-done { color: var(--color-text-primary); }

        .ojcd-body { display: grid; grid-template-columns: 1fr 360px; gap: 1.5rem; align-items: start; }
        @media (max-width: 1000px) { .ojcd-body { grid-template-columns: 1fr; } }
        .ojcd-left { display: flex; flex-direction: column; gap: 1.5rem; position: sticky; top: 1.5rem; align-self: start; }
        .ojcd-right { display: flex; flex-direction: column; gap: 1.5rem; }
        .ojcd-card { background: white; border-radius: var(--radius-xl); padding: 1.5rem; border: 1px solid var(--color-border); box-shadow: var(--shadow-sm); }
        .ojcd-card-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
        .ojcd-card-title { font-size: 1rem; font-weight: 700; color: var(--color-text-primary); margin: 0 0 1rem; }
        .ojcd-2col { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; }
        @media (max-width: 700px) { .ojcd-2col { grid-template-columns: 1fr; } }
        .ojcd-section-sub { font-size: 0.75rem; font-weight: 700; color: var(--color-text-secondary); text-transform: uppercase; letter-spacing: 0.05em; margin: 0 0 0.5rem; }
        .ojcd-services { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; }
        .ojcd-service-tag { font-size: 0.8rem; font-weight: 600; padding: 0.25rem 0.75rem; background: #fef2f2; color: var(--color-primary); border-radius: var(--radius-full); border: 1px solid #fecaca; }
        .ojcd-desc { font-size: 0.875rem; color: var(--color-text-primary); line-height: 1.6; margin: 0; background: #f8fafc; padding: 0.75rem; border-radius: var(--radius-md); border: 1px solid var(--color-border); }
        .ojcd-images { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.75rem; }
        .ojcd-img { width: 80px; height: 80px; border-radius: var(--radius-md); object-fit: cover; border: 1px solid var(--color-border); }
        .ojcd-history { display: flex; flex-direction: column; gap: 0; }
        .ojcd-history-item { display: grid; grid-template-columns: 12px 1fr; gap: 0 0.75rem; padding-bottom: 1rem; }
        .ojcd-history-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--color-primary); margin-top: 4px; }
        .ojcd-history-row { display: flex; justify-content: space-between; }
        .ojcd-history-stage { font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary); }
        .ojcd-history-pct { font-size: 0.8rem; font-weight: 700; color: var(--color-primary); }
        .ojcd-history-meta { font-size: 0.75rem; color: var(--color-text-secondary); margin: 0.125rem 0 0; }
        .ojcd-history-notes { font-size: 0.8rem; color: var(--color-text-secondary); margin: 0.25rem 0 0; background: #f8fafc; padding: 0.375rem 0.625rem; border-radius: var(--radius-md); }

        /* Right column */
        .ojcd-mechanic-info { display: flex; align-items: flex-start; gap: 0.75rem; margin-top: 0.75rem; }
        .ojcd-mech-avatar { width: 40px; height: 40px; border-radius: 50%; background: var(--color-primary); color: white; font-size: 1rem; font-weight: 700; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .ojcd-mech-name { font-size: 0.9375rem; font-weight: 700; color: var(--color-text-primary); margin: 0; }
        .ojcd-mech-role { font-size: 0.75rem; color: var(--color-text-secondary); text-transform: capitalize; margin: 0.125rem 0; }
        .ojcd-spec-tags { display: flex; flex-wrap: wrap; gap: 0.25rem; margin-top: 0.25rem; }
        .ojcd-spec-tag { font-size: 0.65rem; font-weight: 600; padding: 0.15rem 0.5rem; background: #eff6ff; color: #2563eb; border-radius: var(--radius-full); border: 1px solid #bfdbfe; }
        .ojcd-empty-text { font-size: 0.875rem; color: var(--color-text-secondary); margin: 0.5rem 0 0; }
        .ojcd-assign-toggle { font-size: 0.8rem; font-weight: 600; padding: 0.375rem 0.875rem; background: transparent; border: 1px solid var(--color-border); border-radius: var(--radius-md); cursor: pointer; color: var(--color-text-secondary); transition: all 0.15s ease; }
        .ojcd-assign-toggle:hover { background: var(--color-surface-2); }
        .ojcd-assign-form, .ojcd-milestone-form { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 0.75rem; border-top: 1px solid var(--color-border); padding-top: 0.75rem; }
        .ojcd-select { padding: 0.6rem 0.75rem; border: 1px solid var(--color-border); border-radius: var(--radius-md); font-size: 0.875rem; color: var(--color-text-primary); background: white; cursor: pointer; }
        .ojcd-select:focus { outline: none; border-color: var(--color-primary); }
        .ojcd-textarea { padding: 0.6rem 0.75rem; border: 1px solid var(--color-border); border-radius: var(--radius-md); font-size: 0.875rem; color: var(--color-text-primary); resize: vertical; font-family: inherit; }
        .ojcd-textarea:focus { outline: none; border-color: var(--color-primary); }
        .ojcd-assign-btn { padding: 0.75rem; background: var(--color-primary); color: white; border: none; border-radius: var(--radius-md); font-size: 0.9375rem; font-weight: 700; cursor: pointer; transition: all 0.2s ease; }
        .ojcd-assign-btn:hover:not(:disabled) { background: var(--color-primary-hover); }
        .ojcd-assign-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .ojcd-progress-row { display: flex; align-items: center; gap: 0.75rem; margin: 0.75rem 0 0; }
        .ojcd-prog-bar { flex: 1; height: 8px; background: #f1f5f9; border-radius: 4px; overflow: hidden; }
        .ojcd-prog-fill { height: 100%; background: var(--color-primary); border-radius: 4px; transition: width 0.6s ease; }
        .ojcd-prog-pct { font-size: 0.875rem; font-weight: 700; color: var(--color-primary); min-width: 36px; }
        .ojcd-parts-status { display: inline-block; font-size: 0.8rem; font-weight: 700; padding: 0.375rem 0.875rem; border-radius: var(--radius-full); margin-bottom: 0.75rem; }
        .parts-pending { background: #fff7ed; color: #ea580c; }
        .parts-approved { background: #f0fdf4; color: #16a34a; }
        .parts-rejected { background: #fef2f2; color: var(--color-primary); }
        .ojcd-parts-list { display: flex; flex-direction: column; gap: 0.375rem; }
        .ojcd-part-row { display: flex; justify-content: space-between; font-size: 0.8rem; color: var(--color-text-primary); padding: 0.25rem 0; border-bottom: 1px solid #f1f5f9; }
      `}</style>
    </div>
  )
}

const OwnerInfoRow = ({ label, value }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.375rem 0', borderBottom: '1px solid #f1f5f9', gap: '1rem', fontSize: '0.8rem' }}>
    <span style={{ color: 'var(--color-text-secondary)', fontWeight: 500, flexShrink: 0 }}>{label}</span>
    <span style={{ color: 'var(--color-text-primary)', fontWeight: 600, textAlign: 'right' }}>{value || '—'}</span>
  </div>
)

export default OwnerJobCardDetail
