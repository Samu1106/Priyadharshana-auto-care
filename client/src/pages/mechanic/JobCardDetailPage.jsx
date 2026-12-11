import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useGetJobCardById, useUpdateMilestone } from '../../services/jobCardService'
import { useGetInventory } from '../../services/inventoryService'
import PartsRequestPanel from '../../components/parts/PartsRequestPanel'
import TaskManagementPanel from '../../components/common/TaskManagementPanel'
import { toast } from 'sonner'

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

const MechanicJobCardDetail = () => {
  const { id } = useParams()
  const { data: jobCard, isLoading, isError } = useGetJobCardById(id)
  const { data: inventoryData } = useGetInventory()
  const inventoryItems = inventoryData?.data || []
  const { mutateAsync: updateMilestoneAsync, isPending } = useUpdateMilestone(id)

  const [selectedStage, setSelectedStage] = useState('')
  const [notes, setNotes] = useState('')
  const [showMilestoneForm, setShowMilestoneForm] = useState(false)

  const handleMilestoneUpdate = async () => {
    if (!selectedStage) return toast.error('Please select a milestone stage')
    try {
      const res = await updateMilestoneAsync({ stage: selectedStage, notes })
      if (res?.success || res?.status === 200 || res?.data) {
        toast.success('Update successful!')
        setSelectedStage('')
        setNotes('')
        setShowMilestoneForm(false)
      } else {
        toast.error(res?.message || 'Update failed')
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Update failed')
    }
  }

  if (isLoading) return (
    <div className="jcd-page">
      <div className="jcd-loading">
        <div className="jcd-spinner" />
        <p>Loading job card...</p>
      </div>
    </div>
  )

  if (isError || !jobCard) return (
    <div className="jcd-page">
      <div className="jcd-error">
        <p style={{ fontSize: '3rem' }}>🔧</p>
        <h2>Job card not found</h2>
        <Link to="/mechanic/dashboard" className="jcd-back-btn">← Back to My Jobs</Link>
      </div>
    </div>
  )

  const currentStage = jobCard.currentMilestone?.stage
  const currentPct = jobCard.currentMilestone?.percentage
  const stageColors = STAGE_COLORS[currentStage] || {}
  const isComplete = currentStage === 'Completed'

  // Find next suggested milestone
  const currentIdx = MILESTONE_STAGES.findIndex((m) => m.stage === currentStage)
  const nextMilestone = currentIdx < MILESTONE_STAGES.length - 1 ? MILESTONE_STAGES[currentIdx + 1] : null

  return (
    <div className="jcd-page">
      {/* Header */}
      <div className="jcd-header">
        <Link to="/mechanic/dashboard" className="jcd-back-link">← My Jobs</Link>
        <div className="jcd-header-info">
          <h1 className="jcd-title">
            {jobCard.vehicleId?.make} {jobCard.vehicleId?.model}
            <span className="jcd-reg"> · {jobCard.vehicleId?.registrationNumber}</span>
          </h1>
          <span
            className="jcd-stage-badge"
            style={{ background: stageColors.bg, color: stageColors.text, border: `1px solid ${stageColors.border}` }}
          >
            {currentStage} · {currentPct}%
          </span>
        </div>
      </div>

      <div className="jcd-body">
        {/* Left Column */}
        <div className="jcd-left">
          {/* Vehicle Details */}
          <div className="jcd-card">
            <h2 className="jcd-card-title">🚗 Vehicle Details</h2>
            <div className="jcd-info-grid">
              <InfoRow label="Make / Model" value={`${jobCard.vehicleId?.year || ''} ${jobCard.vehicleId?.make} ${jobCard.vehicleId?.model}`} />
              <InfoRow label="Registration" value={jobCard.vehicleId?.registrationNumber} />
              {jobCard.vehicleId?.vin && <InfoRow label="VIN" value={jobCard.vehicleId.vin} />}
              <InfoRow label="Color" value={jobCard.vehicleId?.color || '—'} />
              <InfoRow label="Fuel Type" value={jobCard.vehicleId?.fuelType || '—'} />
              {jobCard.vehicleId?.mileage && <InfoRow label="Mileage" value={`${jobCard.vehicleId.mileage.toLocaleString()} km`} />}
            </div>
          </div>

          {/* Customer Details */}
          <div className="jcd-card">
            <h2 className="jcd-card-title">👤 Customer</h2>
            <div className="jcd-info-grid">
              <InfoRow label="Name" value={jobCard.customerId?.name} />
              <InfoRow label="Phone" value={jobCard.customerId?.phone || '—'} />
              <InfoRow label="Email" value={jobCard.customerId?.email} />
            </div>
          </div>

          {/* Services */}
          {jobCard.appointmentId?.services?.length > 0 && (
            <div className="jcd-card">
              <h2 className="jcd-card-title">🛠️ Services Requested</h2>
              <div className="jcd-services">
                {jobCard.appointmentId.services.map((s) => (
                  <span key={s} className="jcd-service-tag">{s}</span>
                ))}
              </div>
              {jobCard.appointmentId?.description && (
                <div className="jcd-description">
                  <p className="jcd-desc-label">Customer Notes</p>
                  <p className="jcd-desc-text">{jobCard.appointmentId.description}</p>
                </div>
              )}
            </div>
          )}

          {/* Appointment Images */}
          {jobCard.appointmentId?.images?.length > 0 && (
            <div className="jcd-card">
              <h2 className="jcd-card-title">📷 Customer Images</h2>
              <div className="jcd-images">
                {jobCard.appointmentId.images.map((url, i) => (
                  <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                    <img src={url} alt={`Vehicle image ${i + 1}`} className="jcd-image" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="jcd-right">
          {/* Parts Request Panel */}
          {!isComplete && (
            <PartsRequestPanel
              jobCardId={jobCard._id}
              partsApproval={jobCard.partsApproval}
              inventoryItems={inventoryItems}
              viewerRole="mechanic"
            />
          )}

          {/* Smart Task Panel (Algorithm) */}
          <TaskManagementPanel 
            jobCardId={jobCard._id}
            tasks={jobCard.tasks}
            overallProgress={jobCard.overallProgress}
            isHold={jobCard.isHold}
            isMechanic={true}
            isComplete={isComplete}
          />

          {/* Milestone Update Panel */}
          {!isComplete && (
            <div className="jcd-card jcd-milestone-card">
              <h2 className="jcd-card-title">📌 Update Milestone Stage</h2>

              {nextMilestone && !showMilestoneForm && (
                <button
                  className="jcd-quick-advance"
                  onClick={() => { setSelectedStage(nextMilestone.stage); setShowMilestoneForm(true) }}
                >
                  {nextMilestone.icon} Advance to "{nextMilestone.stage}"
                </button>
              )}

              <button
                className="jcd-milestone-toggle"
                onClick={() => setShowMilestoneForm(!showMilestoneForm)}
              >
                {showMilestoneForm ? '✕ Cancel' : '⚙️ Set custom milestone'}
              </button>

              {showMilestoneForm && (
                <div className="jcd-milestone-form">
                  <label className="jcd-form-label">Select Stage</label>
                  <select
                    className="jcd-select"
                    value={selectedStage}
                    onChange={(e) => setSelectedStage(e.target.value)}
                  >
                    <option value="">— Choose stage —</option>
                    {MILESTONE_STAGES.map((m) => (
                      <option key={m.stage} value={m.stage} disabled={m.stage === currentStage}>
                        {m.icon} {m.stage}
                      </option>
                    ))}
                  </select>

                  <label className="jcd-form-label">Notes (optional)</label>
                  <textarea
                    className="jcd-textarea"
                    placeholder="Add notes for this milestone update..."
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    maxLength={500}
                  />

                  <button
                    className="jcd-submit-btn"
                    onClick={handleMilestoneUpdate}
                    disabled={isPending || !selectedStage}
                  >
                    {isPending ? 'Updating...' : '✓ Confirm Update'}
                  </button>
                </div>
              )}
            </div>
          )}

          {isComplete && (
            <div className="jcd-complete-card">
              <p style={{ fontSize: '3rem', margin: '0 0 0.5rem' }}>🎉</p>
              <h3>Vehicle Ready for Pickup!</h3>
              <p>The customer has been notified by email. Invoice should be issued by the owner.</p>
            </div>
          )}

          {/* Milestone History */}
          <div className="jcd-card">
            <h2 className="jcd-card-title">📜 Milestone History</h2>
            {jobCard.milestoneHistory?.length === 0 ? (
              <p className="jcd-empty-text">No history yet.</p>
            ) : (
              <div className="jcd-history">
                {[...jobCard.milestoneHistory].reverse().map((h, i) => (
                  <div key={i} className="jcd-history-item">
                    <div className="jcd-history-dot" />
                    <div className="jcd-history-content">
                      <div className="jcd-history-row">
                        <span className="jcd-history-stage">{h.stage}</span>
                        <span className="jcd-history-pct">{h.percentage}%</span>
                      </div>
                      <p className="jcd-history-meta">
                        {new Date(h.timestamp).toLocaleString('en-LK', {
                          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                        })}
                        {h.updatedBy?.name && ` · ${h.updatedBy.name}`}
                      </p>
                      {h.notes && <p className="jcd-history-notes">{h.notes}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .jcd-page { padding: 1.5rem; }
        .jcd-loading, .jcd-error {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 60vh;
          gap: 1rem;
          text-align: center;
          color: var(--color-text-secondary);
        }
        .jcd-spinner {
          width: 40px; height: 40px;
          border: 3px solid var(--color-border);
          border-top-color: var(--color-primary);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .jcd-back-btn {
          display: inline-block;
          padding: 0.5rem 1.25rem;
          background: var(--color-primary);
          color: white;
          border-radius: var(--radius-md);
          text-decoration: none;
          font-weight: 600;
          font-size: 0.875rem;
          margin-top: 0.5rem;
        }
        .jcd-header {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-bottom: 1.5rem;
          flex-wrap: wrap;
        }
        .jcd-back-link {
          color: var(--color-text-secondary);
          text-decoration: none;
          font-size: 0.875rem;
          font-weight: 500;
          padding: 0.375rem 0.75rem;
          background: white;
          border-radius: var(--radius-md);
          border: 1px solid var(--color-border);
          transition: all 0.15s ease;
          white-space: nowrap;
        }
        .jcd-back-link:hover { background: var(--color-surface-2); }
        .jcd-header-info { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; }
        .jcd-title {
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--color-text-primary);
          margin: 0;
        }
        .jcd-reg { font-weight: 500; color: var(--color-text-secondary); font-size: 1.125rem; }
        .jcd-stage-badge {
          font-size: 0.8rem;
          font-weight: 700;
          padding: 0.375rem 0.875rem;
          border-radius: var(--radius-full);
        }
        .jcd-body {
          display: grid;
          grid-template-columns: 1fr 380px;
          gap: 1.5rem;
          align-items: start;
        }
        @media (max-width: 1000px) { .jcd-body { grid-template-columns: 1fr; } }
        .jcd-left { display: flex; flex-direction: column; gap: 1rem; position: sticky; top: 1.5rem; align-self: start; }
        .jcd-right { display: flex; flex-direction: column; gap: 1rem; }
        .jcd-card {
          background: white;
          border-radius: var(--radius-xl);
          padding: 1.5rem;
          border: 1px solid var(--color-border);
          box-shadow: var(--shadow-sm);
        }
        .jcd-card-title {
          font-size: 1rem;
          font-weight: 700;
          color: var(--color-text-primary);
          margin: 0 0 1rem;
        }
        .jcd-info-grid { display: flex; flex-direction: column; gap: 0; }
        .jcd-services { display: flex; flex-wrap: wrap; gap: 0.5rem; }
        .jcd-service-tag {
          font-size: 0.8rem;
          font-weight: 600;
          padding: 0.25rem 0.75rem;
          background: #fef2f2;
          color: var(--color-primary);
          border-radius: var(--radius-full);
          border: 1px solid #fecaca;
        }
        .jcd-description { margin-top: 1rem; }
        .jcd-desc-label {
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--color-text-secondary);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin: 0 0 0.375rem;
        }
        .jcd-desc-text {
          font-size: 0.875rem;
          color: var(--color-text-primary);
          line-height: 1.6;
          margin: 0;
          background: #f8fafc;
          padding: 0.75rem;
          border-radius: var(--radius-md);
          border: 1px solid var(--color-border);
        }
        .jcd-images { display: flex; flex-wrap: wrap; gap: 0.5rem; }
        .jcd-image {
          width: 80px; height: 80px;
          border-radius: var(--radius-md);
          object-fit: cover;
          border: 1px solid var(--color-border);
          transition: transform 0.2s ease;
        }
        .jcd-image:hover { transform: scale(1.05); }
        .jcd-milestone-card { border: 2px solid var(--color-primary) !important; }
        .jcd-progress-row { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem; }
        .jcd-progress-bar { flex: 1; height: 8px; background: #f1f5f9; border-radius: 4px; overflow: hidden; }
        .jcd-progress-fill { height: 100%; background: var(--color-primary); border-radius: 4px; transition: width 0.6s ease; }
        .jcd-progress-pct { font-size: 0.875rem; font-weight: 700; color: var(--color-primary); min-width: 36px; text-align: right; }
        .jcd-quick-advance {
          width: 100%;
          padding: 0.75rem;
          background: var(--color-primary);
          color: white;
          border: none;
          border-radius: var(--radius-md);
          font-size: 0.9375rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
          margin-bottom: 0.5rem;
        }
        .jcd-quick-advance:hover { background: var(--color-primary-hover); transform: translateY(-1px); }
        .jcd-milestone-toggle {
          width: 100%;
          padding: 0.5rem;
          background: transparent;
          color: var(--color-text-secondary);
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          font-size: 0.8125rem;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .jcd-milestone-toggle:hover { background: var(--color-surface-2); }
        .jcd-milestone-form { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 0.75rem; border-top: 1px solid var(--color-border); padding-top: 0.75rem; }
        .jcd-form-label { font-size: 0.8125rem; font-weight: 600; color: var(--color-text-secondary); }
        .jcd-select {
          padding: 0.6rem 0.75rem;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          font-size: 0.875rem;
          color: var(--color-text-primary);
          background: white;
          cursor: pointer;
        }
        .jcd-select:focus { outline: none; border-color: var(--color-primary); }
        .jcd-textarea {
          padding: 0.6rem 0.75rem;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          font-size: 0.875rem;
          color: var(--color-text-primary);
          resize: vertical;
          font-family: inherit;
        }
        .jcd-textarea:focus { outline: none; border-color: var(--color-primary); }
        .jcd-submit-btn {
          padding: 0.75rem;
          background: #0f172a;
          color: white;
          border: none;
          border-radius: var(--radius-md);
          font-size: 0.9375rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .jcd-submit-btn:hover:not(:disabled) { background: #1e293b; }
        .jcd-submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .jcd-complete-card {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: var(--radius-xl);
          padding: 2rem;
          text-align: center;
        }
        .jcd-complete-card h3 { margin: 0 0 0.5rem; color: #166534; font-size: 1.125rem; }
        .jcd-complete-card p { margin: 0; color: #166534; font-size: 0.875rem; line-height: 1.5; }
        .jcd-empty-text { color: var(--color-text-secondary); font-size: 0.875rem; margin: 0; }
        .jcd-history { display: flex; flex-direction: column; gap: 0; }
        .jcd-history-item { display: grid; grid-template-columns: 12px 1fr; gap: 0 0.75rem; padding-bottom: 1rem; }
        .jcd-history-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--color-primary); margin-top: 4px; flex-shrink: 0; }
        .jcd-history-content { display: flex; flex-direction: column; gap: 0.25rem; }
        .jcd-history-row { display: flex; justify-content: space-between; }
        .jcd-history-stage { font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary); }
        .jcd-history-pct { font-size: 0.8rem; font-weight: 700; color: var(--color-primary); }
        .jcd-history-meta { font-size: 0.75rem; color: var(--color-text-secondary); margin: 0; }
        .jcd-history-notes { font-size: 0.8rem; color: var(--color-text-secondary); margin: 0.25rem 0 0; background: #f8fafc; padding: 0.4rem 0.6rem; border-radius: var(--radius-md); }
      `}</style>
    </div>
  )
}

const InfoRow = ({ label, value }) => (
  <div className="jcd-info-row">
    <span className="jcd-info-label">{label}</span>
    <span className="jcd-info-val">{value || '—'}</span>
    <style>{`
      .jcd-info-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
        padding: 0.5rem 0;
        border-bottom: 1px solid var(--color-border);
        font-size: 0.875rem;
      }
      .jcd-info-row:last-child { border-bottom: none; }
      .jcd-info-label { color: var(--color-text-secondary); font-weight: 500; flex-shrink: 0; }
      .jcd-info-val { color: var(--color-text-primary); font-weight: 600; text-align: right; }
    `}</style>
  </div>
)

export default MechanicJobCardDetail
