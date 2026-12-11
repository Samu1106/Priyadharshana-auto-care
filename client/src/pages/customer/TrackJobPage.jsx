import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useGetJobCardById, useApprovePartsInApp } from '../../services/jobCardService'
import ConfirmModal from '../../components/common/ConfirmModal'
import useSocket from '../../hooks/useSocket'
import { useQueryClient } from '@tanstack/react-query'
import TaskManagementPanel from '../../components/common/TaskManagementPanel'

// ─── Milestone ordered list ──────────────────────────────────────────────────
const ALL_MILESTONES = [
  { stage: 'Checked-in',              percentage: 10,  icon: '✅', color: '#10b981' },
  { stage: 'Under Diagnosis',         percentage: 30,  icon: '🔍', color: '#f59e0b' },
  { stage: 'Awaiting Parts Approval', percentage: 50,  icon: '⏳', color: '#f59e0b' },
  { stage: 'Active Repair',           percentage: 70,  icon: '🔧', color: '#3b82f6' },
  { stage: 'Testing & Quality Check', percentage: 90,  icon: '🧪', color: '#7c3aed' },
  { stage: 'Ready for Pickup',        percentage: 95, icon: '🎉', color: '#16a34a' },
  { stage: 'Completed',               percentage: 100, icon: '🏁', color: '#475569' },
]

// ─── Animated SVG Progress Ring ──────────────────────────────────────────────
const ProgressRing = ({ percentage, stage }) => {
  const radius = 88
  const stroke = 10
  const normalizedR = radius - stroke / 2
  const circumference = 2 * Math.PI * normalizedR
  const offset = circumference - (percentage / 100) * circumference

  const isComplete = percentage === 100
  const ringColor = isComplete ? '#16a34a' : '#DC2626'

  return (
    <div className="progress-ring-wrapper">
      <svg width={radius * 2} height={radius * 2} className="progress-ring-svg">
        {/* Track */}
        <circle
          cx={radius} cy={radius} r={normalizedR}
          fill="none" stroke="#e5e7eb" strokeWidth={stroke}
        />
        {/* Progress arc */}
        <circle
          cx={radius} cy={radius} r={normalizedR}
          fill="none"
          stroke={ringColor}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{
            transform: 'rotate(-90deg)',
            transformOrigin: '50% 50%',
            transition: 'stroke-dashoffset 1.2s cubic-bezier(0.4, 0, 0.2, 1)',
            filter: `drop-shadow(0 0 6px ${ringColor}66)`,
          }}
        />
        {/* Center text */}
        <text x="50%" y="46%" textAnchor="middle" dominantBaseline="middle"
          fill={ringColor} fontSize="26" fontWeight="800" fontFamily="Inter, sans-serif">
          {percentage}%
        </text>
        <text x="50%" y="62%" textAnchor="middle" dominantBaseline="middle"
          fill="#64748b" fontSize="10" fontWeight="500" fontFamily="Inter, sans-serif">
          COMPLETE
        </text>
      </svg>
      <p className="progress-stage-label">{stage}</p>
    </div>
  )
}

// ─── Milestone Timeline ───────────────────────────────────────────────────────
const MilestoneTimeline = ({ currentStage, history }) => {
  const [expanded, setExpanded] = useState(null)

  const currentIdx = ALL_MILESTONES.findIndex((m) => m.stage === currentStage)

  return (
    <div className="milestone-timeline">
      {ALL_MILESTONES.map((m, idx) => {
        const isDone = idx < currentIdx
        const isCurrent = idx === currentIdx
        const isPending = idx > currentIdx

        // Find matching history entry for this stage
        const historyEntry = history?.slice().reverse().find((h) => h.stage === m.stage)

        return (
          <div key={m.stage} className={`milestone-item ${isDone ? 'done' : isCurrent ? 'current' : 'pending'}`}>
            {/* Connector line */}
            {idx < ALL_MILESTONES.length - 1 && (
              <div className={`milestone-connector ${idx < currentIdx ? 'connector-done' : ''}`} />
            )}

            {/* Dot */}
            <div className="milestone-dot-wrap">
              <div className={`milestone-dot ${isDone ? 'dot-done' : isCurrent ? 'dot-current' : 'dot-pending'}`}>
                {isDone ? '✓' : isCurrent ? m.icon : idx + 1}
              </div>
            </div>

            {/* Content */}
            <div className="milestone-content" onClick={() => historyEntry && setExpanded(expanded === m.stage ? null : m.stage)}>
              <div className="milestone-header">
                <span className="milestone-stage">{m.stage}</span>
                <span className="milestone-pct">{m.percentage}%</span>
              </div>
              {isCurrent && <span className="milestone-current-badge">In Progress</span>}
              {historyEntry && (
                <p className="milestone-time">
                  {new Date(historyEntry.timestamp).toLocaleString('en-LK', {
                    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                  })}
                  {historyEntry.updatedBy?.name && ` · ${historyEntry.updatedBy.name}`}
                </p>
              )}
              {expanded === m.stage && historyEntry?.notes && (
                <div className="milestone-notes">
                  <p>📝 {historyEntry.notes}</p>
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─── Main TrackJobPage ────────────────────────────────────────────────────────
const TrackJobPage = () => {
  const { jobId } = useParams()
  const qc = useQueryClient()
  const { data: jobCard, isLoading, isError } = useGetJobCardById(jobId)
  const { joinJobCardRoom, leaveJobCardRoom } = useSocket()

  // Current milestone from live state (updated by socket)
  const [liveStage, setLiveStage] = useState(null)
  const [livePct, setLivePct] = useState(null)
  const [localDecisionMade, setLocalDecisionMade] = useState(false)
  const [rejectModalOpen, setRejectModalOpen] = useState(false)
  const [activeTab, setActiveTab] = useState('tasks') // 'tasks' or 'timeline'

  const { mutate: approveParts, isPending: isApproving } = useApprovePartsInApp(jobId)

  const handleDecision = (decision) => {
    if (decision === 'rejected') {
      setRejectModalOpen(true)
      return
    }
    approveParts({ decision }, {
      onSuccess: () => setLocalDecisionMade(true)
    })
  }

  const confirmRejectParts = () => {
    approveParts({ decision: 'rejected' }, {
      onSuccess: () => {
        setLocalDecisionMade(true)
        setRejectModalOpen(false)
      }
    })
  }

  // Join Socket.io room for this job card
  useEffect(() => {
    if (!jobId) return

    const cleanup = joinJobCardRoom(jobId, (data) => {
      setLiveStage(data.stage)
      setLivePct(data.percentage)
      // Refetch full job card to get updated milestone history
      qc.invalidateQueries({ queryKey: ['jobcard', jobId] })
    })

    return () => {
      leaveJobCardRoom(jobId)
      if (cleanup) cleanup()
    }
  }, [jobId])

  if (isLoading) return (
    <div className="track-page">
      <div className="track-loading">
        <div className="track-spinner" />
        <p>Loading your vehicle status...</p>
      </div>
    </div>
  )

  if (isError || !jobCard) return (
    <div className="track-page">
      <div className="track-error">
        <p style={{ fontSize: '3rem' }}>🚗</p>
        <h2>Job card not found</h2>
        <p>This job card may not exist or you may not have access.</p>
        <Link to="/customer/dashboard" className="track-back-btn">← Back to Dashboard</Link>
      </div>
    </div>
  )

  const currentStage = liveStage || jobCard.currentMilestone?.stage || 'Checked-in'
  const currentPct = livePct ?? jobCard.currentMilestone?.percentage ?? 10
  const isReady = currentStage === 'Ready for Pickup' || currentStage === 'Completed'
  
  const isPendingApproval = jobCard.partsApproval?.status === 'pending'
  const pendingTotal = jobCard.partsApproval?.parts?.reduce((sum, p) => sum + p.unitPrice * p.quantity, 0) || 0

  return (
    <div className="track-page">
      {/* Header */}
      <div className="track-header">
        <Link to="/customer/dashboard" className="track-back-link">← Back</Link>
        <div>
          <h1 className="track-title">Live Repair Tracking</h1>
          <p className="track-subtitle">
            {jobCard.vehicleId?.make} {jobCard.vehicleId?.model} · {jobCard.vehicleId?.registrationNumber}
          </p>
        </div>
        {isReady && (
          <div className="track-pickup-badge">🎉 Ready for Pickup!</div>
        )}
      </div>

      <div className="track-body">
        {/* Left: Progress Ring */}
        <div className="track-ring-panel">
          <ProgressRing percentage={currentPct} stage={currentStage} />

          {/* Vehicle Info Card */}
          <div className="track-info-card">
            <div className="track-info-row">
              <span className="track-info-label">Vehicle</span>
              <span className="track-info-val">
                {jobCard.vehicleId?.year} {jobCard.vehicleId?.make} {jobCard.vehicleId?.model}
              </span>
            </div>
            <div className="track-info-row">
              <span className="track-info-label">Reg. No.</span>
              <span className="track-info-val">{jobCard.vehicleId?.registrationNumber}</span>
            </div>
            <div className="track-info-row">
              <span className="track-info-label">Mechanic</span>
              <span className="track-info-val">{jobCard.mechanicId?.name || '—'}</span>
            </div>
            {jobCard.appointmentId?.services?.length > 0 && (
              <div className="track-info-row">
                <span className="track-info-label">Services</span>
                <span className="track-info-val">{jobCard.appointmentId.services.join(', ')}</span>
              </div>
            )}
            {jobCard.estimatedCompletionDate && (
              <div className="track-info-row">
                <span className="track-info-label">Est. Done</span>
                <span className="track-info-val">
                  {new Date(jobCard.estimatedCompletionDate).toLocaleDateString('en-LK', {
                    weekday: 'short', month: 'short', day: 'numeric',
                  })}
                </span>
              </div>
            )}
          </div>

          {/* Support / Contact Card to balance layout */}
          <div className="track-support-card">
            <div className="support-icon">📞</div>
            <div className="support-info">
              <h4>Need Help?</h4>
              <p>Contact our workshop for any questions about your repair.</p>
              <strong>+94 11 234 5678</strong>
            </div>
          </div>

          {isReady && (
            <div className="track-pickup-notice">
              <p>🎉 Your vehicle is ready! Please visit us during working hours to collect it. Your invoice is ready in the invoices section.</p>
            </div>
          )}

          {isPendingApproval && !localDecisionMade && (
            <div className="track-approval-card">
              <h3 className="track-approval-title">⚠️ Action Required</h3>
              <p className="track-approval-desc">
                Your mechanic has requested approval for new parts to continue the repair.
              </p>
              
              <div className="track-approval-parts">
                {jobCard.partsApproval.parts.map((p, i) => (
                  <div key={i} className="track-approval-part-row">
                    <span>{p.name} × {p.quantity}</span>
                    <span>LKR {(p.unitPrice * p.quantity).toLocaleString()}</span>
                  </div>
                ))}
                <div className="track-approval-total">
                  <span>Total Cost</span>
                  <strong>LKR {pendingTotal.toLocaleString()}</strong>
                </div>
              </div>

              <div className="track-approval-actions">
                <button 
                  onClick={() => handleDecision('approved')} 
                  disabled={isApproving}
                  className="track-btn-approve"
                >
                  {isApproving ? 'Processing...' : '✓ Approve & Authorize Parts'}
                </button>
                <button 
                  onClick={() => handleDecision('rejected')} 
                  disabled={isApproving}
                  className="track-btn-reject"
                >
                  Reject
                </button>
              </div>
            </div>
          )}

          {localDecisionMade && (
            <div className="track-approval-card" style={{ borderColor: '#16a34a', borderTopColor: '#15803d', background: '#f0fdf4' }}>
              <h3 className="track-approval-title" style={{ color: '#166534' }}>✓ Parts Decision Submitted</h3>
              <p className="track-approval-desc" style={{ color: '#14532d', marginBottom: 0 }}>
                Thank you. The workshop has been notified and will proceed accordingly.
              </p>
            </div>
          )}
        </div>

        {/* Right: Main Content Area with Tabs */}
        <div className="track-main-panel">
          <div className="track-tabs">
            <button 
              className={`track-tab-btn ${activeTab === 'tasks' ? 'active' : ''}`}
              onClick={() => setActiveTab('tasks')}
            >
              🛠️ Repair Tasks
            </button>
            <button 
              className={`track-tab-btn ${activeTab === 'timeline' ? 'active' : ''}`}
              onClick={() => setActiveTab('timeline')}
            >
              ⏱️ Milestone Timeline
            </button>
          </div>

          <div className="track-tab-content">
            {activeTab === 'tasks' && (
              <TaskManagementPanel 
                jobCardId={jobCard._id}
                tasks={jobCard.tasks}
                overallProgress={jobCard.overallProgress}
                isHold={jobCard.isHold}
                isMechanic={false}
                isComplete={isReady}
              />
            )}
            
            {activeTab === 'timeline' && (
              <div className="track-timeline-panel">
                <h2 className="track-panel-title">Repair Progress</h2>
                <p className="track-panel-sub">Updates refresh automatically in real-time</p>
                <MilestoneTimeline currentStage={currentStage} history={jobCard.milestoneHistory || []} />
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal 
        isOpen={rejectModalOpen}
        title="Reject Parts Request?"
        message="Are you sure you want to REJECT this parts request? The repair cannot proceed until parts are approved."
        onConfirm={confirmRejectParts}
        onCancel={() => setRejectModalOpen(false)}
        confirmText="Yes, Reject"
        cancelText="Cancel"
      />

      <style>{`
        .track-page {
          min-height: 100vh;
          background: var(--color-surface-2);
          padding: 0.5rem; max-width: 1400px; margin: 0 auto; width: 100%;
        }
        .track-loading, .track-error {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 60vh;
          gap: 1rem;
          text-align: center;
          color: var(--color-text-secondary);
        }
        .track-spinner {
          width: 48px; height: 48px;
          border: 4px solid var(--color-border);
          border-top-color: var(--color-primary);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .track-back-btn {
          display: inline-block;
          margin-top: 1rem;
          padding: 0.5rem 1.25rem;
          background: var(--color-primary);
          color: white;
          border-radius: var(--radius-md);
          text-decoration: none;
          font-weight: 600;
          font-size: 0.875rem;
        }
        .track-header {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-bottom: 1.5rem;
          flex-wrap: wrap;
        }
        .track-back-link {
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
        .track-back-link:hover { background: var(--color-surface-2); }
        .track-title {
          font-size: 1.5rem;
          font-weight: 700;
          color: var(--color-text-primary);
          margin: 0;
        }
        .track-subtitle {
          font-size: 0.875rem;
          color: var(--color-text-secondary);
          margin: 0.25rem 0 0;
        }
        .track-pickup-badge {
          margin-left: auto;
          background: #dcfce7;
          color: #166534;
          font-weight: 700;
          font-size: 0.875rem;
          padding: 0.5rem 1rem;
          border-radius: var(--radius-full);
          border: 1px solid #bbf7d0;
          animation: pulse 2s ease-in-out infinite;
        }
        @keyframes pulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(22,163,74,0); }
          50% { box-shadow: 0 0 0 6px rgba(22,163,74,0.15); }
        }
        .track-body {
          display: grid;
          grid-template-columns: 320px minmax(auto, 800px);
          gap: 2rem;
          align-items: start;
          justify-content: center;
        }
        @media (max-width: 900px) {
          .track-body { grid-template-columns: 1fr; }
        }
        .track-ring-panel {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1.25rem;
          position: sticky;
          top: 1.5rem;
          align-self: start;
        }
        .progress-ring-wrapper {
          background: white;
          border-radius: var(--radius-xl);
          padding: 2rem;
          box-shadow: var(--shadow-md);
          border: 1px solid var(--color-border);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1rem;
          width: 100%;
        }
        .progress-ring-svg { display: block; }
        .progress-stage-label {
          font-size: 1rem;
          font-weight: 700;
          color: var(--color-text-primary);
          text-align: center;
          margin: 0;
        }
        .track-info-card {
          background: white;
          border-radius: var(--radius-xl);
          padding: 1.25rem;
          box-shadow: var(--shadow-md);
          border: 1px solid var(--color-border);
          width: 100%;
        }
        .track-info-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.5rem;
          padding: 0.5rem 0;
          border-bottom: 1px solid var(--color-border);
          font-size: 0.875rem;
        }
        .track-info-row:last-child { border-bottom: none; }
        .track-info-label { color: var(--color-text-secondary); font-weight: 500; flex-shrink: 0; }
        .track-info-val { color: var(--color-text-primary); font-weight: 600; text-align: right; }
        .track-pickup-notice {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: var(--radius-lg);
          padding: 1rem;
          width: 100%;
        }
        .track-pickup-notice p {
          margin: 0;
          font-size: 0.875rem;
          color: #166534;
          line-height: 1.5;
        }
        .track-support-card {
          background: linear-gradient(135deg, #f8fafc, #f1f5f9);
          border-radius: var(--radius-xl);
          padding: 1.25rem;
          box-shadow: var(--shadow-sm);
          border: 1px solid var(--color-border);
          width: 100%;
          display: flex;
          align-items: flex-start;
          gap: 1rem;
        }
        .support-icon {
          font-size: 1.5rem;
          background: white;
          width: 40px; height: 40px;
          display: flex; align-items: center; justify-content: center;
          border-radius: 50%;
          box-shadow: 0 2px 4px rgba(0,0,0,0.05);
          flex-shrink: 0;
        }
        .support-info h4 { margin: 0 0 0.25rem; font-size: 0.9375rem; font-weight: 700; color: var(--color-text-primary); }
        .support-info p { margin: 0 0 0.5rem; font-size: 0.8rem; color: var(--color-text-secondary); line-height: 1.4; }
        .support-info strong { font-size: 0.9rem; color: var(--color-primary); font-weight: 700; }

        .track-approval-card {
          background: white;
          border: 2px solid #fca5a5;
          border-top: 4px solid #dc2626;
          border-radius: var(--radius-xl);
          padding: 1.5rem;
          width: 100%;
          box-shadow: 0 4px 12px rgba(220, 38, 38, 0.1);
        }
        .track-approval-title {
          font-size: 1.125rem;
          font-weight: 800;
          color: #991b1b;
          margin: 0 0 0.5rem;
        }
        .track-approval-desc {
          font-size: 0.875rem;
          color: #7f1d1d;
          margin: 0 0 1.25rem;
          line-height: 1.5;
        }
        .track-approval-parts {
          background: #fef2f2;
          border-radius: var(--radius-md);
          overflow: hidden;
          margin-bottom: 1.25rem;
          border: 1px solid #fecaca;
        }
        .track-approval-part-row {
          display: flex;
          justify-content: space-between;
          padding: 0.75rem 1rem;
          font-size: 0.875rem;
          border-bottom: 1px solid #fee2e2;
          color: #7f1d1d;
        }
        .track-approval-total {
          display: flex;
          justify-content: space-between;
          padding: 0.875rem 1rem;
          background: #fee2e2;
          font-weight: 700;
          color: #991b1b;
          font-size: 0.9375rem;
        }
        .track-approval-actions {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .track-btn-approve {
          width: 100%;
          padding: 0.875rem;
          background: #16a34a;
          color: white;
          border: none;
          border-radius: var(--radius-md);
          font-size: 1rem;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.15s;
          box-shadow: 0 2px 4px rgba(22, 163, 74, 0.2);
        }
        .track-btn-approve:hover:not(:disabled) {
          background: #15803d;
        }
        .track-btn-approve:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .track-btn-reject {
          width: 100%;
          padding: 0.75rem;
          background: white;
          color: #dc2626;
          border: 1px solid #fca5a5;
          border-radius: var(--radius-md);
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s;
        }
        .track-btn-reject:hover:not(:disabled) {
          background: #fef2f2;
          border-color: #dc2626;
        }
        .track-btn-reject:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        
        .track-tabs {
          display: flex;
          gap: 1rem;
          margin-bottom: 1.5rem;
          border-bottom: 2px solid var(--color-border);
          padding-bottom: 0px;
        }
        .track-tab-btn {
          background: none;
          border: none;
          padding: 0.75rem 1.5rem;
          font-size: 1rem;
          font-weight: 600;
          color: var(--color-text-secondary);
          cursor: pointer;
          border-bottom: 3px solid transparent;
          margin-bottom: -2px;
          transition: all 0.2s;
        }
        .track-tab-btn:hover {
          color: var(--color-primary);
        }
        .track-tab-btn.active {
          color: var(--color-primary);
          border-bottom-color: var(--color-primary);
        }
        
        .track-timeline-panel {
          background: white;
          border-radius: var(--radius-xl);
          padding: 1.75rem;
          box-shadow: var(--shadow-md);
          border: 1px solid var(--color-border);
        }
        .track-panel-title {
          font-size: 1.125rem;
          font-weight: 700;
          color: var(--color-text-primary);
          margin: 0 0 0.25rem;
        }
        .track-panel-sub {
          font-size: 0.8rem;
          color: var(--color-text-secondary);
          margin: 0 0 1.5rem;
        }
        .milestone-timeline {
          display: flex;
          flex-direction: column;
          gap: 0;
        }
        .milestone-item {
          display: grid;
          grid-template-columns: 36px 1fr;
          gap: 0 1rem;
          position: relative;
        }
        .milestone-connector {
          position: absolute;
          left: 17px;
          top: 36px;
          width: 2px;
          height: calc(100% - 12px);
          background: #e5e7eb;
          z-index: 0;
        }
        .connector-done { background: #10b981; }
        .milestone-dot-wrap {
          display: flex;
          flex-direction: column;
          align-items: center;
          z-index: 1;
          padding-top: 2px;
        }
        .milestone-dot {
          width: 36px; height: 36px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.8rem;
          font-weight: 700;
          flex-shrink: 0;
          transition: all 0.3s ease;
        }
        .dot-done { background: #dcfce7; color: #16a34a; border: 2px solid #10b981; }
        .dot-current {
          background: var(--color-primary);
          color: white;
          border: 2px solid var(--color-primary);
          box-shadow: 0 0 0 4px rgba(220,38,38,0.15);
          animation: ringPulse 2s ease-in-out infinite;
        }
        @keyframes ringPulse {
          0%, 100% { box-shadow: 0 0 0 4px rgba(220,38,38,0.15); }
          50% { box-shadow: 0 0 0 8px rgba(220,38,38,0.05); }
        }
        .dot-pending { background: #f1f5f9; color: #94a3b8; border: 2px solid #e2e8f0; }
        .milestone-content {
          padding: 0.5rem 0 1.25rem;
          cursor: default;
        }
        .milestone-content:has(.milestone-notes) { cursor: pointer; }
        .milestone-header {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 1rem;
        }
        .milestone-stage {
          font-size: 0.9375rem;
          font-weight: 600;
          color: var(--color-text-primary);
        }
        .done .milestone-stage { color: #16a34a; }
        .pending .milestone-stage { color: #94a3b8; }
        .milestone-pct {
          font-size: 0.85rem;
          font-weight: 700;
          color: var(--color-text-secondary);
          background: #f1f5f9;
          padding: 0.2rem 0.6rem;
          border-radius: var(--radius-full);
        }
        .current .milestone-pct { color: var(--color-primary); }
        .milestone-current-badge {
          display: inline-block;
          font-size: 0.7rem;
          font-weight: 700;
          background: #fef2f2;
          color: var(--color-primary);
          padding: 0.15rem 0.5rem;
          border-radius: var(--radius-full);
          border: 1px solid #fecaca;
          margin-top: 0.25rem;
        }
        .milestone-time {
          font-size: 0.75rem;
          color: var(--color-text-secondary);
          margin: 0.25rem 0 0;
        }
        .milestone-notes {
          margin-top: 0.5rem;
          background: #f8fafc;
          border-radius: var(--radius-md);
          padding: 0.5rem 0.75rem;
          font-size: 0.8rem;
          color: var(--color-text-secondary);
          line-height: 1.5;
        }
        .milestone-notes p { margin: 0; }
      `}</style>
    </div>
  )
}

export default TrackJobPage
