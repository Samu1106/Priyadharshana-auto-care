import { Link } from 'react-router-dom'
import { useGetJobCards } from '../../services/jobCardService'
import useAuthStore from '../../store/authStore'

const STAGE_COLORS = {
  'Checked-in':              { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' },
  'Under Diagnosis':         { bg: '#fffbeb', text: '#d97706', border: '#fde68a' },
  'Awaiting Parts Approval': { bg: '#fff7ed', text: '#ea580c', border: '#fed7aa' },
  'Active Repair':           { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' },
  'Testing & Quality Check': { bg: '#f5f3ff', text: '#7c3aed', border: '#ddd6fe' },
  'Ready for Pickup':        { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' },
  'Completed':               { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' },
}

const MechanicDashboard = () => {
  const { user } = useAuthStore()
  const { data, isLoading } = useGetJobCards({ limit: 50 })
  const jobCards = data?.data || []

  const active = jobCards.filter(
    (j) => j.currentMilestone?.stage !== 'Ready for Pickup' && j.currentMilestone?.stage !== 'Completed'
  )
  const completed = jobCards.filter(
    (j) => j.currentMilestone?.stage === 'Ready for Pickup' || j.currentMilestone?.stage === 'Completed'
  )

  return (
    <div className="mech-dash">
      {/* Header */}
      <div className="mech-dash-header">
        <div>
          <h1 className="mech-dash-title">My Job Cards</h1>
          <p className="mech-dash-sub">
            Welcome back, {user?.name} · {active.length} active job{active.length !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="mech-loading">
          <div className="mech-spinner" />
          <p>Loading your job cards...</p>
        </div>
      ) : jobCards.length === 0 ? (
        <div className="mech-empty">
          <p style={{ fontSize: '3rem' }}>🔧</p>
          <h3>No job cards assigned yet</h3>
          <p>New jobs assigned by the owner will appear here.</p>
        </div>
      ) : (
        <>
          {/* Active Jobs */}
          {active.length > 0 && (
            <section className="mech-section">
              <h2 className="mech-section-title">🔧 Active Jobs ({active.length})</h2>
              <div className="mech-grid">
                {active.map((job) => (
                  <JobCardTile key={job._id} job={job} />
                ))}
              </div>
            </section>
          )}

          {/* Completed Jobs */}
          {completed.length > 0 && (
            <section className="mech-section">
              <h2 className="mech-section-title">✅ Ready for Pickup / Completed ({completed.length})</h2>
              <div className="mech-grid">
                {completed.map((job) => (
                  <JobCardTile key={job._id} job={job} dimmed />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <style>{`
        .mech-dash { padding: 1.5rem; }
        .mech-dash-header {
          margin-bottom: 1.75rem;
        }
        .mech-dash-title {
          font-size: 1.75rem;
          font-weight: 800;
          color: var(--color-text-primary);
          margin: 0;
        }
        .mech-dash-sub {
          color: var(--color-text-secondary);
          font-size: 0.9rem;
          margin: 0.25rem 0 0;
        }
        .mech-loading, .mech-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 50vh;
          gap: 0.75rem;
          text-align: center;
          color: var(--color-text-secondary);
        }
        .mech-empty h3 { font-size: 1.125rem; color: var(--color-text-primary); margin: 0; }
        .mech-spinner {
          width: 40px; height: 40px;
          border: 3px solid var(--color-border);
          border-top-color: var(--color-primary);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .mech-section { margin-bottom: 2rem; }
        .mech-section-title {
          font-size: 1rem;
          font-weight: 700;
          color: var(--color-text-primary);
          margin: 0 0 1rem;
          padding-bottom: 0.5rem;
          border-bottom: 2px solid var(--color-border);
        }
        .mech-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
          gap: 1rem;
        }
      `}</style>
    </div>
  )
}

// ─── Job Card Tile ─────────────────────────────────────────────────────────
const JobCardTile = ({ job, dimmed }) => {
  const stage = job.currentMilestone?.stage || 'Checked-in'
  const pct = job.currentMilestone?.percentage || 10
  const colors = STAGE_COLORS[stage] || {}

  return (
    <Link
      to={`/mechanic/jobcards/${job._id}`}
      className={`job-tile ${dimmed ? 'job-tile-dimmed' : ''}`}
    >
      {/* Vehicle header */}
      <div className="job-tile-top">
        <div className="job-tile-vehicle">
          <span className="job-tile-icon">🚗</span>
          <div>
            <p className="job-tile-make">
              {job.vehicleId?.make} {job.vehicleId?.model}
            </p>
            <p className="job-tile-reg">{job.vehicleId?.registrationNumber}</p>
          </div>
        </div>
        <span
          className="job-tile-stage"
          style={{ background: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}
        >
          {stage}
        </span>
      </div>

      {/* Progress bar */}
      <div className="job-tile-progress-wrap">
        <div className="job-tile-progress-bar">
          <div
            className="job-tile-progress-fill"
            style={{ width: `${pct}%`, background: pct === 100 ? '#16a34a' : '#DC2626' }}
          />
        </div>
        <span className="job-tile-pct">{pct}%</span>
      </div>

      {/* Customer + services */}
      <div className="job-tile-meta">
        <span>👤 {job.customerId?.name || '—'}</span>
      </div>
      {job.appointmentId?.services?.length > 0 && (
        <div className="job-tile-services">
          {job.appointmentId.services.slice(0, 3).map((s) => (
            <span key={s} className="job-tile-service-tag">{s}</span>
          ))}
          {job.appointmentId.services.length > 3 && (
            <span className="job-tile-service-tag">+{job.appointmentId.services.length - 3}</span>
          )}
        </div>
      )}

      <style>{`
        .job-tile {
          background: white;
          border-radius: var(--radius-xl);
          border: 1px solid var(--color-border);
          padding: 1.25rem;
          text-decoration: none;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          transition: all 0.2s ease;
          box-shadow: var(--shadow-sm);
        }
        .job-tile:hover {
          border-color: var(--color-primary);
          box-shadow: 0 4px 20px rgba(220,38,38,0.1);
          transform: translateY(-2px);
        }
        .job-tile-dimmed { opacity: 0.65; }
        .job-tile-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 0.75rem;
        }
        .job-tile-vehicle {
          display: flex;
          align-items: center;
          gap: 0.625rem;
        }
        .job-tile-icon { font-size: 1.5rem; }
        .job-tile-make {
          font-size: 0.9375rem;
          font-weight: 700;
          color: var(--color-text-primary);
          margin: 0;
        }
        .job-tile-reg {
          font-size: 0.75rem;
          color: var(--color-text-secondary);
          font-weight: 600;
          margin: 0;
        }
        .job-tile-stage {
          font-size: 0.7rem;
          font-weight: 700;
          padding: 0.25rem 0.625rem;
          border-radius: var(--radius-full);
          white-space: nowrap;
          flex-shrink: 0;
        }
        .job-tile-progress-wrap {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .job-tile-progress-bar {
          flex: 1;
          height: 6px;
          background: #f1f5f9;
          border-radius: 3px;
          overflow: hidden;
        }
        .job-tile-progress-fill {
          height: 100%;
          border-radius: 3px;
          transition: width 0.6s ease;
        }
        .job-tile-pct {
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--color-text-secondary);
          min-width: 32px;
          text-align: right;
        }
        .job-tile-meta {
          font-size: 0.8125rem;
          color: var(--color-text-secondary);
          font-weight: 500;
        }
        .job-tile-services {
          display: flex;
          flex-wrap: wrap;
          gap: 0.375rem;
        }
        .job-tile-service-tag {
          font-size: 0.7rem;
          font-weight: 600;
          padding: 0.15rem 0.5rem;
          background: #f1f5f9;
          color: var(--color-text-secondary);
          border-radius: var(--radius-full);
          border: 1px solid var(--color-border);
        }
      `}</style>
    </Link>
  )
}

export default MechanicDashboard
