import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useGetInvoices, useMarkAsPaid, useRecordPayment, useGetInvoiceById } from '../../services/invoiceService'
import ReceiptPrint from '../../components/invoice/ReceiptPrint'

/* ── Small reusable modal shell ─────────────────────────────────────────────── */
const Modal = ({ title, onClose, children }) => (
  <div className="inv-modal-overlay" onClick={onClose}>
    <div className="inv-modal-card" onClick={e => e.stopPropagation()}>
      <div className="inv-modal-header">
        <h3 className="inv-modal-title">{title}</h3>
        <button className="inv-modal-close" onClick={onClose}>✕</button>
      </div>
      {children}
    </div>
  </div>
)

/* ── Receipt wrapper: fetches full invoice then shows print component ─────── */
const ReceiptFetcher = ({ invoiceId, onClose }) => {
  const { data: invoice, isLoading } = useGetInvoiceById(invoiceId)

  if (isLoading) return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999
    }}>
      <div style={{ color: 'white', fontSize: '1.125rem', fontWeight: 600 }}>Preparing receipt…</div>
    </div>
  )

  if (!invoice) return null
  return <ReceiptPrint invoice={invoice} onClose={onClose} />
}

/* ── Main page ───────────────────────────────────────────────────────────────── */
const InvoicesPage = () => {
  const [search, setSearch]             = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage]                 = useState(1)

  // Mark As Paid modal state
  const [payModal, setPayModal]         = useState(null) // invoice object

  // Receipt print state
  const [receiptInvId, setReceiptInvId] = useState(null)

  const { data, isLoading } = useGetInvoices({ search, status: statusFilter, page, limit: 15 })
  const { mutate: markAsPaid, isPending: marking } = useMarkAsPaid()
  const { mutate: recordPayment, isPending: recording } = useRecordPayment()

  const { register, handleSubmit, reset, watch } = useForm({
    defaultValues: { method: 'cash', recordPartial: false, partialAmount: 0 }
  })

  const recordPartial = watch('recordPartial')

  const openPayModal = (inv) => {
    setPayModal(inv)
    const total = Number(inv.amount || inv.totalAmount || 0);
    const paid = Number(inv.paidAmount || 0);
    reset({ method: 'CASH', recordPartial: false, partialAmount: Math.max(0, total - paid) })
  }

  const onPaySubmit = (formData) => {
    if (!payModal) return

    if (formData.recordPartial) {
      // Partial payment
      recordPayment(
        { id: payModal._id, data: { amount: Number(formData.partialAmount), method: formData.method } },
        { onSuccess: () => { setPayModal(null); reset() } }
      )
    } else {
      // Full mark-as-paid
      markAsPaid(
        { id: payModal._id, data: { method: formData.method } },
        { onSuccess: () => { setPayModal(null); reset() } }
      )
    }
  }

  const invoices     = data?.data       || []
  const pagination   = data?.pagination || {}

  const methodOptions = [
    { value: 'CASH',          label: '💵 Cash' },
    { value: 'ONLINE',        label: '🌐 Online' },
  ]

  return (
    <div className="inv-page">
      {/* ── Page header ── */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Invoices &amp; Billing</h1>
          <p className="page-sub">Manage customer payments and billing history</p>
        </div>
      </div>

      {/* ── Table card ── */}
      <div className="inv-table-card">
        <div className="inv-table-toolbar">
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap', width: '100%' }}>
            <input
              type="text"
              className="inv-search-input"
              style={{ minWidth: '300px' }}
              placeholder="Search by customer name…"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1) }}
            />
            
            <div className="inv-tabs">
              <button 
                className={`inv-tab ${statusFilter === '' ? 'active' : ''}`} 
                onClick={() => { setStatusFilter(''); setPage(1) }}
              >All</button>
              <button 
                className={`inv-tab ${statusFilter === 'UNPAID' ? 'active' : ''}`} 
                onClick={() => { setStatusFilter('UNPAID'); setPage(1) }}
              >Unpaid</button>
              <button 
                className={`inv-tab ${statusFilter === 'PARTIAL' ? 'active' : ''}`} 
                onClick={() => { setStatusFilter('PARTIAL'); setPage(1) }}
              >Partial</button>
              <button 
                className={`inv-tab ${statusFilter === 'PAID' ? 'active' : ''}`} 
                onClick={() => { setStatusFilter('PAID'); setPage(1) }}
              >Paid</button>
            </div>
            
            <span className="inv-table-count" style={{ marginLeft: 'auto' }}>{pagination.total ?? 0} invoices</span>
          </div>
        </div>

        <div className="inv-table-scroll">
          <table className="inv-data-table">
            <thead>
              <tr>
                <th className="inv-th">Invoice No.</th>
                <th className="inv-th">Customer</th>
                <th className="inv-th">Total</th>
                <th className="inv-th">Balance Due</th>
                <th className="inv-th">Status</th>
                <th className="inv-th">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6}>
                      <div className="inv-skeleton" style={{ height: 44, margin: '4px 0', borderRadius: 8 }} />
                    </td>
                  </tr>
                ))
              ) : invoices.length > 0 ? (
                invoices.map(inv => {
                  const total = Number(inv.amount || inv.totalAmount || 0);
                  const paid = Number(inv.paidAmount || 0);
                  const balance = Math.max(0, total - paid);
                  const isPaid  = inv.paymentStatus === 'PAID'
                  return (
                    <tr key={inv._id} className="inv-table-row">
                      <td className="inv-td inv-font-medium">{inv.invoiceNumber}</td>
                      <td className="inv-td">
                        <div className="inv-font-semibold">{inv.customerId?.name}</div>
                        <div className="inv-text-xs inv-text-muted">
                          {inv.jobCardId?.vehicleId?.licensePlate || inv.jobCardId?.vehicleId?.registrationNumber}
                        </div>
                      </td>
                      <td className="inv-td">LKR {total.toLocaleString()}</td>
                      <td className="inv-td inv-font-semibold" style={{ color: isPaid ? '#16a34a' : '#ef4444' }}>
                        {isPaid ? '—' : `LKR ${balance.toLocaleString()}`}
                      </td>
                      <td className="inv-td">
                        <span className={`inv-badge ${isPaid ? 'inv-badge-success' : inv.paymentStatus === 'PARTIAL' ? 'inv-badge-warning' : 'inv-badge-danger'}`}>
                          {inv.paymentStatus}
                        </span>
                      </td>
                      <td className="inv-td">
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {!isPaid && (
                            <button
                              className="inv-btn-primary inv-btn-sm inv-btn-fixed"
                              onClick={() => openPayModal(inv)}
                            >
                              ✓ Mark Cash Paid
                            </button>
                          )}
                          {isPaid && (
                            <button
                              className="inv-btn-print inv-btn-sm inv-btn-fixed"
                              onClick={() => setReceiptInvId(inv._id)}
                            >
                              🖨️ Print Receipt
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr><td colSpan={6} className="inv-table-empty">No invoices found</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {pagination.pages > 1 && (
          <div className="inv-pagination">
            <button className="inv-page-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Prev</button>
            <span className="inv-page-info">Page {page} of {pagination.pages}</span>
            <button className="inv-page-btn" onClick={() => setPage(p => Math.min(pagination.pages, p + 1))} disabled={page === pagination.pages}>Next →</button>
          </div>
        )}
      </div>

      {/* ── Mark as Paid modal ── */}
      {payModal && (
        <Modal
          title={`Mark Invoice ${payModal.invoiceNumber} as Paid`}
          onClose={() => { setPayModal(null); reset() }}
        >
          <form onSubmit={handleSubmit(onPaySubmit)} className="inv-modal-form">
            {/* Invoice summary */}
            <div className="inv-summary-box">
              <div className="inv-summary-row">
                <span>Customer</span>
                <strong>{payModal.customerId?.name}</strong>
              </div>
              <div className="inv-summary-row">
                <span>Total Amount</span>
                <strong>LKR {Number(payModal.amount || payModal.totalAmount || 0).toLocaleString()}</strong>
              </div>
              <div className="inv-summary-row">
                <span>Already Paid</span>
                <strong>LKR {Number(payModal.paidAmount || 0).toLocaleString()}</strong>
              </div>
              <div className="inv-summary-row inv-balance-row">
                <span>Balance Due</span>
                <strong>LKR {Math.max(0, Number(payModal.amount || payModal.totalAmount || 0) - Number(payModal.paidAmount || 0)).toLocaleString()}</strong>
              </div>
            </div>

            {/* Payment Method */}
            <div className="inv-form-group">
              <label className="inv-form-label">Payment Method *</label>
              <div className="inv-method-grid">
                {methodOptions.map(opt => (
                  <label key={opt.value} className="inv-method-option">
                    <input type="radio" value={opt.value} {...register('method')} />
                    <span className="inv-method-card">
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Partial payment toggle */}
            <div className="inv-form-group">
              <label className="inv-checkbox-label">
                <input type="checkbox" {...register('recordPartial')} />
                <span>Record partial payment instead of full settlement</span>
              </label>
            </div>

            {recordPartial && (
              <div className="inv-form-group">
                <label className="inv-form-label">Partial Amount (LKR) *</label>
                <input
                  type="number"
                  step="0.01"
                  max={Math.max(0, Number(payModal.amount || payModal.totalAmount || 0) - Number(payModal.paidAmount || 0))}
                  min={0.01}
                  className="inv-form-input"
                  required
                  {...register('partialAmount')}
                />
              </div>
            )}

            <div className="inv-modal-actions">
              <button
                type="button"
                className="inv-btn-outline"
                onClick={() => { setPayModal(null); reset() }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inv-btn-primary"
                disabled={marking || recording}
              >
                {(marking || recording) ? 'Processing…' : recordPartial ? '💰 Record Partial' : '✓ Mark Cash Paid'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Print Receipt ── */}
      {receiptInvId && (
        <ReceiptFetcher
          invoiceId={receiptInvId}
          onClose={() => setReceiptInvId(null)}
        />
      )}

      <style>{`
        .inv-page { padding: 2rem; }


        /* Table card */
        .inv-table-card { background:#fff; border:1px solid var(--color-border); border-radius:var(--radius-lg); overflow:hidden; box-shadow:var(--shadow-sm); }
        .inv-table-toolbar { display:flex; align-items:center; gap:1rem; padding:1rem 1.25rem; border-bottom:1px solid var(--color-border); flex-wrap:wrap; }
        .inv-search-input { flex:1; min-width:200px; padding:0.5rem 0.875rem; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; color:var(--color-text-primary); outline:none; }
        .inv-search-input:focus { border-color:var(--color-primary); }
        .inv-table-count { font-size:0.8rem; color:var(--color-text-muted); font-weight:500; white-space:nowrap; }
        .inv-table-scroll { overflow-x:auto; }
        .inv-data-table { width:100%; border-collapse:collapse; }
        .inv-th { padding:0.75rem 1.25rem; text-align:left; font-size:0.75rem; font-weight:600; color:var(--color-text-secondary); text-transform:uppercase; letter-spacing:0.05em; border-bottom:1px solid var(--color-border); background:var(--color-surface-2); }
        .inv-table-row { border-bottom:1px solid var(--color-border); transition:background 0.12s; }
        .inv-table-row:hover { background:var(--color-surface-2); }
        .inv-table-row:last-child { border-bottom:none; }
        .inv-td { padding:0.875rem 1.25rem; font-size:0.875rem; color:var(--color-text-primary); vertical-align:middle; }
        .inv-table-empty { padding:3rem; text-align:center; color:var(--color-text-muted); font-size:0.9rem; }

        /* Badges */
        .inv-badge { display:inline-flex; align-items:center; padding:0.25rem 0.625rem; border-radius:var(--radius-full); font-size:0.7rem; font-weight:700; letter-spacing:0.04em; }
        .inv-badge-success { background:var(--color-success-light); color:var(--color-success); }
        .inv-badge-warning { background:#fef3c7; color:#d97706; }
        .inv-badge-danger  { background:var(--color-error-light); color:var(--color-error); }

        /* Buttons */
        .inv-btn-primary { padding:0.5rem 1rem; background:var(--color-primary); color:#fff; border:none; border-radius:var(--radius-md); font-size:0.8125rem; font-weight:600; cursor:pointer; transition:background 0.15s; white-space:nowrap; }
        .inv-btn-primary:hover { background:var(--color-primary-hover); }
        .inv-btn-primary:disabled { opacity:0.6; cursor:not-allowed; }
        .inv-btn-outline { padding:0.5rem 1.25rem; background:none; color:var(--color-text-secondary); border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; font-weight:500; cursor:pointer; }
        .inv-btn-outline:hover { border-color:var(--color-text-secondary); color:var(--color-text-primary); }
        .inv-btn-print { padding:0.5rem 1rem; background:#0f172a; color:#fff; border:none; border-radius:var(--radius-md); font-size:0.8125rem; font-weight:600; cursor:pointer; transition:background 0.15s; white-space:nowrap; }
        .inv-btn-print:hover { background:#1e293b; }
        .inv-btn-sm { padding:0.375rem 0.75rem; font-size:0.75rem; }
        .inv-btn-fixed { width: 140px; display: inline-flex; justify-content: center; align-items: center; gap: 4px; }
        
        .inv-tabs {
          display: flex;
          background: #f1f5f9;
          border-radius: var(--radius-md);
          padding: 4px;
          gap: 4px;
        }
        .inv-tab {
          padding: 0.5rem 1rem;
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--color-text-secondary);
          background: transparent;
          border: none;
          border-radius: var(--radius-sm);
          cursor: pointer;
          transition: all 0.2s;
        }
        .inv-tab:hover {
          color: var(--color-text-primary);
        }
        .inv-tab.active {
          background: white;
          color: var(--color-primary);
          box-shadow: 0 1px 3px rgba(0,0,0,0.1);
        }

        /* Pagination */
        .inv-pagination { display:flex; align-items:center; justify-content:center; gap:1rem; padding:1rem; border-top:1px solid var(--color-border); }
        .inv-page-btn { padding:0.375rem 0.875rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:none; font-size:0.8125rem; cursor:pointer; color:var(--color-text-secondary); }
        .inv-page-btn:hover:not(:disabled) { border-color:var(--color-primary); color:var(--color-primary); }
        .inv-page-btn:disabled { opacity:0.4; cursor:not-allowed; }
        .inv-page-info { font-size:0.8125rem; color:var(--color-text-muted); }

        /* Skeleton */
        .inv-skeleton { background:#e2e8f0; background-image:linear-gradient(90deg,#e2e8f0 0px,#f1f5f9 40px,#e2e8f0 80px); background-size:200vw 100%; animation:invShimmer 1.5s infinite linear; }
        @keyframes invShimmer { to { background-position:200vw 0; } }

        /* Typography helpers */
        .inv-font-medium  { font-weight:500; }
        .inv-font-semibold { font-weight:600; }
        .inv-text-xs   { font-size:0.75rem; }
        .inv-text-muted { color:var(--color-text-muted); }

        /* Modal */
        .inv-modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.55); display:flex; align-items:center; justify-content:center; z-index:100; padding:1rem; animation:invFadeIn 0.15s ease; }
        .inv-modal-card { background:#fff; border-radius:var(--radius-xl); box-shadow:var(--shadow-xl); width:100%; max-width:520px; overflow:hidden; animation:invFadeIn 0.2s ease; }
        @keyframes invFadeIn { from { opacity:0; transform:scale(0.96) } to { opacity:1; transform:scale(1) } }
        .inv-modal-header { display:flex; align-items:center; justify-content:space-between; padding:1.25rem 1.5rem; border-bottom:1px solid var(--color-border); background:var(--color-surface-2); }
        .inv-modal-title { font-size:1rem; font-weight:800; color:var(--color-text-primary); }
        .inv-modal-close { background:none; border:none; cursor:pointer; color:var(--color-text-muted); font-size:1rem; padding:0.25rem 0.375rem; border-radius:4px; }
        .inv-modal-close:hover { color:var(--color-text-primary); background:var(--color-surface-3); }
        .inv-modal-form { padding:1.5rem; display:flex; flex-direction:column; gap:1rem; }
        .inv-modal-actions { display:flex; gap:0.75rem; justify-content:flex-end; margin-top:0.5rem; padding-top:0.75rem; border-top:1px solid var(--color-border); }

        /* Invoice summary box */
        .inv-summary-box { background:#f8fafc; border:1px solid var(--color-border); border-radius:var(--radius-md); overflow:hidden; }
        .inv-summary-row { display:flex; justify-content:space-between; align-items:center; padding:0.5rem 0.875rem; border-bottom:1px solid var(--color-border); font-size:0.8125rem; }
        .inv-summary-row:last-child { border-bottom:none; }
        .inv-summary-row span { color:#64748b; }
        .inv-summary-row strong { color:#0f172a; }
        .inv-balance-row { background:#fef2f2; }
        .inv-balance-row span { color:#dc2626; font-weight:600; }
        .inv-balance-row strong { color:#dc2626; font-size:0.9375rem; }

        /* Form */
        .inv-form-group { display:flex; flex-direction:column; gap:0.375rem; }
        .inv-form-label { font-size:0.8125rem; font-weight:600; color:var(--color-text-primary); }
        .inv-form-input { padding:0.5rem 0.75rem; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; color:var(--color-text-primary); outline:none; width:100%; }
        .inv-form-input:focus { border-color:var(--color-primary); }

        /* Payment method radio cards */
        .inv-method-grid { display:flex; flex-direction:column; gap:0.5rem; }
        .inv-method-option { display:flex; align-items:center; cursor:pointer; }
        .inv-method-option input[type="radio"] { position:absolute; opacity:0; width:0; height:0; }
        .inv-method-card {
          display:flex; align-items:center; gap:0.625rem;
          padding:0.625rem 0.875rem; border:2px solid var(--color-border);
          border-radius:var(--radius-md); font-size:0.875rem; font-weight:500;
          color:var(--color-text-primary); cursor:pointer; width:100%;
          transition:all 0.12s ease;
        }
        .inv-method-option input[type="radio"]:checked + .inv-method-card {
          border-color:var(--color-primary);
          background:var(--color-primary-light);
          color:var(--color-primary-dark);
          font-weight:700;
        }
        .inv-method-card:hover { border-color:var(--color-primary-muted); }

        /* Checkbox */
        .inv-checkbox-label { display:flex; align-items:center; gap:0.5rem; font-size:0.8125rem; color:var(--color-text-secondary); cursor:pointer; }
        .inv-checkbox-label input { width:15px; height:15px; accent-color:var(--color-primary); cursor:pointer; }
      `}</style>
    </div>
  )
}

export default InvoicesPage
