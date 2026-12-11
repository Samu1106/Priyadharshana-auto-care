import { useState } from 'react'
import { useGenerateInvoice } from '../../services/invoiceService'
import { toast } from 'sonner'

const GenerateInvoiceModal = ({ jobCard, onClose, onGenerated }) => {
  const { mutate: generateInvoice, isPending } = useGenerateInvoice()

  // Base setup
  const parts = jobCard.partsApproval?.status === 'approved' ? jobCard.partsApproval.parts : []
  const partsTotal = parts.reduce((sum, p) => sum + (p.quantity * p.unitPrice), 0)

  // Form state
  const [labourCharge, setLabourCharge] = useState('')
  const [additionalFees, setAdditionalFees] = useState('')
  const [discount, setDiscount] = useState('')

  // Live calculation
  const numLabour = Number(labourCharge) || 0
  const numFees = Number(additionalFees) || 0
  const numDiscount = Number(discount) || 0
  const grandTotal = Math.max(0, numLabour + partsTotal + numFees - numDiscount)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (numLabour < 0 || numFees < 0 || numDiscount < 0) {
      toast.error("Values cannot be negative.");
      return;
    }

    generateInvoice(
      {
        jobCardId: jobCard._id,
        labourCharge: numLabour,
        additionalFees: numFees,
        discount: numDiscount
      },
      {
        onSuccess: (res) => {
          onGenerated?.(res.data)
          onClose()
        }
      }
    )
  }

  return (
    <div className="ginv-overlay" onClick={onClose}>
      <div className="ginv-card" onClick={e => e.stopPropagation()}>
        <div className="ginv-header">
          <h2 className="ginv-title">Generate Invoice</h2>
          <button className="ginv-close" onClick={onClose}>✕</button>
        </div>

        <form className="ginv-body" onSubmit={handleSubmit}>
          
          <div className="ginv-section">
            <h3 className="ginv-section-title">Approved Parts</h3>
            {parts.length > 0 ? (
              <div className="ginv-parts-list">
                {parts.map(p => (
                  <div key={p.name} className="ginv-part-row">
                    <span>{p.name} (x{p.quantity})</span>
                    <span>LKR {(p.quantity * p.unitPrice).toLocaleString()}</span>
                  </div>
                ))}
                <div className="ginv-part-total">
                  <span>Parts Total</span>
                  <span>LKR {partsTotal.toLocaleString()}</span>
                </div>
              </div>
            ) : (
              <p className="ginv-empty-text">No parts approved for this job.</p>
            )}
          </div>

          <div className="ginv-section">
            <h3 className="ginv-section-title">Labour & Adjustments</h3>
            
            <div className="ginv-grid-2">
              <div className="ginv-form-group">
                <label>Labour Charge (LKR)</label>
                <input 
                  type="number" 
                  min="0"
                  step="1"
                  className="ginv-input" 
                  value={labourCharge} 
                  onChange={e => setLabourCharge(e.target.value)} 
                  placeholder="0"
                />
              </div>
              <div className="ginv-form-group">
                <label>Additional Fees (LKR)</label>
                <input 
                  type="number" 
                  min="0"
                  step="1"
                  className="ginv-input" 
                  value={additionalFees} 
                  onChange={e => setAdditionalFees(e.target.value)} 
                  placeholder="0"
                />
                <span className="ginv-hint">e.g. Lathe work, scanning, washing</span>
              </div>
              <div className="ginv-form-group">
                <label>Discount (LKR)</label>
                <input 
                  type="number" 
                  min="0"
                  step="1"
                  className="ginv-input" 
                  value={discount} 
                  onChange={e => setDiscount(e.target.value)} 
                  placeholder="0"
                />
              </div>
            </div>
          </div>

          <div className="ginv-summary">
            <div className="ginv-summary-row">
              <span>Labour Total</span>
              <span>LKR {numLabour.toLocaleString()}</span>
            </div>
            {numFees > 0 && (
              <div className="ginv-summary-row">
                <span>Additional Fees</span>
                <span>LKR {numFees.toLocaleString()}</span>
              </div>
            )}
            <div className="ginv-summary-row">
              <span>Parts Total</span>
              <span>LKR {partsTotal.toLocaleString()}</span>
            </div>
            {numDiscount > 0 && (
              <div className="ginv-summary-row ginv-discount-row">
                <span>Discount</span>
                <span>- LKR {numDiscount.toLocaleString()}</span>
              </div>
            )}
            <div className="ginv-summary-grand">
              <span>Grand Total</span>
              <span>LKR {grandTotal.toLocaleString()}</span>
            </div>
          </div>

          <div className="ginv-footer">
            <button type="button" className="ginv-btn-cancel" onClick={onClose}>Cancel</button>
            <button type="submit" className="ginv-btn-submit" disabled={isPending}>
              {isPending ? 'Generating...' : '✓ Generate Invoice'}
            </button>
          </div>
        </form>
      </div>

      <style>{`
        .ginv-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.55); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 1rem; animation: ginvFadeIn 0.2s ease; }
        .ginv-card { background: white; border-radius: var(--radius-xl); width: 100%; max-width: 540px; box-shadow: var(--shadow-xl); overflow: hidden; animation: ginvSlideUp 0.2s ease; display: flex; flex-direction: column; max-height: 90vh; }
        @keyframes ginvFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes ginvSlideUp { from { opacity: 0; transform: translateY(10px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
        
        .ginv-header { display: flex; align-items: center; justify-content: space-between; padding: 1.25rem 1.5rem; border-bottom: 1px solid var(--color-border); background: var(--color-surface-2); }
        .ginv-title { font-size: 1.125rem; font-weight: 800; color: var(--color-text-primary); margin: 0; }
        .ginv-close { background: none; border: none; font-size: 1.25rem; cursor: pointer; color: var(--color-text-muted); }
        .ginv-close:hover { color: var(--color-error); }
        
        .ginv-body { display: flex; flex-direction: column; overflow-y: auto; }
        .ginv-section { padding: 1.5rem; border-bottom: 1px solid var(--color-border); }
        .ginv-section-title { font-size: 0.875rem; font-weight: 700; color: var(--color-text-secondary); text-transform: uppercase; letter-spacing: 0.05em; margin: 0 0 1rem; }
        
        .ginv-parts-list { background: var(--color-surface-2); border-radius: var(--radius-lg); border: 1px solid var(--color-border); padding: 0.5rem 0; }
        .ginv-part-row { display: flex; justify-content: space-between; padding: 0.5rem 1rem; font-size: 0.875rem; color: var(--color-text-primary); }
        .ginv-part-total { display: flex; justify-content: space-between; padding: 0.75rem 1rem; margin-top: 0.5rem; border-top: 1px dashed var(--color-border); font-weight: 700; color: var(--color-text-primary); font-size: 0.9375rem; background: var(--color-surface-3); }
        .ginv-empty-text { font-size: 0.875rem; color: var(--color-text-muted); font-style: italic; }
        
        .ginv-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 1rem; }
        .ginv-form-group { display: flex; flex-direction: column; gap: 0.375rem; margin-bottom: 1rem; }
        .ginv-form-group:last-child { margin-bottom: 0; }
        .ginv-form-group label { font-size: 0.8125rem; font-weight: 600; color: var(--color-text-primary); }
        .ginv-input { padding: 0.625rem 0.75rem; border: 1px solid var(--color-border); border-radius: var(--radius-md); font-size: 0.9375rem; outline: none; transition: border-color 0.15s; }
        .ginv-input:focus { border-color: var(--color-primary); }
        .ginv-hint { font-size: 0.75rem; color: var(--color-text-muted); margin-top: 0.125rem; }
        
        .ginv-summary { padding: 1.5rem; background: var(--color-surface-2); }
        .ginv-summary-row { display: flex; justify-content: space-between; font-size: 0.875rem; color: var(--color-text-secondary); margin-bottom: 0.5rem; }
        .ginv-discount-row { color: var(--color-error); font-weight: 500; }
        .ginv-summary-grand { display: flex; justify-content: space-between; font-size: 1.25rem; font-weight: 800; color: var(--color-primary); margin-top: 1rem; padding-top: 1rem; border-top: 2px solid var(--color-border); }
        
        .ginv-footer { padding: 1.25rem 1.5rem; display: flex; justify-content: flex-end; gap: 0.75rem; border-top: 1px solid var(--color-border); background: white; }
        .ginv-btn-cancel { padding: 0.625rem 1.25rem; background: none; border: 1px solid var(--color-border); border-radius: var(--radius-md); color: var(--color-text-secondary); font-size: 0.875rem; font-weight: 600; cursor: pointer; }
        .ginv-btn-cancel:hover { border-color: var(--color-text-primary); color: var(--color-text-primary); }
        .ginv-btn-submit { padding: 0.625rem 1.5rem; background: var(--color-primary); border: none; border-radius: var(--radius-md); color: white; font-size: 0.875rem; font-weight: 700; cursor: pointer; box-shadow: 0 4px 12px rgba(220,38,38,0.25); }
        .ginv-btn-submit:hover:not(:disabled) { background: var(--color-primary-hover); transform: translateY(-1px); }
        .ginv-btn-submit:disabled { opacity: 0.6; cursor: not-allowed; }
      `}</style>
    </div>
  )
}

export default GenerateInvoiceModal
