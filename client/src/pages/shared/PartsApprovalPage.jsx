import { useState } from 'react'
import { useParams, Navigate, useNavigate } from 'react-router-dom'
import { usePreviewPartsApproval, useApproveParts } from '../../services/jobCardService'

const PartsApprovalPage = () => {
  const { token } = useParams()
  const navigate = useNavigate()
  
  const { data, isLoading, error } = usePreviewPartsApproval(token)
  const { mutate: submitDecision, isPending } = useApproveParts()

  if (isLoading) {
    return (
      <div className="approval-page flex-center">
        <div className="approval-card skeleton" style={{ width: '100%', maxWidth: '600px', height: '400px' }} />
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="approval-page flex-center">
        <div className="approval-card text-center">
          <div className="error-icon">⚠️</div>
          <h2 className="error-title">Invalid or Expired Link</h2>
          <p className="error-text">{error?.message || 'This parts approval link is no longer active.'}</p>
          <button className="btn-outline mt-4" onClick={() => navigate('/')}>Go to Homepage</button>
        </div>
      </div>
    )
  }

  const { status, parts, vehicle, registrationNumber, customerName, requestedAt } = data

  const totalCost = parts.reduce((sum, p) => sum + (p.quantity * p.unitPrice), 0)

  const handleDecision = (decision) => {
    submitDecision({ token, decision })
  }

  return (
    <div className="approval-page">
      <div className="approval-card">
        {/* Header */}
        <div className="brand-header">
          <div className="brand-logo">PAC</div>
          <div className="brand-text">Priyadharshana Auto Care</div>
        </div>

        <div className="approval-content">
          <div className="text-center mb-6">
            <h1 className="page-title">Parts Approval Request</h1>
            <p className="text-muted">Hello {customerName}, we need your authorization to proceed with replacing parts for your vehicle.</p>
          </div>

          {/* Vehicle Info */}
          <div className="info-box">
            <div className="info-item">
              <span className="info-label">Vehicle</span>
              <span className="info-value">{vehicle}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Registration</span>
              <span className="info-value">{registrationNumber}</span>
            </div>
            <div className="info-item">
              <span className="info-label">Requested</span>
              <span className="info-value">{new Date(requestedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>

          {/* Parts List */}
          <h3 className="section-title">Requested Parts</h3>
          <div className="parts-list">
            {parts.map((part, index) => (
              <div key={index} className="part-item">
                <div className="part-desc">
                  <div className="part-name">{part.name}</div>
                  <div className="part-qty">Qty: {part.quantity}</div>
                </div>
                <div className="part-price">LKR {(part.quantity * part.unitPrice).toLocaleString()}</div>
              </div>
            ))}
            <div className="parts-total">
              <span className="total-label">Total Cost:</span>
              <span className="total-amount text-red-500">LKR {totalCost.toLocaleString()}</span>
            </div>
          </div>

          {/* Decision Box */}
          <div className="decision-box">
            {status === 'pending' ? (
              <>
                <p className="decision-prompt">Do you approve these parts for the repair?</p>
                <div className="action-buttons">
                  <button className="btn-reject" onClick={() => handleDecision('rejected')} disabled={isPending}>
                    {isPending ? 'Processing...' : 'Reject'}
                  </button>
                  <button className="btn-approve" onClick={() => handleDecision('approved')} disabled={isPending}>
                    {isPending ? 'Processing...' : 'Approve & Proceed'}
                  </button>
                </div>
                <p className="text-xs text-center text-muted mt-3">Approving will allow our mechanics to immediately commence repairs.</p>
              </>
            ) : (
              <div className="status-resolved">
                <div className={`status-icon ${status === 'approved' ? 'icon-success' : 'icon-error'}`}>
                  {status === 'approved' ? '✓' : '✕'}
                </div>
                <h3 className="resolved-title">Request {status.charAt(0).toUpperCase() + status.slice(1)}</h3>
                <p className="resolved-text">
                  {status === 'approved' 
                    ? 'Thank you! The mechanic has been notified and the repair is proceeding.' 
                    : 'You have rejected this request. The mechanic has been notified.'}
                </p>
                <button className="btn-outline mt-4" onClick={() => navigate('/customer/dashboard')}>Return to Dashboard</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .approval-page { min-height: 100vh; background: var(--color-surface); padding: 2rem 1rem; display: flex; align-items: flex-start; justify-content: center; }
        .flex-center { align-items: center; }
        
        .approval-card { background: #fff; width: 100%; max-width: 600px; border-radius: var(--radius-2xl); box-shadow: var(--shadow-lg); overflow: hidden; border: 1px solid var(--color-border); }
        
        .brand-header { background: #000; padding: 1.5rem; display: flex; align-items: center; justify-content: center; gap: 0.75rem; color: #fff; }
        .brand-logo { font-weight: 900; letter-spacing: -1px; font-size: 1.25rem; color: var(--color-primary); }
        .brand-text { font-weight: 600; font-size: 1.1rem; letter-spacing: 0.05em; text-transform: uppercase; }

        .approval-content { padding: 2.5rem 2rem; }
        
        .page-title { font-size: 1.5rem; font-weight: 800; color: var(--color-text-primary); margin-bottom: 0.5rem; }
        .text-center { text-align: center; }
        .text-muted { color: var(--color-text-secondary); }
        .mb-6 { margin-bottom: 1.5rem; }
        .mt-4 { margin-top: 1rem; }
        .mt-3 { margin-top: 0.75rem; }
        .text-xs { font-size: 0.75rem; }
        .text-red-500 { color: #ef4444; }

        .info-box { display: flex; gap: 1rem; background: var(--color-surface-2); padding: 1rem; border-radius: var(--radius-lg); margin-bottom: 2rem; flex-wrap: wrap; }
        .info-item { flex: 1; min-width: 120px; display: flex; flex-direction: column; }
        .info-label { font-size: 0.75rem; color: var(--color-text-muted); text-transform: uppercase; font-weight: 600; letter-spacing: 0.05em; margin-bottom: 0.25rem; }
        .info-value { font-size: 0.95rem; font-weight: 600; color: var(--color-text-primary); }

        .section-title { font-size: 1.1rem; font-weight: 700; color: var(--color-text-primary); margin-bottom: 1rem; padding-bottom: 0.5rem; border-bottom: 2px solid var(--color-surface-2); }
        
        .parts-list { display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 2rem; }
        .part-item { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem; background: #fff; border: 1px solid var(--color-border); border-radius: var(--radius-md); }
        .part-name { font-weight: 600; color: var(--color-text-primary); font-size: 0.95rem; }
        .part-qty { font-size: 0.8rem; color: var(--color-text-muted); margin-top: 0.1rem; }
        .part-price { font-weight: 700; color: var(--color-text-primary); }
        
        .parts-total { display: flex; justify-content: space-between; align-items: center; padding: 1rem; background: var(--color-surface-2); border-radius: var(--radius-md); margin-top: 0.5rem; }
        .total-label { font-weight: 700; font-size: 1rem; color: var(--color-text-primary); }
        .total-amount { font-weight: 800; font-size: 1.25rem; }

        .decision-box { background: var(--color-surface-2); padding: 2rem; border-radius: var(--radius-xl); text-align: center; border: 1px solid var(--color-border); }
        .decision-prompt { font-size: 1.1rem; font-weight: 700; color: var(--color-text-primary); margin-bottom: 1.5rem; }
        
        .action-buttons { display: flex; gap: 1rem; }
        .action-buttons button { flex: 1; padding: 0.875rem; border-radius: var(--radius-md); font-size: 1rem; font-weight: 700; cursor: pointer; transition: all var(--transition-base); border: none; }
        .btn-reject { background: #fff; color: var(--color-text-primary); border: 1px solid var(--color-border) !important; }
        .btn-reject:hover:not(:disabled) { border-color: var(--color-error) !important; color: var(--color-error); }
        .btn-approve { background: var(--color-success); color: #fff; }
        .btn-approve:hover:not(:disabled) { background: #15803d; }
        .action-buttons button:disabled { opacity: 0.6; cursor: not-allowed; }

        .btn-outline { padding: 0.5rem 1.25rem; background: none; color: var(--color-text-secondary); border: 1px solid var(--color-border); border-radius: var(--radius-md); font-size: 0.875rem; font-weight: 500; cursor: pointer; transition: all 0.2s; }
        .btn-outline:hover { border-color: var(--color-text-primary); color: var(--color-text-primary); }

        .status-resolved { display: flex; flex-direction: column; align-items: center; }
        .status-icon { width: 64px; height: 64px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 2rem; color: #fff; margin-bottom: 1rem; font-weight: bold; }
        .icon-success { background: var(--color-success); }
        .icon-error { background: var(--color-error); }
        .resolved-title { font-size: 1.25rem; font-weight: 800; color: var(--color-text-primary); margin-bottom: 0.5rem; }
        .resolved-text { color: var(--color-text-secondary); font-size: 0.95rem; }

        .error-icon { font-size: 3rem; margin-bottom: 1rem; }
        .error-title { font-size: 1.25rem; font-weight: 800; margin-bottom: 0.5rem; }
        .error-text { color: var(--color-text-secondary); }
        
        .skeleton { background: #e2e8f0; background-image: linear-gradient(90deg, #e2e8f0 0px, #f1f5f9 40px, #e2e8f0 80px); background-size: 200vw 100%; animation: shimmer 1.5s infinite linear; border:none; }
        @keyframes shimmer { to { background-position: 200vw 0; } }

        @media (max-width: 600px) {
          .action-buttons { flex-direction: column; }
          .info-box { flex-direction: column; gap: 0.5rem; }
        }
      `}</style>
    </div>
  )
}

export default PartsApprovalPage
