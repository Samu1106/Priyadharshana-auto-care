import { useState, useEffect } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import api from '../../lib/api'

// ─── Parts Approval Public Page ───────────────────────────────────────────────
// Accessed via email link: /approve-parts/:token?decision=approved|rejected
// No auth required — validated entirely by the signed JWT token

const ApprovePartsPage = () => {
  const { token } = useParams()
  const [searchParams] = useSearchParams()
  const decisionFromEmail = searchParams.get('decision') // pre-fill from email button

  // Preview state (parts info fetched from token)
  const [preview, setPreview]       = useState(null)
  const [previewLoading, setPreviewLoading] = useState(true)
  const [previewError, setPreviewError]     = useState('')

  // Decision state
  const [status, setStatus]     = useState('idle') // idle | loading | success | error | already_resolved
  const [result, setResult]     = useState(null)
  const [errorMsg, setErrorMsg] = useState('')

  // 1. On mount — always fetch parts preview so customer can see WHAT they are approving
  useEffect(() => {
    const fetchPreview = async () => {
      try {
        const res = await api.get(`/jobcards/approve-parts/${token}/preview`)
        setPreview(res.data.data)
      } catch (err) {
        setPreviewError(err.response?.data?.message || 'Unable to load request details.')
      } finally {
        setPreviewLoading(false)
      }
    }
    if (token) fetchPreview()
  }, [token])

  const handleDecision = async (chosenDecision) => {
    setStatus('loading')
    try {
      const res = await api.get(`/jobcards/approve-parts/${token}?decision=${chosenDecision}`)
      const data = res.data
      if (data.alreadyResolved) {
        setStatus('already_resolved')
        setResult(data)
      } else {
        setStatus('success')
        setResult(data)
      }
    } catch (err) {
      setStatus('error')
      setErrorMsg(err.response?.data?.message || 'Something went wrong. This link may have expired.')
    }
  }

  // Compute grand total from preview parts
  const grandTotal = (preview?.parts || []).reduce(
    (sum, p) => sum + (p.unitPrice || 0) * (p.quantity || 0),
    0
  )

  // Already resolved from the DB before user clicks anything
  const alreadyResolved = preview?.status && preview.status !== 'pending'

  return (
    <div className="ap-page">
      {/* Brand header */}
      <div className="ap-brand">
        <div className="ap-logo">
          <svg width="38" height="38" viewBox="0 0 32 32" fill="none">
            <rect width="32" height="32" rx="8" fill="#DC2626"/>
            <path d="M8 22L12 10H20L24 22H20L19 19H13L12 22H8ZM14 16H18L16 11L14 16Z" fill="white"/>
          </svg>
        </div>
        <div>
          <h1 className="ap-brand-name">Priyadharshana Auto Care</h1>
          <p className="ap-brand-sub">Vehicle Service Management</p>
        </div>
      </div>

      <div className="ap-card">

        {/* ── Preview loading ── */}
        {previewLoading && (
          <div className="ap-state">
            <div className="ap-spinner" />
            <p style={{ color: '#94a3b8' }}>Loading request details…</p>
          </div>
        )}

        {/* ── Preview error (invalid/expired token) ── */}
        {!previewLoading && previewError && (
          <div className="ap-state">
            <div className="ap-result-icon">⚠️</div>
            <h2 className="ap-title">Link Expired or Invalid</h2>
            <p className="ap-desc">{previewError}</p>
            <div className="ap-notice">
              <p>Parts approval links are valid for 48 hours. If you believe this is an error, please contact the workshop directly.</p>
            </div>
          </div>
        )}

        {/* ── Already resolved in DB before clicking ── */}
        {!previewLoading && !previewError && alreadyResolved && (
          <div className="ap-state">
            <div className="ap-result-icon">ℹ️</div>
            <h2 className="ap-title">Already Responded</h2>
            <p className="ap-desc">
              This parts approval request has already been <strong>{preview.status}</strong>.
              No further action is needed from you.
            </p>
          </div>
        )}

        {/* ── Main flow (pending + preview loaded) ── */}
        {!previewLoading && !previewError && !alreadyResolved && status === 'idle' && (
          <>
            {/* Page icon & title */}
            <div className="ap-icon">⚙️</div>
            <h2 className="ap-title">Parts Approval Required</h2>
            <p className="ap-desc">
              Your mechanic has identified parts needed to complete your&nbsp;
              <strong>{preview?.vehicle || 'vehicle'}</strong>'s repair.
              Please review the list below and approve or reject this request.
            </p>

            {/* Vehicle pill */}
            {preview?.registrationNumber && (
              <div className="ap-vehicle-pill">
                🚗 &nbsp;{preview.vehicle} &nbsp;·&nbsp; {preview.registrationNumber}
              </div>
            )}

            {/* Parts table */}
            {preview?.parts?.length > 0 && (
              <div className="ap-parts-wrap">
                <table className="ap-table">
                  <thead>
                    <tr>
                      <th className="ap-th ap-th--left">Part</th>
                      <th className="ap-th ap-th--center">Qty</th>
                      <th className="ap-th ap-th--right">Unit (LKR)</th>
                      <th className="ap-th ap-th--right">Total (LKR)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.parts.map((p, i) => (
                      <tr key={i} className="ap-tr">
                        <td className="ap-td ap-td--name">{p.name}</td>
                        <td className="ap-td ap-td--center">{p.quantity}</td>
                        <td className="ap-td ap-td--number">
                          {Number(p.unitPrice).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="ap-td ap-td--number">
                          {(Number(p.unitPrice) * Number(p.quantity)).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="ap-tfoot-row">
                      <td colSpan="3" className="ap-tfoot-label">Total</td>
                      <td className="ap-tfoot-amount">
                        LKR&nbsp;{grandTotal.toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {/* Security notice */}
            <div className="ap-notice">
              <p>🔒 This link is uniquely tied to your repair job and expires in 48 hours. Once you respond, the link cannot be used again.</p>
            </div>

            {/* Confirm UI when email link had pre-selected decision */}
            {decisionFromEmail ? (
              <div className="ap-confirm">
                <p className="ap-confirm-text">
                  You are about to&nbsp;
                  <strong style={{ color: decisionFromEmail === 'approved' ? '#16a34a' : '#DC2626' }}>
                    {decisionFromEmail === 'approved' ? 'APPROVE' : 'REJECT'}
                  </strong>
                  &nbsp;this parts request. Please confirm below.
                </p>
                <div className="ap-actions">
                  <button
                    className={`ap-btn ${decisionFromEmail === 'approved' ? 'btn-approve' : 'btn-reject'}`}
                    onClick={() => handleDecision(decisionFromEmail)}
                  >
                    {decisionFromEmail === 'approved' ? '✓ Confirm Approval' : '✕ Confirm Rejection'}
                  </button>
                  <button
                    className="ap-btn btn-secondary"
                    onClick={() => handleDecision(decisionFromEmail === 'approved' ? 'rejected' : 'approved')}
                  >
                    {decisionFromEmail === 'approved' ? 'No, Reject Instead' : 'No, Approve Instead'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="ap-actions">
                <button className="ap-btn btn-approve" onClick={() => handleDecision('approved')}>
                  ✓ Approve Parts
                </button>
                <button className="ap-btn btn-reject" onClick={() => handleDecision('rejected')}>
                  ✕ Reject Parts
                </button>
              </div>
            )}
          </>
        )}

        {/* ── Loading (submitting decision) ── */}
        {status === 'loading' && (
          <div className="ap-state">
            <div className="ap-spinner" />
            <p style={{ color: '#94a3b8' }}>Processing your response…</p>
          </div>
        )}

        {/* ── Success ── */}
        {status === 'success' && result && (
          <div className="ap-state">
            <div className={`ap-result-icon`}>
              {result.decision === 'approved' ? '✅' : '❌'}
            </div>
            <h2 className="ap-title">
              {result.decision === 'approved' ? 'Parts Approved!' : 'Parts Rejected'}
            </h2>
            <p className="ap-desc">{result.message}</p>

            {result.jobCard && (
              <div className="ap-vehicle-card">
                <div className="ap-vehicle-row">
                  <span className="ap-vehicle-label">Vehicle</span>
                  <span className="ap-vehicle-val">{result.jobCard.vehicle}</span>
                </div>
                <div className="ap-vehicle-row">
                  <span className="ap-vehicle-label">Registration</span>
                  <span className="ap-vehicle-val">{result.jobCard.registrationNumber}</span>
                </div>
                <div className="ap-vehicle-row">
                  <span className="ap-vehicle-label">Current Stage</span>
                  <span className="ap-vehicle-val" style={{ color: '#2563eb', fontWeight: 700 }}>
                    {result.jobCard.currentStage}
                  </span>
                </div>
              </div>
            )}

            {result.decision === 'approved' ? (
              <div className="ap-success-note">
                <p>🔧 Your mechanic has been notified and will commence the repair immediately. You will receive another notification when your vehicle is ready for pickup.</p>
              </div>
            ) : (
              <div className="ap-reject-note">
                <p>📞 The workshop has been notified of your decision. A team member will contact you shortly to discuss alternatives.</p>
              </div>
            )}
          </div>
        )}

        {/* ── Already resolved (clicked after first submission) ── */}
        {status === 'already_resolved' && result && (
          <div className="ap-state">
            <div className="ap-result-icon">ℹ️</div>
            <h2 className="ap-title">Already Responded</h2>
            <p className="ap-desc">{result.message}</p>
            <div className="ap-notice">
              <p>This parts approval request has already been {result.currentStatus}. No further action is needed from you.</p>
            </div>
          </div>
        )}

        {/* ── Error (expired/invalid token at submit time) ── */}
        {status === 'error' && (
          <div className="ap-state">
            <div className="ap-result-icon">⚠️</div>
            <h2 className="ap-title">Link Expired or Invalid</h2>
            <p className="ap-desc">{errorMsg}</p>
            <div className="ap-notice">
              <p>Parts approval links are valid for 48 hours. If you believe this is an error, please contact the workshop directly.</p>
            </div>
          </div>
        )}

      </div>

      {/* Footer */}
      <p className="ap-footer">
        © {new Date().getFullYear()} Priyadharshana Auto Care · Vehicle Service Management System
      </p>

      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .ap-page {
          min-height: 100vh;
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 2rem 1.5rem;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        }
        .ap-brand {
          display: flex;
          align-items: center;
          gap: 0.875rem;
          margin-bottom: 1.75rem;
        }
        .ap-logo { flex-shrink: 0; }
        .ap-brand-name {
          font-size: 1.125rem;
          font-weight: 700;
          color: #ffffff;
          line-height: 1.2;
        }
        .ap-brand-sub {
          font-size: 0.75rem;
          color: #94a3b8;
          font-weight: 400;
          margin-top: 0.125rem;
        }
        .ap-card {
          background: rgba(255, 255, 255, 0.05);
          backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 20px;
          padding: 2.25rem 2rem;
          max-width: 560px;
          width: 100%;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
          text-align: center;
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }
        .ap-icon { font-size: 3rem; }
        .ap-title {
          font-size: 1.5rem;
          font-weight: 800;
          color: #ffffff;
          line-height: 1.2;
        }
        .ap-desc {
          color: #94a3b8;
          font-size: 0.9375rem;
          line-height: 1.6;
        }
        .ap-vehicle-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          background: rgba(255,255,255,0.07);
          border: 1px solid rgba(255,255,255,0.12);
          border-radius: 999px;
          padding: 0.4rem 1rem;
          font-size: 0.875rem;
          font-weight: 600;
          color: #e2e8f0;
          margin: 0 auto;
        }

        /* Parts table */
        .ap-parts-wrap {
          border: 1px solid rgba(255,255,255,0.1);
          border-radius: 12px;
          overflow: hidden;
          text-align: left;
        }
        .ap-table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; }
        .ap-th {
          padding: 0.5rem 0.875rem;
          font-size: 0.6875rem; font-weight: 700;
          color: #64748b;
          text-transform: uppercase; letter-spacing: 0.06em;
          background: rgba(255,255,255,0.04);
          border-bottom: 1px solid rgba(255,255,255,0.08);
        }
        .ap-th--left   { text-align: left; }
        .ap-th--center { text-align: center; }
        .ap-th--right  { text-align: right; }
        .ap-tr:not(:last-child) .ap-td { border-bottom: 1px solid rgba(255,255,255,0.05); }
        .ap-td {
          padding: 0.5625rem 0.875rem;
          color: #e2e8f0;
          font-size: 0.8125rem;
          vertical-align: middle;
        }
        .ap-td--name   { text-align: left; font-weight: 500; }
        .ap-td--center { text-align: center; color: #94a3b8; }
        .ap-td--number { text-align: right; font-variant-numeric: tabular-nums; }
        .ap-tfoot-row { background: rgba(255,255,255,0.06); border-top: 2px solid rgba(255,255,255,0.1); }
        .ap-tfoot-label {
          padding: 0.625rem 0.875rem;
          font-size: 0.8125rem; font-weight: 700;
          color: #94a3b8; text-align: left;
        }
        .ap-tfoot-amount {
          padding: 0.625rem 0.875rem;
          font-size: 0.9rem; font-weight: 800;
          color: #ffffff; text-align: right;
          font-variant-numeric: tabular-nums;
        }

        .ap-notice {
          background: rgba(251, 191, 36, 0.08);
          border: 1px solid rgba(251, 191, 36, 0.25);
          border-radius: 12px;
          padding: 0.875rem 1rem;
        }
        .ap-notice p {
          color: #fbbf24;
          font-size: 0.8125rem;
          line-height: 1.5;
        }
        .ap-confirm { }
        .ap-confirm-text {
          color: #e2e8f0;
          font-size: 1rem;
          line-height: 1.5;
        }
        .ap-actions {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .ap-btn {
          width: 100%;
          padding: 0.875rem 1.5rem;
          border: none;
          border-radius: 10px;
          font-size: 1rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.2s ease;
          font-family: inherit;
        }
        .ap-btn:disabled { opacity: 0.6; cursor: not-allowed; }
        .btn-approve {
          background: #16a34a;
          color: white;
          box-shadow: 0 4px 14px rgba(22, 163, 74, 0.4);
        }
        .btn-approve:hover:not(:disabled) {
          background: #15803d;
          transform: translateY(-1px);
          box-shadow: 0 6px 20px rgba(22, 163, 74, 0.5);
        }
        .btn-reject {
          background: #DC2626;
          color: white;
          box-shadow: 0 4px 14px rgba(220, 38, 38, 0.4);
        }
        .btn-reject:hover:not(:disabled) {
          background: #b91c1c;
          transform: translateY(-1px);
          box-shadow: 0 6px 20px rgba(220, 38, 38, 0.5);
        }
        .btn-secondary {
          background: rgba(255, 255, 255, 0.06);
          color: #94a3b8;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }
        .btn-secondary:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.1);
          color: #e2e8f0;
        }
        .ap-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1rem;
        }
        .ap-result-icon { font-size: 4rem; }
        .ap-spinner {
          width: 48px; height: 48px;
          border: 4px solid rgba(255,255,255,0.1);
          border-top-color: #DC2626;
          border-radius: 50%;
          animation: ap-spin 0.8s linear infinite;
        }
        @keyframes ap-spin { to { transform: rotate(360deg); } }
        .ap-vehicle-card {
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 12px;
          padding: 1.25rem;
          width: 100%;
          text-align: left;
        }
        .ap-vehicle-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0.5rem 0;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
          font-size: 0.875rem;
          gap: 1rem;
        }
        .ap-vehicle-row:last-child { border-bottom: none; }
        .ap-vehicle-label { color: #64748b; font-weight: 500; }
        .ap-vehicle-val { color: #e2e8f0; font-weight: 600; text-align: right; }
        .ap-success-note {
          background: rgba(22, 163, 74, 0.1);
          border: 1px solid rgba(22, 163, 74, 0.25);
          border-radius: 12px;
          padding: 1rem;
          width: 100%;
        }
        .ap-success-note p { color: #86efac; font-size: 0.875rem; line-height: 1.6; }
        .ap-reject-note {
          background: rgba(220, 38, 38, 0.1);
          border: 1px solid rgba(220, 38, 38, 0.25);
          border-radius: 12px;
          padding: 1rem;
          width: 100%;
        }
        .ap-reject-note p { color: #fca5a5; font-size: 0.875rem; line-height: 1.6; }
        .ap-footer {
          margin-top: 2rem;
          color: rgba(255, 255, 255, 0.2);
          font-size: 0.75rem;
          text-align: center;
          font-family: inherit;
        }
      `}</style>
    </div>
  )
}

export default ApprovePartsPage
