import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useGetMyJobCards } from '../../services/jobCardService'

const ServiceHistoryPage = () => {
  const [page, setPage] = useState(1)
  const { data, isLoading } = useGetMyJobCards()

  const history = (data?.data || []).filter(job => 
    job.currentMilestone?.stage === 'Ready for Pickup' || job.currentMilestone?.stage === 'Completed'
  )
  const pagination = data?.pagination || {}

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Service History</h1>
          <p className="page-sub">Review your past vehicle repairs and maintenance</p>
        </div>
      </div>

      <div className="history-list">
        {isLoading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="history-card skeleton" style={{ height: 160 }} />
          ))
        ) : history.length > 0 ? (
          history.map(job => (
            <div key={job._id} className="history-card">
              <div className="card-left">
                <div className="date-box">
                  <div className="date-month">{new Date(job.actualCompletionDate || job.createdAt).toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}</div>
                  <div className="date-day">{new Date(job.actualCompletionDate || job.createdAt).getDate()}</div>
                  <div className="date-year">{new Date(job.actualCompletionDate || job.createdAt).getFullYear()}</div>
                </div>
              </div>
              <div className="card-main">
                <div className="vehicle-info">
                  <h3 className="vehicle-name">{job.vehicleId?.make} {job.vehicleId?.model}</h3>
                  <span className="vehicle-plate">{job.vehicleId?.registrationNumber}</span>
                </div>
                
                <div className="service-details">
                  <p className="detail-item"><span className="text-muted">Status:</span> Completed</p>
                  <p className="detail-item"><span className="text-muted">Services:</span> {job.appointmentId?.services?.join(', ') || 'General Repair'}</p>
                </div>
              </div>
              <div className="card-right">
                <Link to={`/customer/track/${job._id}`} className="btn-outline">View Full Report</Link>
                {/* Could also link to invoices if we can lookup invoice by jobCardId, but tracking is enough for now */}
              </div>
            </div>
          ))
        ) : (
          <div className="empty-state">
            <p>You have no completed service history yet.</p>
          </div>
        )}
      </div>

      <style>{`
        .page { padding: 0.5rem; max-width: 1400px; margin: 0 auto; width: 100%; }
        .page-header { margin-bottom: 2rem; }
        .page-title { font-size: 1.75rem; font-weight: 800; color: var(--color-text-primary); }
        .page-sub { font-size: 0.95rem; color: var(--color-text-secondary); margin-top: 0.25rem; }

        .history-list { 
          display: grid; 
          grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); 
          gap: 1.5rem; 
        }
        
        .history-card { 
          background: #fff; border-radius: var(--radius-xl); border: 1px solid var(--color-border); box-shadow: var(--shadow-sm); 
          display: flex; flex-direction: column; overflow: hidden; transition: transform var(--transition-base), box-shadow var(--transition-base); 
        }
        .history-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
        
        .card-left { 
          background: var(--color-surface-2); padding: 1rem 1.5rem; border-bottom: 1px solid var(--color-border-light); 
          display: flex; align-items: baseline; gap: 0.5rem; justify-content: flex-start; 
        }
        .date-box { display: flex; align-items: baseline; gap: 0.5rem; color: var(--color-primary); }
        .date-month { font-size: 0.95rem; font-weight: 800; letter-spacing: 0.1em; }
        .date-day { font-size: 1.25rem; font-weight: 900; line-height: 1; color: var(--color-text-primary); }
        .date-year { font-size: 0.95rem; font-weight: 600; color: var(--color-text-muted); }
        
        .card-main { padding: 1.5rem; flex: 1; display: flex; flex-direction: column; justify-content: center; }
        .vehicle-info { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
        .vehicle-name { font-size: 1.15rem; font-weight: 700; color: var(--color-text-primary); margin: 0; }
        .vehicle-plate { font-size: 0.75rem; font-weight: 600; background: var(--color-surface-2); padding: 0.2rem 0.6rem; border-radius: 4px; color: var(--color-text-secondary); }
        
        .service-details { display: flex; flex-direction: column; gap: 0.5rem; }
        .detail-item { font-size: 0.9rem; color: var(--color-text-primary); margin: 0; line-height: 1.4; }
        
        .card-right { padding: 1.5rem; display: flex; align-items: center; border-top: 1px dashed var(--color-border-light); background: #fafafa; }
        
        .btn-outline { width: 100%; text-align: center; padding: 0.6rem 1.25rem; background: none; color: var(--color-primary); border: 2px solid var(--color-primary); border-radius: var(--radius-md); font-size: 0.875rem; font-weight: 700; cursor: pointer; transition: all 0.2s; text-decoration: none; white-space: nowrap; }
        .btn-outline:hover { background: var(--color-primary); color: #fff; }

        .text-muted { color: var(--color-text-muted); }
        .empty-state { grid-column: 1 / -1; padding: 3rem; text-align: center; color: var(--color-text-muted); background: #fff; border-radius: var(--radius-lg); border: 1px dashed var(--color-border); }

        .skeleton { background: #e2e8f0; background-image: linear-gradient(90deg, #e2e8f0 0px, #f1f5f9 40px, #e2e8f0 80px); background-size: 200vw 100%; animation: shimmer 1.5s infinite linear; border:none; }
        @keyframes shimmer { to { background-position: 200vw 0; } }
      `}</style>
    </div>
  )
}

export default ServiceHistoryPage
