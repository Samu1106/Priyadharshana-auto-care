import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useGetInventory, useCreateInventoryItem, useUpdateInventoryItem, useRecordStockAdjustment } from '../../services/inventoryService'
import useAuthStore from '../../store/authStore'

const inventorySchema = z.object({
  partName: z.string().min(1, 'Name is required'),
  brand: z.string().optional(),
  partNumber: z.string().optional(),
  category: z.enum(['Filters','Brakes','Engine','Electrical','Transmission','Suspension','Body','Fluids','Tyres','Other']),
  currentStock: z.number().min(0, 'Must be positive'),
  minimumStock: z.number().min(0, 'Must be positive'),
  unitPrice: z.number().min(0),
  sellingPrice: z.number().min(0),
})

const adjustmentSchema = z.object({
  type: z.enum(['in', 'out']),
  quantity: z.number().min(1, 'Quantity must be at least 1'),
  reason: z.enum(['Used in repair','Restock','Manual adjustment','Damaged/Written off','Parts approval']),
})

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

const InventoryPage = () => {
  const { user } = useAuthStore()
  const isManager = user?.role === 'owner'
  
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [page, setPage] = useState(1)
  
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showAdjustModal, setShowAdjustModal] = useState(null) // null or item object

  const [expandedGroups, setExpandedGroups] = useState({})
  const toggleGroup = (partName) => {
    setExpandedGroups(prev => ({ ...prev, [partName]: !prev[partName] }))
  }

  const { data, isLoading } = useGetInventory({ search, category: categoryFilter, page, limit: 500 })
  const { mutate: createItem, isPending: creating } = useCreateInventoryItem()
  const { mutate: adjustStock, isPending: adjusting } = useRecordStockAdjustment()

  const { register: regItem, handleSubmit: handleItemSubmit, reset: resetItem, formState: { errors: itemErrors } } = useForm({
    resolver: zodResolver(inventorySchema),
    defaultValues: { currentStock: 0, minimumStock: 5, unitPrice: 0, sellingPrice: 0, category: 'Other', brand: '' }
  })

  const { register: regAdj, handleSubmit: handleAdjSubmit, reset: resetAdj, formState: { errors: adjErrors } } = useForm({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { type: 'in', quantity: 1, reason: 'Manual adjustment' }
  })

  const onAddSubmit = (formData) => {
    createItem(formData, {
      onSuccess: () => { setShowCreateModal(false); resetItem() }
    })
  }

  const onAdjustSubmit = (formData) => {
    if (!showAdjustModal) return
    adjustStock({
      inventoryItemId: showAdjustModal._id,
      ...formData
    }, {
      onSuccess: () => { setShowAdjustModal(null); resetAdj() }
    })
  }

  const items = data?.data || []
  const pagination = data?.pagination || {}

  // Group items by partName
  const groupedItems = items.reduce((acc, item) => {
    const name = item.partName || 'Unknown';
    if (!acc[name]) acc[name] = [];
    acc[name].push(item);
    return acc;
  }, {});
  const groupedKeys = Object.keys(groupedItems).sort();

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventory Management</h1>
          <p className="page-sub">Track and manage auto parts and stock</p>
        </div>
        {isManager && (
          <button className="btn-red" onClick={() => setShowCreateModal(true)}>
            + Add New Part
          </button>
        )}
      </div>

      <div className="table-card">
        <div className="table-toolbar">
          <input
            type="text"
            className="search-input"
            placeholder="Search parts by name or number..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1) }}
          />
          <select 
            className="search-input" 
            style={{ maxWidth: '200px' }}
            value={categoryFilter}
            onChange={e => { setCategoryFilter(e.target.value); setPage(1) }}
          >
            <option value="">All Categories</option>
            <option value="Filters">Filters</option>
            <option value="Brakes">Brakes</option>
            <option value="Engine">Engine</option>
            <option value="Fluids">Fluids</option>
            <option value="Tyres">Tyres</option>
            <option value="Other">Other</option>
          </select>
          <span className="table-count">{pagination.total ?? 0} items</span>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="table-th">Part Name</th>
                <th className="table-th">Category</th>
                <th className="table-th">Stock</th>
                <th className="table-th">Selling Price</th>
                <th className="table-th">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i}><td colSpan={5}><div className="skeleton" style={{ height: 44, margin: '4px 0', borderRadius: 8 }} /></td></tr>
                ))
              ) : groupedKeys.length > 0 ? (
                groupedKeys.map(partName => {
                  const group = groupedItems[partName];
                  
                  if (group.length === 1) {
                    const item = group[0];
                    return (
                      <tr key={item._id} className="table-row">
                        <td className="table-cell">
                          <div className="part-name">
                            {item.partName}
                            {item.brand && <span className="part-brand-badge">{item.brand}</span>}
                          </div>
                          <div className="part-number">{item.partNumber || 'No part number'}</div>
                        </td>
                        <td className="table-cell">{item.category}</td>
                        <td className="table-cell">
                          <span className={`badge ${item.currentStock <= item.minimumStock ? 'badge-low-stock' : 'badge-active'}`}>
                            {item.currentStock} in stock
                          </span>
                        </td>
                        <td className="table-cell">LKR {item.sellingPrice?.toLocaleString()}</td>
                        <td className="table-cell">
                          <button className="btn-outline btn-sm" onClick={() => setShowAdjustModal(item)}>
                            Adjust Stock
                          </button>
                        </td>
                      </tr>
                    );
                  } else {
                    const totalStock = group.reduce((sum, i) => sum + i.currentStock, 0);
                    const isLowStock = group.some(i => i.currentStock <= i.minimumStock);
                    const isExpanded = expandedGroups[partName];
                    
                    return (
                      <React.Fragment key={partName}>
                        <tr className="table-row group-header-row" onClick={() => toggleGroup(partName)} style={{ cursor: 'pointer', background: isExpanded ? 'var(--color-surface-2)' : '' }}>
                          <td className="table-cell">
                            <div className="part-name">
                              <span style={{ display: 'inline-block', width: '20px', color: 'var(--color-primary)', fontSize: '0.7rem' }}>
                                {isExpanded ? '▼' : '▶'}
                              </span>
                              {partName}
                              <span className="badge" style={{ background: '#e2e8f0', color: '#475569' }}>{group.length} variants</span>
                            </div>
                          </td>
                          <td className="table-cell">{group[0].category}</td>
                          <td className="table-cell">
                            <span className={`badge ${isLowStock ? 'badge-low-stock' : 'badge-active'}`}>
                              {totalStock} total stock
                            </span>
                          </td>
                          <td className="table-cell">
                            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Multiple prices</span>
                          </td>
                          <td className="table-cell">
                            {/* Empty for parent row */}
                          </td>
                        </tr>
                        {isExpanded && group.map(item => (
                          <tr key={item._id} className="table-row child-row" style={{ background: '#fafafa' }}>
                            <td className="table-cell" style={{ paddingLeft: '3rem' }}>
                              <div className="part-name">
                                {item.brand ? <span className="part-brand-badge" style={{ background: '#fff', border: '1px solid var(--color-border)' }}>{item.brand}</span> : <span className="part-brand-badge">Standard</span>}
                              </div>
                              <div className="part-number">{item.partNumber || 'No part number'}</div>
                            </td>
                            <td className="table-cell"></td>
                            <td className="table-cell">
                              <span className={`badge ${item.currentStock <= item.minimumStock ? 'badge-low-stock' : 'badge-active'}`}>
                                {item.currentStock} in stock
                              </span>
                            </td>
                            <td className="table-cell">LKR {item.sellingPrice?.toLocaleString()}</td>
                            <td className="table-cell">
                              <button className="btn-outline btn-sm" onClick={(e) => { e.stopPropagation(); setShowAdjustModal(item); }}>
                                Adjust Stock
                              </button>
                            </td>
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  }
                })
              ) : (
                <tr><td colSpan={5} className="table-empty">No inventory items found</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {pagination.pages > 1 && (
          <div className="pagination">
            <button className="page-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Prev</button>
            <span className="page-info">Page {page} of {pagination.pages}</span>
            <button className="page-btn" onClick={() => setPage(p => Math.min(pagination.pages, p + 1))} disabled={page === pagination.pages}>Next →</button>
          </div>
        )}
      </div>

      {showCreateModal && (
        <Modal title="Add New Part" onClose={() => { setShowCreateModal(false); resetItem() }}>
          <form onSubmit={handleItemSubmit(onAddSubmit)} className="modal-form">
            <div className="form-group">
              <label className="form-label">Part Name *</label>
              <input className={`form-input-light ${itemErrors.partName ? 'input-error' : ''}`} {...regItem('partName')} />
              {itemErrors.partName && <p className="form-error-light">{itemErrors.partName.message}</p>}
            </div>
            
            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Brand / Specification</label>
                <input className="form-input-light" placeholder="e.g. Castrol, 12V 45Ah" {...regItem('brand')} />
              </div>
              <div className="form-group">
                <label className="form-label">Part Number</label>
                <input className="form-input-light" {...regItem('partNumber')} />
              </div>
            </div>
            
            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Category *</label>
                <select className="form-input-light" {...regItem('category')}>
                  <option value="Filters">Filters</option>
                  <option value="Brakes">Brakes</option>
                  <option value="Engine">Engine</option>
                  <option value="Fluids">Fluids</option>
                  <option value="Tyres">Tyres</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Initial Stock *</label>
                <input type="number" className="form-input-light" {...regItem('currentStock', { valueAsNumber: true })} />
              </div>
              <div className="form-group">
                <label className="form-label">Minimum Stock (Alert) *</label>
                <input type="number" className="form-input-light" {...regItem('minimumStock', { valueAsNumber: true })} />
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Unit Price *</label>
                <input type="number" step="0.01" className="form-input-light" {...regItem('unitPrice', { valueAsNumber: true })} />
              </div>
              <div className="form-group">
                <label className="form-label">Selling Price *</label>
                <input type="number" step="0.01" className="form-input-light" {...regItem('sellingPrice', { valueAsNumber: true })} />
              </div>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn-outline" onClick={() => { setShowCreateModal(false); resetItem() }}>Cancel</button>
              <button type="submit" className="btn-red" disabled={creating}>
                {creating ? 'Saving…' : 'Save Part'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showAdjustModal && (
        <Modal title={`Adjust Stock: ${showAdjustModal.partName}`} onClose={() => { setShowAdjustModal(null); resetAdj() }}>
          <form onSubmit={handleAdjSubmit(onAdjustSubmit)} className="modal-form">
            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Adjustment Type *</label>
                <select className="form-input-light" {...regAdj('type')}>
                  <option value="in">Add Stock (In)</option>
                  <option value="out">Remove Stock (Out)</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Quantity *</label>
                <input type="number" className="form-input-light" min="1" {...regAdj('quantity', { valueAsNumber: true })} />
              </div>
            </div>
            
            <div className="form-group">
              <label className="form-label">Reason *</label>
              <select className="form-input-light" {...regAdj('reason')}>
                <option value="Manual adjustment">Manual adjustment</option>
                <option value="Restock">Restock</option>
                <option value="Used in repair">Used in repair</option>
                <option value="Damaged/Written off">Damaged/Written off</option>
              </select>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn-outline" onClick={() => { setShowAdjustModal(null); resetAdj() }}>Cancel</button>
              <button type="submit" className="btn-red" disabled={adjusting}>
                {adjusting ? 'Processing…' : 'Confirm Adjustment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <style>{`
        .page { padding:2rem; }

        .btn-red { padding:0.5rem 1.25rem; background:var(--color-primary); color:#fff; border:none; border-radius:var(--radius-md); font-size:0.875rem; font-weight:600; cursor:pointer; transition:background var(--transition-base); white-space:nowrap; }
        .btn-red:hover { background:var(--color-primary-hover); }
        .btn-red:disabled { opacity:0.6; cursor:not-allowed; }
        .btn-outline { padding:0.5rem 1.25rem; background:none; color:var(--color-text-secondary); border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; font-weight:500; cursor:pointer; }
        .btn-outline:hover { border-color:var(--color-text-secondary); color:var(--color-text-primary); }
        .btn-sm { padding:0.375rem 0.75rem; font-size:0.75rem; }

        .table-card { background:#fff; border:1px solid var(--color-border); border-radius:var(--radius-lg); overflow:hidden; box-shadow:var(--shadow-sm); }
        .table-toolbar { display:flex; align-items:center; justify-content:space-between; padding:1rem 1.25rem; border-bottom:1px solid var(--color-border); gap:1rem; flex-wrap:wrap; }
        .search-input { flex:1; min-width: 200px; padding:0.5rem 0.875rem; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; color:var(--color-text-primary); outline:none; transition:border-color var(--transition-base); }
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

        .part-name { font-weight:600; color:var(--color-text-primary); display:flex; align-items:center; gap:0.5rem; }
        .part-brand-badge { background:var(--color-surface-3); color:var(--color-text-secondary); font-size:0.65rem; padding:0.15rem 0.5rem; border-radius:var(--radius-full); font-weight:600; letter-spacing:0.02em; }
        .part-number { font-size:0.8rem; color:var(--color-text-muted); }
        
        .badge { display:inline-flex; align-items:center; padding:0.25rem 0.5rem; border-radius:var(--radius-full); font-size:0.75rem; font-weight:600; }
        .badge-active { background:var(--color-success-light); color:var(--color-success); }
        .badge-low-stock { background:var(--color-error-light); color:var(--color-error); }

        .pagination { display:flex; align-items:center; justify-content:center; gap:1rem; padding:1rem; border-top:1px solid var(--color-border); }
        .page-btn { padding:0.375rem 0.875rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:none; font-size:0.8125rem; cursor:pointer; color:var(--color-text-secondary); transition:all var(--transition-fast); }
        .page-btn:hover:not(:disabled) { border-color:var(--color-primary); color:var(--color-primary); }
        .page-btn:disabled { opacity:0.4; cursor:not-allowed; }
        .page-info { font-size:0.8125rem; color:var(--color-text-muted); }

        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:100; padding:1rem; animation:fadeIn 0.15s ease; }
        .modal-card { background:#fff; border-radius:var(--radius-xl); box-shadow:var(--shadow-xl); width:100%; max-width:500px; overflow:hidden; animation:fadeIn 0.2s ease; }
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
        
        .skeleton { background: #e2e8f0; background-image: linear-gradient(90deg, #e2e8f0 0px, #f1f5f9 40px, #e2e8f0 80px); background-size: 200vw 100%; animation: shimmer 1.5s infinite linear; }
        @keyframes shimmer { to { background-position: 200vw 0; } }
      `}</style>
    </div>
  )
}

export default InventoryPage
