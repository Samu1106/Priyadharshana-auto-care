import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useGetCustomers, useCreateCustomer, useDeleteCustomer } from '../../services/customerService'
import { Trash2 } from 'lucide-react'

const createCustomerSchema = z.object({
  name: z.string().min(2, 'Name required'),
  email: z.string().email('Valid email required').optional().or(z.literal('')),
  password: z.string().min(8, 'Min 8 characters'),
  phone: z.string().min(9, 'Valid phone required'),
})

// ── Reusable Modal Shell ──────────────────────────────────────────────────
const Modal = ({ title, onClose, children }) => (
  <div className="modal-overlay" onClick={onClose}>
    <div className="modal-card" onClick={e => e.stopPropagation()}>
      <div className="modal-header">
        <h3 className="modal-title">{title}</h3>
        <button className="modal-close" onClick={onClose}>✕</button>
      </div>
      {children}
    </div>
  </div>
)

// ── Customer Row ──────────────────────────────────────────────────────────
const CustomerRow = ({ customer, onDelete }) => (
  <tr className="table-row">
    <td className="table-cell">
      <div className="customer-name-cell">
        <div className="customer-avatar-sm">{customer.name?.[0]?.toUpperCase()}</div>
        <div>
          <p className="customer-name">{customer.name}</p>
          <p className="customer-email">{customer.email}</p>
        </div>
      </div>
    </td>
    <td className="table-cell">{customer.phone || '—'}</td>
    <td className="table-cell">{customer.vehicles?.length ?? 0}</td>
    <td className="table-cell">
      <span className={`badge ${customer.registrationSource === 'self' ? 'badge-confirmed' : 'badge-active'}`}>
        {customer.registrationSource === 'self' ? 'Self-registered' : 'Staff-created'}
      </span>
    </td>
    <td className="table-cell text-muted text-sm">
      {new Date(customer.createdAt).toLocaleDateString('en-LK')}
    </td>
    <td className="table-cell">
      <button 
        className="text-btn" 
        style={{ color: '#ef4444', padding: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }} 
        onClick={() => onDelete(customer._id)}
        title="Remove Customer"
      >
        <Trash2 size={16} /> Remove
      </button>
    </td>
  </tr>
)

const CustomersPage = () => {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [customerToDelete, setCustomerToDelete] = useState(null)

  const { data, isLoading } = useGetCustomers({ search, page, limit: 15 })
  const { mutate: createCustomer, isPending: creating } = useCreateCustomer()
  const { mutate: deleteCustomer, isPending: deleting } = useDeleteCustomer()

  const handleDelete = (id) => {
    setCustomerToDelete(id)
  }

  const confirmDelete = () => {
    if (customerToDelete) {
      deleteCustomer(customerToDelete, {
        onSuccess: () => setCustomerToDelete(null)
      })
    }
  }

  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(createCustomerSchema),
  })

  const onCreateSubmit = (formData) => {
    createCustomer(formData, {
      onSuccess: () => { setShowCreateModal(false); reset() },
    })
  }

  const customers = data?.data || []
  const pagination = data?.pagination || {}

  return (
    <div className="page">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Customers</h1>
          <p className="page-sub">Manage customer accounts and profiles</p>
        </div>
        <button id="add-customer-btn" className="btn-red" onClick={() => setShowCreateModal(true)}>
          + Add Customer
        </button>
      </div>

      {/* Search + Table */}
      <div className="table-card">
        <div className="table-toolbar">
          <input
            id="customer-search"
            type="text"
            className="search-input"
            placeholder="Search by name, email, or phone…"
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
          />
          <span className="table-count">{pagination.total ?? 0} customers</span>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="table-th">Customer</th>
                <th className="table-th">Phone</th>
                <th className="table-th">Vehicles</th>
                <th className="table-th">Source</th>
                <th className="table-th">Joined</th>
                <th className="table-th">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}><td colSpan={6}><div className="skeleton" style={{ height: 44, margin: '4px 0', borderRadius: 8 }} /></td></tr>
                ))
              ) : customers.length > 0 ? (
                customers.map(c => <CustomerRow key={c._id} customer={c} onDelete={handleDelete} />)
              ) : (
                <tr><td colSpan={6} className="table-empty">No customers found</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="pagination">
            <button className="page-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Prev</button>
            <span className="page-info">Page {page} of {pagination.pages}</span>
            <button className="page-btn" onClick={() => setPage(p => Math.min(pagination.pages, p + 1))} disabled={page === pagination.pages}>Next →</button>
          </div>
        )}
      </div>

      {/* Create Customer Modal */}
      {showCreateModal && (
        <Modal title="Add Walk-in Customer" onClose={() => { setShowCreateModal(false); reset() }}>
          <form onSubmit={handleSubmit(onCreateSubmit)} className="modal-form">
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input className={`form-input-light ${errors.name ? 'input-error' : ''}`} placeholder="John Fernando" {...register('name')} />
              {errors.name && <p className="form-error-light">{errors.name.message}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Email Address (Optional)</label>
              <input type="email" className={`form-input-light ${errors.email ? 'input-error' : ''}`} placeholder="john@example.com" {...register('email')} />
              {errors.email && <p className="form-error-light">{errors.email.message}</p>}
            </div>
            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Phone *</label>
                <input type="tel" className={`form-input-light ${errors.phone ? 'input-error' : ''}`} placeholder="07X XXX XXXX" {...register('phone')} />
                {errors.phone && <p className="form-error-light">{errors.phone.message}</p>}
              </div>
              <div className="form-group">
                <label className="form-label">Temp. Password *</label>
                <input type="password" className={`form-input-light ${errors.password ? 'input-error' : ''}`} placeholder="Min 8 chars" {...register('password')} />
                {errors.password && <p className="form-error-light">{errors.password.message}</p>}
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn-outline" onClick={() => { setShowCreateModal(false); reset() }}>Cancel</button>
              <button type="submit" id="create-customer-submit" className="btn-red" disabled={creating}>
                {creating ? 'Creating…' : 'Create Account'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {customerToDelete && (
        <Modal title="Confirm Removal" onClose={() => setCustomerToDelete(null)}>
          <div style={{ padding: '1rem' }}>
            <p style={{ marginBottom: '1.5rem', color: '#475569', fontSize: '0.95rem' }}>
              Are you sure you want to remove this customer? This action cannot be undone and will also remove their registered vehicles.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-outline" onClick={() => setCustomerToDelete(null)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="btn-red" onClick={confirmDelete} disabled={deleting}>
                {deleting ? 'Removing...' : 'Yes, Remove Customer'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      <style>{`
        .page { padding:2rem; }


        .btn-red { padding:0.5rem 1.25rem; background:var(--color-primary); color:#fff; border:none; border-radius:var(--radius-md); font-size:0.875rem; font-weight:600; cursor:pointer; transition:background var(--transition-base); white-space:nowrap; }
        .btn-red:hover { background:var(--color-primary-hover); }
        .btn-red:disabled { opacity:0.6; cursor:not-allowed; }
        .btn-outline { padding:0.5rem 1.25rem; background:none; color:var(--color-text-secondary); border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; font-weight:500; cursor:pointer; }
        .btn-outline:hover { border-color:var(--color-text-secondary); color:var(--color-text-primary); }

        .table-card { background:#fff; border:1px solid var(--color-border); border-radius:var(--radius-lg); overflow:hidden; box-shadow:var(--shadow-sm); }
        .table-toolbar { display:flex; align-items:center; justify-content:space-between; padding:1rem 1.25rem; border-bottom:1px solid var(--color-border); gap:1rem; }
        .search-input { flex:1; max-width:340px; padding:0.5rem 0.875rem; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; color:var(--color-text-primary); outline:none; transition:border-color var(--transition-base); }
        .search-input:focus { border-color:var(--color-primary); }
        .table-count { font-size:0.8rem; color:var(--color-text-muted); font-weight:500; white-space:nowrap; }
        .table-scroll { overflow-x:auto; }
        .data-table { width:100%; border-collapse:collapse; }
        .table-th { padding:0.75rem 1.25rem; text-align:left; font-size:0.75rem; font-weight:600; color:var(--color-text-secondary); text-transform:uppercase; letter-spacing:0.05em; border-bottom:1px solid var(--color-border); background:var(--color-surface-2); }
        .table-row { border-bottom:1px solid var(--color-border); transition:background var(--transition-fast); }
        .table-row:hover { background:var(--color-surface-2); }
        .table-row:last-child { border-bottom:none; }
        .table-cell { padding:0.875rem 1.25rem; font-size:0.875rem; color:var(--color-text-primary); vertical-align:middle; }
        .table-empty { padding:3rem; text-align:center; color:var(--color-text-muted); font-size:0.9rem; }
        .text-muted { color:var(--color-text-muted); }
        .text-sm { font-size:0.8125rem; }

        .customer-name-cell { display:flex; align-items:center; gap:0.75rem; }
        .customer-avatar-sm { width:36px; height:36px; border-radius:50%; background:var(--color-primary-light); color:var(--color-primary); font-size:0.875rem; font-weight:700; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
        .customer-name { font-weight:600; color:var(--color-text-primary); }
        .customer-email { font-size:0.8rem; color:var(--color-text-muted); }

        .pagination { display:flex; align-items:center; justify-content:center; gap:1rem; padding:1rem; border-top:1px solid var(--color-border); }
        .page-btn { padding:0.375rem 0.875rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:none; font-size:0.8125rem; cursor:pointer; color:var(--color-text-secondary); transition:all var(--transition-fast); }
        .page-btn:hover:not(:disabled) { border-color:var(--color-primary); color:var(--color-primary); }
        .page-btn:disabled { opacity:0.4; cursor:not-allowed; }
        .page-info { font-size:0.8125rem; color:var(--color-text-muted); }

        /* Modal */
        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:100; padding:1rem; animation:fadeIn 0.15s ease; }
        .modal-card { background:#fff; border-radius:var(--radius-xl); box-shadow:var(--shadow-xl); width:100%; max-width:480px; overflow:hidden; animation:fadeIn 0.2s ease; }
        .modal-header { display:flex; align-items:center; justify-content:space-between; padding:1.25rem 1.5rem; border-bottom:1px solid var(--color-border); }
        .modal-title { font-size:1.05rem; font-weight:700; color:var(--color-text-primary); }
        .modal-close { background:none; border:none; cursor:pointer; color:var(--color-text-muted); font-size:1rem; padding:0.25rem; border-radius:4px; }
        .modal-close:hover { color:var(--color-text-primary); }
        .modal-form { padding:1.5rem; display:flex; flex-direction:column; gap:1rem; }
        .modal-actions { display:flex; gap:0.75rem; justify-content:flex-end; margin-top:0.5rem; }

        .form-group { display:flex; flex-direction:column; gap:0.375rem; }
        .form-label { font-size:0.8125rem; font-weight:600; color:var(--color-text-primary); }
        .form-input-light { padding:0.5rem 0.75rem; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; color:var(--color-text-primary); outline:none; transition:border-color var(--transition-base); width:100%; }
        .form-input-light:focus { border-color:var(--color-primary); }
        .input-error { border-color:var(--color-error) !important; }
        .form-error-light { font-size:0.75rem; color:var(--color-error); }
        .form-row-2 { display:grid; grid-template-columns:1fr 1fr; gap:1rem; }
      `}</style>
    </div>
  )
}

export default CustomersPage
