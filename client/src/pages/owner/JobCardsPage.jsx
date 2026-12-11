import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useGetJobCards } from '../../services/jobCardService'

const STAGE_COLORS = {
  'Checked-in':              { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' },
  'Under Diagnosis':         { bg: '#fffbeb', text: '#d97706', border: '#fde68a' },
  'Awaiting Parts Approval': { bg: '#fff7ed', text: '#ea580c', border: '#fed7aa' },
  'Active Repair':           { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' },
  'Testing & Quality Check': { bg: '#f5f3ff', text: '#7c3aed', border: '#ddd6fe' },
  'Ready for Pickup':        { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' },
  'Completed':               { bg: '#f1f5f9', text: '#475569', border: '#cbd5e1' },
}

const STAGE_OPTIONS = [
  'All',
  'Checked-in',
  'Under Diagnosis',
  'Awaiting Parts Approval',
  'Active Repair',
  'Testing & Quality Check',
  'Ready for Pickup',
  'Completed'
]

const OwnerJobCardsPage = () => {
  const [stageFilter, setStageFilter] = useState('All')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const LIMIT = 15

  const params = { page, limit: LIMIT }
  if (stageFilter !== 'All') params.status = stageFilter

  const { data, isLoading, isFetching } = useGetJobCards(params)
  const jobCards = data?.data || []
  const pagination = data?.pagination || {}

  // If "All" is selected, optionally hide Completed from active view unless specifically selected?
  // Let's just show what tab is selected. For "All", we should probably hide "Completed" because it's history.
  const filteredJobs = jobCards.filter((j) => {
    const stage = j.currentMilestone?.stage || 'Checked-in'
    if (stageFilter === 'All') return stage !== 'Completed'
    return stage === stageFilter
  })

  // Client-side search on loaded data
  const filtered = search.trim()
    ? filteredJobs.filter(
        (j) =>
          j.vehicleId?.registrationNumber?.toLowerCase().includes(search.toLowerCase()) ||
          j.customerId?.name?.toLowerCase().includes(search.toLowerCase()) ||
          j.vehicleId?.make?.toLowerCase().includes(search.toLowerCase())
      )
    : filteredJobs

  return (
    <div className="ojc-page">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Job Cards</h1>
          <p className="page-sub">Track all active and completed vehicle repairs</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="text"
            placeholder="Search by customer, vehicle, or reg..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
            className="filter-select"
            style={{ minWidth: '240px', background: 'white' }}
          />
        </div>
      </div>

      {/* Table & Toolbar */}
      <div className="ojc-table-wrap">
        <div className="table-toolbar">
          <div className="stage-tabs-container">
            <div className="stage-tabs">
              {STAGE_OPTIONS.map((s) => (
                <button
                  key={s}
                  className={`stage-tab ${stageFilter === s ? 'tab-active' : ''}`}
                  onClick={() => { setStageFilter(s); setPage(1) }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="table-count-badge">
            <strong>{pagination.total ?? 0}</strong> Total Job Cards
          </div>
        </div>


        {isLoading ? (
          <div className="ojc-loading">
            <div className="ojc-spinner" />
            <p>Loading job cards...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="ojc-empty">
            <p style={{ fontSize: '3rem', margin: 0 }}>🔧</p>
            <p>No job cards found</p>
          </div>
        ) : (
          <table className="ojc-table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Customer</th>
                <th>Mechanic</th>
                <th>Current Stage</th>
                <th>Progress</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((job) => {
                const stage = job.currentMilestone?.stage || 'Checked-in'
                const pct = job.currentMilestone?.percentage || 10
                const colors = STAGE_COLORS[stage] || {}
                return (
                  <tr key={job._id} className={isFetching ? 'ojc-row-loading' : ''}>
                    <td>
                      <div className="ojc-vehicle-cell">
                        <span className="ojc-vehicle-name">
                          {job.vehicleId?.make} {job.vehicleId?.model}
                        </span>
                        <span className="ojc-vehicle-reg">{job.vehicleId?.registrationNumber}</span>
                      </div>
                    </td>
                    <td>
                      <div className="ojc-customer-cell">
                        <span>{job.customerId?.name || '—'}</span>
                        <span className="ojc-sub-text">{job.customerId?.phone || ''}</span>
                      </div>
                    </td>
                    <td>
                      <span className="ojc-mechanic">{job.mechanicId?.name || '—'}</span>
                    </td>
                    <td>
                      <span
                        className="ojc-stage-badge"
                        style={{ background: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}
                      >
                        {stage}
                      </span>
                    </td>
                    <td>
                      <div className="ojc-progress-cell">
                        <div className="ojc-prog-bar">
                          <div
                            className="ojc-prog-fill"
                            style={{ width: `${pct}%`, background: pct === 100 ? '#16a34a' : '#DC2626' }}
                          />
                        </div>
                        <span className="ojc-prog-pct">{pct}%</span>
                      </div>
                    </td>
                    <td>
                      <span className="ojc-date">
                        {new Date(job.createdAt).toLocaleDateString('en-LK', {
                          month: 'short', day: 'numeric',
                        })}
                      </span>
                    </td>
                    <td>
                      <Link to={`/owner/jobcards/${job._id}`} className="ojc-view-btn">
                        View →
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="ojc-pagination">
          <button className="ojc-page-btn" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
            ← Prev
          </button>
          <span className="ojc-page-info">Page {page} of {pagination.pages}</span>
          <button className="ojc-page-btn" onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))} disabled={page === pagination.pages}>
            Next →
          </button>
        </div>
      )}

      <style>{`
        .ojc-page { padding: 2rem; }
        
        .table-toolbar { display:flex; align-items:center; justify-content:space-between; padding:1.25rem 1.5rem; border-bottom:1px solid var(--color-border); gap:1.5rem; flex-wrap:wrap; background: #fafafa; }
        .stage-tabs-container { flex: 1; display: flex; overflow: hidden; }
        .stage-tabs { 
          display:flex; background:var(--color-surface-2); padding:0.35rem; border-radius:var(--radius-xl); gap:0.25rem; border:1px solid var(--color-border); 
          overflow-x: auto; white-space: nowrap; -ms-overflow-style: none; scrollbar-width: none;
        }
        .stage-tabs::-webkit-scrollbar { display: none; }
        .stage-tab { flex-shrink: 0; padding:0.45rem 1.25rem; background:transparent; border:none; border-radius:var(--radius-md); font-size:0.8125rem; font-weight:600; color:var(--color-text-secondary); cursor:pointer; transition:all 0.2s ease; }
        .stage-tab:hover:not(.tab-active) { color:var(--color-text-primary); }
        .tab-active { background:var(--color-primary) !important; color:white !important; box-shadow:0 2px 8px rgba(220,38,38,0.25); border-radius:var(--radius-lg); }
        
        .table-count-badge { display:flex; align-items:center; gap:0.5rem; padding:0.5rem 1.25rem; background:white; border:1px solid var(--color-border); border-radius:var(--radius-full); font-size:0.8125rem; color:var(--color-text-secondary); box-shadow:var(--shadow-sm); margin-left: auto; }
        .table-count-badge strong { color:var(--color-text-primary); font-weight:700; font-size:0.9rem; }
        
        .filter-select { padding:0.5rem 0.875rem; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; color:var(--color-text-primary); outline:none; transition:border-color 0.2s ease; }
        .filter-select:focus { border-color:var(--color-primary); box-shadow:0 0 0 3px rgba(220,38,38,0.1); }
        .ojc-table-wrap {
          background: white;
          border-radius: var(--radius-xl);
          border: 1px solid var(--color-border);
          box-shadow: var(--shadow-sm);
          overflow: auto;
        }
        .ojc-loading, .ojc-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 300px;
          gap: 0.75rem;
          color: var(--color-text-secondary);
          text-align: center;
        }
        .ojc-spinner {
          width: 40px; height: 40px;
          border: 3px solid var(--color-border);
          border-top-color: var(--color-primary);
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .ojc-table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
        .ojc-table th {
          padding: 0.75rem 1rem;
          text-align: left;
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--color-text-secondary);
          text-transform: uppercase;
          letter-spacing: 0.05em;
          background: #f8fafc;
          border-bottom: 1px solid var(--color-border);
          white-space: nowrap;
        }
        .ojc-table td {
          padding: 0.875rem 1rem;
          border-bottom: 1px solid #f1f5f9;
          vertical-align: middle;
        }
        .ojc-table tr:last-child td { border-bottom: none; }
        .ojc-table tr:hover td { background: #fafafa; }
        .ojc-row-loading { opacity: 0.6; }
        .ojc-vehicle-cell { display: flex; flex-direction: column; gap: 0.125rem; }
        .ojc-vehicle-name { font-weight: 700; color: var(--color-text-primary); }
        .ojc-vehicle-reg { font-size: 0.75rem; color: var(--color-text-secondary); font-weight: 600; }
        .ojc-customer-cell { display: flex; flex-direction: column; gap: 0.125rem; }
        .ojc-sub-text { font-size: 0.75rem; color: var(--color-text-secondary); }
        .ojc-mechanic { font-weight: 500; color: var(--color-text-primary); }
        .ojc-stage-badge {
          font-size: 0.7rem;
          font-weight: 700;
          padding: 0.25rem 0.625rem;
          border-radius: var(--radius-full);
          white-space: nowrap;
        }
        .ojc-progress-cell { display: flex; align-items: center; gap: 0.5rem; min-width: 100px; }
        .ojc-prog-bar { flex: 1; height: 5px; background: #f1f5f9; border-radius: 3px; overflow: hidden; }
        .ojc-prog-fill { height: 100%; border-radius: 3px; transition: width 0.5s ease; }
        .ojc-prog-pct { font-size: 0.75rem; font-weight: 700; color: var(--color-text-secondary); min-width: 28px; }
        .ojc-date { color: var(--color-text-secondary); font-size: 0.8rem; }
        .ojc-view-btn {
          display: inline-block;
          padding: 0.375rem 0.875rem;
          background: var(--color-primary);
          color: white;
          border-radius: var(--radius-md);
          font-size: 0.8rem;
          font-weight: 700;
          text-decoration: none;
          transition: all 0.15s ease;
          white-space: nowrap;
        }
        .ojc-view-btn:hover { background: var(--color-primary-hover); }
        .ojc-pagination {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 1rem;
          margin-top: 1.25rem;
        }
        .ojc-page-btn {
          padding: 0.5rem 1.25rem;
          background: white;
          border: 1px solid var(--color-border);
          border-radius: var(--radius-md);
          font-size: 0.875rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
          color: var(--color-text-primary);
        }
        .ojc-page-btn:hover:not(:disabled) { background: var(--color-surface-2); }
        .ojc-page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .ojc-page-info { font-size: 0.875rem; color: var(--color-text-secondary); font-weight: 500; }
      `}</style>
    </div>
  )
}

export default OwnerJobCardsPage
