import { useState } from 'react'
import { toast } from 'sonner'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../lib/api'

// ─── Parts Request Panel ───────────────────────────────────────────────────────
// Embedded in MechanicJobCardDetail and OwnerJobCardDetail
//
// Props:
//   jobCardId       – the job card's _id
//   partsApproval   – jobCard.partsApproval object
//   inventoryItems  – array of inventory items (for mechanic form only)
//   viewerRole      – 'mechanic' | 'owner'  (controls what actions are available)

const EMPTY_PART = { inventoryItemId: '', name: '', quantity: 1, unitPrice: 0 }

// ── Shared styles ──────────────────────────────────────────────────────────────
const PANEL_STYLES = `
  .parts-panel {
    background: white;
    border-radius: var(--radius-xl);
    padding: 1.5rem;
    border: 1px solid var(--color-border);
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
  }
  .parts-panel--card {
    background: #ffffff;
    border-radius: 0.75rem;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 4px 0 rgba(15,23,42,0.07);
    padding: 1.25rem 1.375rem;
    gap: 1rem;
  }

  .parts-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; border-bottom: 1px solid var(--color-border); padding-bottom: 0.75rem; }
  .parts-panel-head-left { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
  .parts-panel-head-right { display: flex; align-items: center; justify-content: flex-end; gap: 0.75rem; flex-wrap: wrap; }
  .parts-panel-title { font-size: 1.05rem; font-weight: 800; color: var(--color-text-primary); margin: 0; letter-spacing: -0.01em; display: flex; align-items: center; gap: 0.375rem; }

  .parts-status-pill {
    display: inline-flex; align-items: center;
    font-size: 0.72rem; font-weight: 600; letter-spacing: 0.01em;
    padding: 0.3rem 0.75rem;
    border-radius: 999px;
    white-space: nowrap;
  }
  .parts-status-pill--pending  { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
  .parts-status-pill--approved { background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; }
  .parts-status-pill--rejected { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }

  .parts-list-summary {
    border: 1px solid #e2e8f0;
    border-radius: 0.5rem;
    overflow-x: auto;
  }
  .parts-table { width: 100%; border-collapse: collapse; font-size: 0.8125rem; }
  .parts-th {
    padding: 0.5rem 0.4rem;
    font-size: 0.6875rem; font-weight: 700;
    color: #94a3b8;
    text-transform: uppercase; letter-spacing: 0.06em;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
  }
  .parts-th--left   { text-align: left; }
  .parts-th--center { text-align: center; }
  .parts-th--right  { text-align: right; }
  .parts-tr:not(:last-child) .parts-td { border-bottom: 1px solid #f1f5f9; }
  .parts-td {
    padding: 0.5rem 0.4rem;
    color: var(--color-text-primary);
    font-size: 0.8125rem;
    vertical-align: middle;
  }
  .parts-td--name   { text-align: left; font-weight: 500; }
  .parts-td--center { text-align: center; color: #64748b; }
  .parts-td--number { text-align: right; font-variant-numeric: tabular-nums; color: #1e293b; }
  .parts-tfoot-row { background: #f8fafc; border-top: 2px solid #e2e8f0; }
  .parts-tfoot-label {
    padding: 0.625rem 0.4rem;
    font-size: 0.8125rem; font-weight: 700;
    color: #475569; text-align: left;
  }
  .parts-tfoot-amount {
    padding: 0.625rem 0.5rem;
    font-size: 0.9rem; font-weight: 800;
    color: #0f172a; text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .parts-meta-footer { display: flex; flex-direction: column; gap: 0.2rem; margin-top: 0.5rem; }
  .parts-meta-text { font-size: 0.72rem; color: #94a3b8; margin: 0; letter-spacing: 0.01em; }

  /* Owner override actions (approve/reject from dashboard) */
  .parts-owner-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
    margin-top: 0.75rem;
  }
  .parts-owner-approve-btn {
    width: 100%;
    padding: 0.75rem 1rem;
    background: #16a34a;
    color: white;
    border: none;
    border-radius: var(--radius-md);
    font-size: 0.875rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s ease;
    font-family: inherit;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
  }
  .parts-owner-approve-btn:hover:not(:disabled) { background: #15803d; transform: translateY(-1px); }
  .parts-owner-approve-btn:disabled { opacity: 0.6; cursor: not-allowed; }
  
  .parts-owner-reject-btn {
    width: 100%;
    padding: 0.75rem 1rem;
    background: #DC2626;
    color: white;
    border: none;
    border-radius: var(--radius-md);
    font-size: 0.875rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s ease;
    font-family: inherit;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
  }
  .parts-owner-reject-btn:hover:not(:disabled) { background: #b91c1c; transform: translateY(-1px); }
  .parts-owner-reject-btn:disabled { opacity: 0.6; cursor: not-allowed; }
  .parts-owner-note {
    font-size: 0.75rem;
    color: var(--color-text-secondary);
    margin: 0;
    line-height: 1.5;
    padding: 0.5rem 0.75rem;
    background: #f8fafc;
    border-radius: var(--radius-md);
    border: 1px solid var(--color-border);
  }

  /* Mechanic-specific misc */
  .parts-retry-btn, .parts-cancel-btn {
    font-size: 0.8125rem; font-weight: 600; padding: 0.4rem 0.875rem;
    border: 1px solid var(--color-border); background: white;
    border-radius: var(--radius-md); cursor: pointer; color: var(--color-text-secondary);
    transition: all 0.15s ease;
  }
  .parts-retry-btn:hover, .parts-cancel-btn:hover { background: var(--color-surface-2); }
  
  .parts-cancel-pending-btn {
    font-size: 0.8125rem; font-weight: 600;
    padding: 0.4rem 0.875rem;
    border: 1px solid #fca5a5; background: #fff5f5;
    border-radius: var(--radius-md); cursor: pointer; color: #DC2626;
    transition: all 0.15s ease;
    display: flex; align-items: center; gap: 0.375rem;
  }
  .parts-cancel-pending-btn:hover { background: #fee2e2; border-color: #f87171; }
  .parts-cancel-pending-btn:disabled { opacity: 0.6; cursor: not-allowed; }
  .parts-intro { display: flex; flex-direction: column; gap: 0.75rem; }
  .parts-intro-text { font-size: 0.875rem; color: var(--color-text-secondary); line-height: 1.5; margin: 0; }
  .parts-start-btn {
    align-self: flex-start; padding: 0.625rem 1.25rem;
    background: var(--color-primary); color: white;
    border: none; border-radius: var(--radius-md);
    font-size: 0.875rem; font-weight: 700; cursor: pointer;
    transition: all 0.2s ease;
  }
  .parts-start-btn:hover { background: var(--color-primary-hover); transform: translateY(-1px); }
  .parts-rows { display: flex; flex-direction: column; gap: 0.75rem; }
  .parts-row {
    background: #f8fafc; border: 1px solid var(--color-border);
    border-radius: var(--radius-lg); padding: 1rem;
    display: flex; flex-direction: column; gap: 0.625rem;
  }
  .parts-row-header { display: flex; align-items: center; justify-content: space-between; }
  .parts-row-num { font-size: 0.75rem; font-weight: 700; color: var(--color-text-secondary); text-transform: uppercase; letter-spacing: 0.05em; }
  .parts-remove-btn { background: none; border: none; cursor: pointer; color: var(--color-text-secondary); font-size: 0.875rem; padding: 0.125rem 0.25rem; border-radius: var(--radius-sm); transition: color 0.15s; }
  .parts-remove-btn:hover { color: var(--color-primary); }
  .parts-field { display: flex; flex-direction: column; gap: 0.25rem; }
  .parts-field-row { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  .parts-field-row > div:nth-child(1) { flex: 1 1 150px; min-width: 0; }
  .parts-field-row > div:nth-child(2) { flex: 1 1 60px; min-width: 0; }
  .parts-field-row > div:nth-child(3) { flex: 1 1 80px; min-width: 0; }
  .parts-field-flex { flex: 1; }
  .parts-label { font-size: 0.7rem; font-weight: 600; color: var(--color-text-secondary); text-transform: uppercase; letter-spacing: 0.04em; }
  .parts-input, .parts-select {
    padding: 0.5rem 0.625rem; border: 1px solid var(--color-border);
    border-radius: var(--radius-md); font-size: 0.875rem;
    color: var(--color-text-primary); background: white;
    font-family: inherit;
  }
  .parts-input:focus, .parts-select:focus { outline: none; border-color: var(--color-primary); }
  .parts-subtotal { font-size: 0.75rem; color: var(--color-text-secondary); font-weight: 600; margin: 0; text-align: right; }
  .parts-add-btn {
    align-self: flex-start; padding: 0.5rem 1rem;
    background: transparent; border: 1px dashed var(--color-primary);
    color: var(--color-primary); border-radius: var(--radius-md);
    font-size: 0.875rem; font-weight: 600; cursor: pointer;
    transition: all 0.15s ease;
  }
  .parts-add-btn:hover { background: #fef2f2; }
  .parts-total-row {
    display: flex; justify-content: space-between; align-items: center;
    padding: 0.75rem 1rem; background: #f8fafc;
    border: 1px solid var(--color-border); border-radius: var(--radius-md);
  }
  .parts-total-label { font-size: 0.875rem; font-weight: 700; color: var(--color-text-secondary); }
  .parts-total-val { font-size: 1.125rem; font-weight: 800; color: var(--color-text-primary); }
  .parts-submit-btn {
    padding: 0.875rem; background: var(--color-primary); color: white;
    border: none; border-radius: var(--radius-md);
    font-size: 0.9375rem; font-weight: 700; cursor: pointer;
    transition: all 0.2s ease; font-family: inherit;
  }
  .parts-submit-btn:hover:not(:disabled) { background: var(--color-primary-hover); transform: translateY(-1px); }
  .parts-submit-btn:disabled { opacity: 0.6; cursor: not-allowed; }
  .parts-submit-note { font-size: 0.75rem; color: var(--color-text-secondary); line-height: 1.5; margin: 0; }

  /* Custom Confirm Modal */
  .parts-modal-overlay {
    position: fixed; top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(15, 23, 42, 0.6); z-index: 9999;
    display: flex; align-items: center; justify-content: center;
    backdrop-filter: blur(2px);
  }
  .parts-modal-content {
    background: white; border-radius: var(--radius-xl);
    padding: 1.5rem; width: 90%; max-width: 400px;
    box-shadow: 0 10px 25px -5px rgba(0,0,0,0.1);
  }
  .parts-modal-content h4 { margin: 0 0 0.75rem; font-size: 1.125rem; font-weight: 700; color: var(--color-text-primary); }
  .parts-modal-content p { margin: 0 0 1.5rem; font-size: 0.875rem; color: var(--color-text-secondary); line-height: 1.5; }
  .parts-modal-actions { display: flex; justify-content: flex-end; gap: 0.75rem; }
  .parts-modal-btn-cancel {
    padding: 0.5rem 1rem; background: #f1f5f9; color: #475569;
    border: none; border-radius: var(--radius-md); font-weight: 600; cursor: pointer; transition: 0.2s;
  }
  .parts-modal-btn-cancel:hover { background: #e2e8f0; }
  .parts-modal-btn-confirm {
    padding: 0.5rem 1rem; background: var(--color-primary); color: white;
    border: none; border-radius: var(--radius-md); font-weight: 600; cursor: pointer; transition: 0.2s;
  }
  .parts-modal-btn-confirm:hover { background: var(--color-primary-hover); }
`

const PartsRequestPanel = ({
  jobCardId,
  partsApproval = {},
  inventoryItems = [],
  viewerRole = 'mechanic', // 'mechanic' | 'owner'
  onSuccess,
}) => {
  const qc = useQueryClient()
  const [parts, setParts]       = useState([{ ...EMPTY_PART }])
  const [showForm, setShowForm] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, message: '', action: null })

  const isPending  = partsApproval.status === 'pending'
  const isApproved = partsApproval.status === 'approved'
  const isRejected = partsApproval.status === 'rejected'
  const hasRequest = isPending || isApproved || isRejected

  // ── Mutation: submit new request (mechanic only) ───────────────────────────
  const { mutate: submitRequest, isPending: isSubmitting } = useMutation({
    mutationFn: () => api.patch(`/jobcards/${jobCardId}/parts-request`, { parts }),
    onSuccess: () => {
      toast.success('🔧 Parts approval request sent to customer!')
      qc.invalidateQueries({ queryKey: ['jobcard', jobCardId] })
      qc.invalidateQueries({ queryKey: ['jobcards'] })
      setShowForm(false)
      setParts([{ ...EMPTY_PART }])
      if (onSuccess) onSuccess()
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to send request'),
  })

  // ── Mutation: owner override approve/reject ────────────────────────────────
  const { mutate: ownerDecide, isPending: isOwnerDeciding } = useMutation({
    mutationFn: ({ decision }) =>
      api.patch(`/jobcards/${jobCardId}/approve-parts`, { decision }),
    onSuccess: (res, { decision }) => {
      toast.success(decision === 'approved' ? '✅ Parts approved!' : '❌ Parts rejected')
      qc.invalidateQueries({ queryKey: ['jobcard', jobCardId] })
      qc.invalidateQueries({ queryKey: ['jobcards'] })
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to process decision'),
  })

  // ── Mutation: cancel pending request (mechanic) ───────────────────────────
  const { mutate: cancelRequest, isPending: isCancelling } = useMutation({
    mutationFn: () => api.delete(`/jobcards/${jobCardId}/parts-request`),
    onSuccess: () => {
      toast.success('Parts request cancelled. You can now send a new one.')
      qc.invalidateQueries({ queryKey: ['jobcard', jobCardId] })
      qc.invalidateQueries({ queryKey: ['jobcards'] })
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to cancel request'),
  })

  const addPart    = () => setParts((p) => [...p, { ...EMPTY_PART }])
  const removePart = (idx) => { if (parts.length > 1) setParts((p) => p.filter((_, i) => i !== idx)) }

  const updatePart = (idx, field, value) => {
    setParts((prev) => {
      const next = [...prev]
      next[idx] = { ...next[idx], [field]: value }
      if (field === 'inventoryItemId' && value) {
        const item = inventoryItems.find((i) => i._id === value)
        if (item) {
          next[idx].name      = item.partName
          next[idx].unitPrice = item.sellingPrice || item.unitPrice || 0
        }
      }
      return next
    })
  }

  const totalCost = parts.reduce((sum, p) => sum + (Number(p.unitPrice) || 0) * (Number(p.quantity) || 0), 0)

  const handleSubmit = () => {
    const invalid = parts.find((p) => !p.name.trim() || p.quantity < 1 || p.unitPrice < 0)
    if (invalid) return toast.error('Please fill in all part details correctly')
    submitRequest()
  }

  const handleOwnerDecide = (decision) => {
    const msg = decision === 'rejected' 
      ? 'Are you sure you want to REJECT this parts request?'
      : 'Confirm: Approve these parts on behalf of the customer?';

    setConfirmDialog({
      isOpen: true,
      message: msg,
      action: () => ownerDecide({ decision })
    })
  }

  // ─── Grand total from existing approval parts ──────────────────────────────
  const grandTotal = (partsApproval.parts || []).reduce(
    (s, p) => s + (p.unitPrice || 0) * (p.quantity || 0),
    0
  )

  // ═══════════════════════════════════════════════════════════════════════════
  // STATUS VIEW — shows when a request already exists (pending / approved / rejected)
  // ═══════════════════════════════════════════════════════════════════════════
  if (hasRequest && !showForm) {
    return (
      <div className="parts-panel parts-panel--card">
        <style>{PANEL_STYLES}</style>

        {/* Header */}
        <div className="parts-panel-head">
          <div className="parts-panel-head-left">
            <h3 className="parts-panel-title">⚙️ Parts Approval</h3>
            <span className={`parts-status-pill parts-status-pill--${partsApproval.status}`}>
              {isPending  && '⏳ Awaiting Customer Response'}
              {isApproved && '✅ Approved'}
              {isRejected && '❌ Rejected'}
            </span>
          </div>
          <div className="parts-panel-head-right">
            {/* Mechanic or Owner: can resend if rejected */}
            {isRejected && (
              <button className="parts-retry-btn" onClick={() => setShowForm(true)}>
                New Request
              </button>
            )}
            {/* Mechanic or Owner: cancel pending request button */}
            {isPending && (
              <button
                className="parts-cancel-pending-btn"
                onClick={() => {
                  setConfirmDialog({
                    isOpen: true,
                    message: 'Cancel this parts request? The customer email link will be invalidated and you can send a new one.',
                    action: () => cancelRequest()
                  })
                }}
                disabled={isCancelling}
              >
                {isCancelling ? 'Cancelling…' : '✕ Cancel Request'}
              </button>
            )}
          </div>
        </div>

        {/* Parts table */}
        {partsApproval.parts?.length > 0 && (
          <div className="parts-list-summary">
            <table className="parts-table">
              <thead>
                <tr>
                  <th className="parts-th parts-th--left">Part</th>
                  <th className="parts-th parts-th--center">Qty</th>
                  <th className="parts-th parts-th--right">Unit (LKR)</th>
                  <th className="parts-th parts-th--right">Total (LKR)</th>
                </tr>
              </thead>
              <tbody>
                {partsApproval.parts.map((p, i) => (
                  <tr key={i} className="parts-tr">
                    <td className="parts-td parts-td--name">{p.name}</td>
                    <td className="parts-td parts-td--center">{p.quantity}</td>
                    <td className="parts-td parts-td--number">
                      {Number(p.unitPrice).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="parts-td parts-td--number">
                      {(Number(p.unitPrice) * Number(p.quantity)).toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="parts-tfoot-row">
                  <td colSpan="3" className="parts-tfoot-label">Total</td>
                  <td className="parts-tfoot-amount">
                    LKR&nbsp;{grandTotal.toLocaleString('en-LK', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Owner: override approve/reject buttons (only when pending) */}
        {viewerRole === 'owner' && isPending && (
          <>
            <p className="parts-owner-note">
              📋 The customer has been notified via email. You may also approve or reject this request on their behalf from here.
            </p>
            <div className="parts-owner-actions">
              <button
                className="parts-owner-approve-btn"
                onClick={() => handleOwnerDecide('approved')}
                disabled={isOwnerDeciding}
              >
                {isOwnerDeciding ? 'Processing…' : '✓ Approve on Behalf'}
              </button>
              <button
                className="parts-owner-reject-btn"
                onClick={() => handleOwnerDecide('rejected')}
                disabled={isOwnerDeciding}
              >
                {isOwnerDeciding ? 'Processing…' : '✕ Reject'}
              </button>
            </div>
          </>
        )}

        {/* Owner: resend option if rejected */}
        {viewerRole === 'owner' && isRejected && (
          <p className="parts-owner-note">
            ❌ Customer rejected this request. The mechanic can send a revised request.
          </p>
        )}

        {/* Footer timestamps */}
        <div className="parts-meta-footer">
          {partsApproval.requestedAt && (
            <span className="parts-meta-text">
              Requested:&nbsp;
              {new Date(partsApproval.requestedAt).toLocaleString('en-LK', {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
              })}
            </span>
          )}
          {partsApproval.respondedAt && (
            <span className="parts-meta-text">
              Responded:&nbsp;
              {new Date(partsApproval.respondedAt).toLocaleString('en-LK', {
                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
              })}
            </span>
          )}
        </div>

        {/* Custom Confirm Modal */}
        {confirmDialog.isOpen && (
          <div className="parts-modal-overlay">
            <div className="parts-modal-content">
              <h4>Confirm Action</h4>
              <p>{confirmDialog.message}</p>
              <div className="parts-modal-actions">
                <button 
                  className="parts-modal-btn-cancel" 
                  onClick={() => setConfirmDialog({ isOpen: false, message: '', action: null })}
                >
                  Cancel
                </button>
                <button 
                  className="parts-modal-btn-confirm" 
                  onClick={() => {
                    if (confirmDialog.action) confirmDialog.action();
                    setConfirmDialog({ isOpen: false, message: '', action: null });
                  }}
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FORM VIEW — build parts list and submit (for both mechanic and owner)
  // ═══════════════════════════════════════════════════════════════════════════

  // ═══════════════════════════════════════════════════════════════════════════
  // MECHANIC FORM VIEW — build parts list and submit
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="parts-panel">
      <style>{PANEL_STYLES}</style>

      <div className="parts-panel-head">
        <h3 className="parts-panel-title">⚙️ Request Parts Approval</h3>
        {showForm && (
          <button className="parts-cancel-btn" onClick={() => { setShowForm(false); setParts([{ ...EMPTY_PART }]) }}>
            Cancel
          </button>
        )}
      </div>

      {!showForm ? (
        <div className="parts-intro">
          <p className="parts-intro-text">
            If you need customer approval to purchase parts, use this panel to build the parts list and send an approval email.
          </p>
          <button className="parts-start-btn" onClick={() => setShowForm(true)}>
            + Start Parts Request
          </button>
        </div>
      ) : (
        <>
          {/* Parts rows */}
          <div className="parts-rows">
            {parts.map((part, idx) => (
              <div key={idx} className="parts-row">
                <div className="parts-row-header">
                  <span className="parts-row-num">Part {idx + 1}</span>
                  {parts.length > 1 && (
                    <button className="parts-remove-btn" onClick={() => removePart(idx)} title="Remove">✕</button>
                  )}
                </div>

                {inventoryItems.length > 0 && (
                  <div className="parts-field">
                    <label className="parts-label">From Inventory (optional)</label>
                    <select
                      className="parts-select"
                      value={part.inventoryItemId}
                      onChange={(e) => updatePart(idx, 'inventoryItemId', e.target.value)}
                    >
                      <option value="">— Select from inventory —</option>
                      {inventoryItems.map((item) => (
                        <option key={item._id} value={item._id}>
                          {item.partName} (Stock: {item.currentStock}) — LKR {item.sellingPrice?.toLocaleString()}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="parts-field-row">
                  <div className="parts-field parts-field-flex">
                    <label className="parts-label">Part Name *</label>
                    <input
                      type="text"
                      className="parts-input"
                      placeholder="e.g. Air Filter"
                      value={part.name}
                      onChange={(e) => updatePart(idx, 'name', e.target.value)}
                    />
                  </div>
                  <div className="parts-field">
                    <label className="parts-label">Qty *</label>
                    <input
                      type="number"
                      className="parts-input"
                      min="1"
                      value={part.quantity}
                      onChange={(e) => updatePart(idx, 'quantity', parseInt(e.target.value) || 1)}
                    />
                  </div>
                  <div className="parts-field">
                    <label className="parts-label">Price (LKR) *</label>
                    <input
                      type="number"
                      className="parts-input"
                      min="0"
                      step="50"
                      value={part.unitPrice}
                      onChange={(e) => updatePart(idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                </div>

                <p className="parts-subtotal">
                  Subtotal: LKR {((part.unitPrice || 0) * (part.quantity || 0)).toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          <button className="parts-add-btn" onClick={addPart}>+ Add Another Part</button>

          <div className="parts-total-row">
            <span className="parts-total-label">Total Cost</span>
            <span className="parts-total-val">LKR {totalCost.toLocaleString()}</span>
          </div>

          <button
            className="parts-submit-btn"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Sending…' : '📧 Send Approval Email to Customer'}
          </button>
          <p className="parts-submit-note">
            The customer will receive a branded email with Approve/Reject buttons and full parts breakdown. This will also advance the milestone to "Awaiting Parts Approval".
          </p>
        </>
      )}
    </div>
  )
}

export default PartsRequestPanel
