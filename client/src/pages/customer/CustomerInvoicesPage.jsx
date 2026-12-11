import { useState } from 'react'
import { useGetInvoices } from '../../services/invoiceService'
import PayButton from '../../components/PayButton.jsx'

const CustomerInvoicesPage = () => {
  const [page, setPage] = useState(1)
  const queryFilter = new URLSearchParams(window.location.search).get('filter') || 'ALL'
  const [filter, setFilter] = useState(queryFilter)

  const { data, isLoading } = useGetInvoices({ page, limit: 15 })

  const invoices = data?.data || []
  const pagination = data?.pagination || {}

  const filteredInvoices = invoices.filter(inv => {
    if (filter === 'UNPAID') return inv.paymentStatus?.toUpperCase() !== 'PAID';
    if (filter === 'PAID') return inv.paymentStatus?.toUpperCase() === 'PAID';
    return true;
  });

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">My Invoices</h1>
          <p className="page-sub">View your billing history and receipts</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab ${filter === 'ALL' ? 'tab-active' : ''}`} onClick={() => setFilter('ALL')}>All Invoices</button>
        <button className={`tab ${filter === 'UNPAID' ? 'tab-active' : ''}`} onClick={() => setFilter('UNPAID')}>Unpaid / Outstanding</button>
        <button className={`tab ${filter === 'PAID' ? 'tab-active' : ''}`} onClick={() => setFilter('PAID')}>Paid</button>
      </div>

      <div className="invoice-grid">
        {isLoading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="invoice-card skeleton" style={{ height: '200px' }} />
          ))
        ) : filteredInvoices.length > 0 ? (
          filteredInvoices.map(inv => {
            const total = Number(inv.amount || inv.totalAmount || 0);
            const paid = Number(inv.paidAmount || 0);
            const balance = Math.max(0, total - paid);
            const vehicle = inv.jobCardId?.vehicleId;
            const vehicleText = vehicle ? `${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber})` : 'N/A';
            return (
              <div key={inv._id} className="invoice-card">
                <div className="invoice-card-header">
                  <div>
                    <h3 className="invoice-no">{inv.invoiceNumber}</h3>
                    <p className="invoice-date">
                      {new Date(inv.issuedAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>
                  </div>
                  <span className={`badge ${inv.paymentStatus?.toUpperCase() === 'PAID' ? 'badge-success' : inv.paymentStatus?.toUpperCase() === 'PARTIAL' ? 'badge-warning' : 'badge-danger'}`}>
                    {inv.paymentStatus?.toUpperCase()}
                  </span>
                </div>
                
                <div className="invoice-card-body">
                  <div className="amount-row">
                    <span className="text-muted">Vehicle:</span>
                    <span className="font-medium">{vehicleText}</span>
                  </div>
                  <div className="amount-row">
                    <span className="text-muted">Total Amount:</span>
                    <span className="font-semibold text-gray-900">LKR {total.toLocaleString()}</span>
                  </div>
                  <div className="amount-row mt-1">
                    <span className="text-muted">Amount Paid:</span>
                    <span className="font-medium text-gray-900">LKR {paid.toLocaleString()}</span>
                  </div>
                </div>

                <div className="invoice-card-footer">
                  <div className="balance-info">
                    <span className="text-xs text-muted uppercase tracking-wider font-semibold">
                      {balance > 0 ? 'Balance Due' : 'Payment Status'}
                    </span>
                    <div className={`text-lg font-bold ${balance > 0 ? 'text-red-500' : 'text-green-600'}`}>
                      {balance > 0 ? `LKR ${balance.toLocaleString()}` : 'Fully Paid'}
                    </div>
                  </div>
                  {balance > 0 && (
                    <PayButton 
                      invoiceId={inv._id} 
                      amount={balance} 
                      onSuccess={() => window.location.reload()} 
                    />
                  )}
                </div>
              </div>
            )
          })
        ) : (
          <div className="empty-state">
            <p>No {filter !== 'ALL' ? filter.toLowerCase() : ''} invoices found.</p>
          </div>
        )}
      </div>

      {pagination.pages > 1 && (
        <div className="pagination">
          <button className="page-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Prev</button>
          <span className="page-info">Page {page} of {pagination.pages}</span>
          <button className="page-btn" onClick={() => setPage(p => Math.min(pagination.pages, p + 1))} disabled={page === pagination.pages}>Next →</button>
        </div>
      )}

      <style>{`
        .page { padding: 0.5rem; max-width: 1400px; margin: 0 auto; width: 100%; font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; }
        .page-header { margin-bottom: 2rem; }
        .page-title { font-size: 1.5rem; font-weight: 700; color: #1e293b; letter-spacing: -0.01em; margin: 0; }
        .page-sub { font-size: 0.9rem; color: #64748b; margin-top: 0.4rem; font-weight: 400; }

        .tabs { display: flex; gap: 1rem; border-bottom: 2px solid #e2e8f0; margin-bottom: 2rem; }
        .tab { padding: 0.75rem 1.5rem; background: none; border: none; font-size: 0.95rem; font-weight: 600; color: #64748b; cursor: pointer; border-bottom: 2px solid transparent; margin-bottom: -2px; transition: all 0.2s; }
        .tab:hover { color: #1e293b; }
        .tab-active { color: #dc2626; border-bottom-color: #dc2626; }


        .invoice-grid { display: grid; gap: 1.5rem; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); }
        
        .invoice-card { background: var(--color-surface); border-radius: var(--radius-xl); border: 1px solid var(--color-border); padding: 1.5rem; box-shadow: var(--shadow-sm); transition: transform var(--transition-base), box-shadow var(--transition-base); display: flex; flex-direction: column; }
        .invoice-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
        
        .invoice-card-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1.25rem; padding-bottom: 1rem; border-bottom: 1px solid var(--color-border-light); }
        .invoice-no { font-size: 1.1rem; font-weight: 700; color: var(--color-text-primary); margin: 0; }
        .invoice-date { font-size: 0.8rem; color: var(--color-text-muted); margin-top: 0.2rem; }
        
        .invoice-card-body { flex: 1; display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1.5rem; }
        .amount-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.9rem; }
        
        .invoice-card-footer { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; margin-top: auto; padding-top: 1rem; border-top: 1px solid var(--color-border-light); background: var(--color-surface-2); margin: 0 -1.5rem -1.5rem; padding: 1rem 1.5rem; border-radius: 0 0 var(--radius-xl) var(--radius-xl); }
        .balance-info { display: flex; flex-direction: column; }
        
        .btn-pay { padding: 0.5rem 1.25rem; background: var(--color-primary); color: #fff; border: none; border-radius: var(--radius-md); font-size: 0.875rem; font-weight: 600; cursor: pointer; transition: background var(--transition-base); }
        .btn-pay:hover { background: var(--color-primary-hover); }

        .badge { display:inline-flex; align-items:center; padding:0.25rem 0.5rem; border-radius:var(--radius-full); font-size:0.75rem; font-weight:700; }
        .badge-success { background:var(--color-success-light); color:var(--color-success); }
        .badge-warning { background:#fef3c7; color:#d97706; }
        .badge-danger { background:var(--color-error-light); color:var(--color-error); }

        .empty-state { grid-column: 1 / -1; padding: 3rem; text-align: center; color: var(--color-text-muted); background: #fff; border-radius: var(--radius-lg); border: 1px dashed var(--color-border); }

        .text-muted { color: var(--color-text-muted); }
        .font-medium { font-weight: 500; }
        .font-semibold { font-weight: 600; }
        .font-bold { font-weight: 700; }
        .text-gray-900 { color: #111827; }
        .text-red-500 { color: #ef4444; }
        .text-green-600 { color: #16a34a; }
        .text-xs { font-size: 0.75rem; }
        .uppercase { text-transform: uppercase; }
        .tracking-wider { letter-spacing: 0.05em; }
        .text-lg { font-size: 1.125rem; }
        .mt-1 { margin-top: 0.25rem; }

        .pagination { display:flex; align-items:center; justify-content:center; gap:1rem; padding:1rem; margin-top: 2rem; }
        .page-btn { padding:0.375rem 0.875rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:#fff; font-size:0.8125rem; cursor:pointer; color:var(--color-text-secondary); transition:all var(--transition-fast); }
        .page-btn:hover:not(:disabled) { border-color:var(--color-primary); color:var(--color-primary); }
        .page-btn:disabled { opacity:0.4; cursor:not-allowed; }
        .page-info { font-size:0.8125rem; color:var(--color-text-muted); }

        .skeleton { background: #e2e8f0; background-image: linear-gradient(90deg, #e2e8f0 0px, #f1f5f9 40px, #e2e8f0 80px); background-size: 200vw 100%; animation: shimmer 1.5s infinite linear; border:none; }
        @keyframes shimmer { to { background-position: 200vw 0; } }
      `}</style>
    </div>
  )
}

export default CustomerInvoicesPage
