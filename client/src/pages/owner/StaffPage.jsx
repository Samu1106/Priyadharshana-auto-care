import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useGetStaff, useCreateStaff, useUpdateStaff, useDeactivateStaff, useResetStaffPassword } from '../../services/userService'

const SPECIALIZATIONS = ['Engine','Electrical','Body Work','Transmission','Brakes','AC & Cooling','Suspension','General']

const staffSchema = z.object({
  name: z.string().min(2, 'Name required'),
  email: z.string().email('Valid email required'),
  password: z.string().min(8, 'Min 8 characters').optional().or(z.literal('')),
  role: z.enum(['owner', 'employee']),
  phone: z.string().optional(),
  specializations: z.array(z.string()).optional(),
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

const ROLE_COLORS = { owner: 'badge-active', employee: 'badge-confirmed' }

const StaffRow = ({ member, onEdit, onDeactivate }) => (
  <tr className="table-row">
    <td className="table-cell">
      <div className="staff-name-cell">
        <div className="staff-avatar">{member.name?.[0]?.toUpperCase()}</div>
        <div>
          <p className="staff-name">{member.name}</p>
          <p className="staff-email">{member.email}</p>
        </div>
      </div>
    </td>
    <td className="table-cell"><span className={`badge ${ROLE_COLORS[member.role]}`}>{member.role === 'employee' ? 'Mechanic' : member.role}</span></td>
    <td className="table-cell">{member.phone || '—'}</td>
    <td className="table-cell">
      <div className="spec-chips">
        {(member.specializations || []).slice(0, 3).map(s => (
          <span key={s} className="spec-chip">{s}</span>
        ))}
        {(member.specializations || []).length > 3 && <span className="spec-chip">+{member.specializations.length - 3}</span>}
        {(member.specializations || []).length === 0 && <span className="text-muted">—</span>}
      </div>
    </td>
    <td className="table-cell">
      <span className={`badge ${member.isActive ? 'badge-completed' : 'badge-cancelled'}`}>
        {member.isActive ? 'Active' : 'Inactive'}
      </span>
    </td>
    <td className="table-cell">
      <div className="row-actions">
        <button className="action-btn" onClick={() => onEdit(member)}>Edit</button>
        {member.isActive && (
          <button className="action-btn action-danger" onClick={() => onDeactivate(member._id)}>Deactivate</button>
        )}
      </div>
    </td>
  </tr>
)

const StaffPage = () => {
  const [showModal, setShowModal] = useState(false)
  const [editingStaff, setEditingStaff] = useState(null)
  const [deactivateModal, setDeactivateModal] = useState(null)
  const [resetConfirmModal, setResetConfirmModal] = useState(null)
  const [filterRole, setFilterRole] = useState('')

  const { data, isLoading } = useGetStaff(filterRole ? { role: filterRole } : {})
  const { mutate: createStaff, isPending: creating } = useCreateStaff()
  const { mutate: updateStaff, isPending: updating } = useUpdateStaff()
  const { mutate: deactivateStaff } = useDeactivateStaff()
  const { mutate: resetStaffPassword, isPending: resettingPwd } = useResetStaffPassword()

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(staffSchema),
    defaultValues: { role: 'employee', specializations: [] },
  })

  const watchedSpecs = watch('specializations') || []

  const openCreate = () => { setEditingStaff(null); reset({ role: 'employee', specializations: [] }); setShowModal(true) }
  const openEdit = (member) => {
    setEditingStaff(member)
    reset({ name: member.name, email: member.email, role: member.role, phone: member.phone || '', specializations: member.specializations || [], password: '' })
    setShowModal(true)
  }
  const closeModal = () => { setShowModal(false); setEditingStaff(null); reset() }

  const toggleSpec = (spec) => {
    const current = watchedSpecs
    setValue('specializations', current.includes(spec) ? current.filter(s => s !== spec) : [...current, spec])
  }

  const onSubmit = (formData) => {
    const payload = { ...formData }
    if (!payload.password) delete payload.password
    if (editingStaff) {
      updateStaff({ id: editingStaff._id, ...payload }, { onSuccess: closeModal })
    } else {
      createStaff(payload, { onSuccess: closeModal })
    }
  }

  const staff = data?.data || []

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Staff Management</h1>
          <p className="page-sub">Manage owner and mechanic accounts</p>
        </div>
        <button id="add-staff-btn" className="btn-red" onClick={openCreate}>+ Add Staff</button>
      </div>

      <div className="table-card">
        <div className="table-toolbar">
          <select id="filter-role" className="filter-select" value={filterRole} onChange={e => setFilterRole(e.target.value)}>
            <option value="">All Roles</option>
            <option value="owner">Owner</option>
            <option value="employee">Mechanic</option>
          </select>
          <span className="table-count">{staff.length} staff members</span>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th className="table-th">Name</th>
                <th className="table-th">Role</th>
                <th className="table-th">Phone</th>
                <th className="table-th">Specializations</th>
                <th className="table-th">Status</th>
                <th className="table-th">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                [...Array(3)].map((_, i) => (
                  <tr key={i}><td colSpan={6}><div className="skeleton" style={{ height: 44, margin: '4px 0' }} /></td></tr>
                ))
              ) : staff.length > 0 ? (
                staff.map(m => <StaffRow key={m._id} member={m} onEdit={openEdit} onDeactivate={(id) => setDeactivateModal(id)} />)
              ) : (
                <tr><td colSpan={6} className="table-empty">No staff found</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deactivate Confirmation Modal */}
      {deactivateModal && (
        <Modal title="Deactivate Staff" onClose={() => setDeactivateModal(null)}>
          <div className="modal-form">
            <p className="text-sm" style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>
              Are you sure you want to deactivate this staff member? They will no longer be able to log in or be assigned to tasks.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-outline" onClick={() => setDeactivateModal(null)}>Cancel</button>
              <button type="button" className="btn-red" onClick={() => { deactivateStaff(deactivateModal); setDeactivateModal(null); }}>Yes, Deactivate</button>
            </div>
          </div>
        </Modal>
      )}



      {showModal && (
        <Modal title={editingStaff ? 'Edit Staff' : 'Add Staff Member'} onClose={closeModal}>
          <form onSubmit={handleSubmit(onSubmit)} className="modal-form">
            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input className={`form-input-light ${errors.name ? 'input-error' : ''}`} placeholder="Staff name" {...register('name')} />
                {errors.name && <p className="form-error-light">{errors.name.message}</p>}
              </div>
              <div className="form-group">
                <label className="form-label">Role *</label>
                <select className="form-input-light" {...register('role')}>
                  <option value="employee">Mechanic</option>
                  <option value="owner">Owner</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Email *</label>
              <input type="email" className={`form-input-light ${errors.email ? 'input-error' : ''}`} placeholder="staff@example.com" {...register('email')} />
              {errors.email && <p className="form-error-light">{errors.email.message}</p>}
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input className="form-input-light" placeholder="07X XXX XXXX" {...register('phone')} />
              </div>
              <div className="form-group">
                {!editingStaff ? (
                  <>
                    <label className="form-label">Password *</label>
                    <input type="password" className={`form-input-light ${errors.password ? 'input-error' : ''}`} placeholder="Min 8 characters" {...register('password')} />
                    {errors.password && <p className="form-error-light">{errors.password.message}</p>}
                  </>
                ) : (
                  <>
                    <label className="form-label">Password</label>
                    <button 
                      type="button" 
                      className="btn-outline" 
                      onClick={() => setResetConfirmModal(editingStaff)}
                      disabled={resettingPwd}
                      style={{ marginTop: '0.15rem' }}
                    >
                      {resettingPwd ? 'Sending email...' : 'Send Password Reset Email'}
                    </button>
                    <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
                      Sends a temporary password to {editingStaff.email}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Specializations</label>
              <div className="spec-selector">
                {SPECIALIZATIONS.map(spec => (
                  <button key={spec} type="button"
                    className={`spec-toggle ${watchedSpecs.includes(spec) ? 'spec-toggle-active' : ''}`}
                    onClick={() => toggleSpec(spec)}>
                    {spec}
                  </button>
                ))}
              </div>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn-outline" onClick={closeModal}>Cancel</button>
              <button type="submit" id="staff-form-submit" className="btn-red" disabled={creating || updating}>
                {creating || updating ? 'Saving…' : editingStaff ? 'Save Changes' : 'Create Account'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Password Reset Confirmation Modal (Rendered after showModal so it appears on top) */}
      {resetConfirmModal && (
        <Modal title="Confirm Password Reset" onClose={() => setResetConfirmModal(null)}>
          <div className="modal-form">
            <p className="text-sm" style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem', lineHeight: '1.5' }}>
              Are you sure you want to reset the password for <strong>{resetConfirmModal.name}</strong>?<br/><br/>
              A new temporary password will be automatically generated and emailed to <strong>{resetConfirmModal.email}</strong>.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn-outline" onClick={() => setResetConfirmModal(null)}>Cancel</button>
              <button type="button" className="btn-red" onClick={() => { resetStaffPassword(resetConfirmModal._id); setResetConfirmModal(null); }}>
                Yes, Send Reset Email
              </button>
            </div>
          </div>
        </Modal>
      )}

      <style>{`
        .page { padding:2rem; }

        .btn-red { padding:0.5rem 1.25rem; background:var(--color-primary); color:#fff; border:none; border-radius:var(--radius-md); font-size:0.875rem; font-weight:600; cursor:pointer; transition:background var(--transition-base); }
        .btn-red:hover { background:var(--color-primary-hover); }
        .btn-red:disabled { opacity:0.6; cursor:not-allowed; }
        .btn-outline { padding:0.5rem 1.25rem; background:none; color:var(--color-text-secondary); border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; font-weight:500; cursor:pointer; }

        .table-card { background:#fff; border:1px solid var(--color-border); border-radius:var(--radius-lg); overflow:hidden; box-shadow:var(--shadow-sm); }
        .table-toolbar { display:flex; align-items:center; justify-content:space-between; padding:1rem 1.25rem; border-bottom:1px solid var(--color-border); gap:1rem; }
        .filter-select { padding:0.5rem 0.75rem; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; color:var(--color-text-primary); outline:none; }
        .filter-select:focus { border-color:var(--color-primary); }
        .table-count { font-size:0.8rem; color:var(--color-text-muted); }
        .table-scroll { overflow-x:auto; }
        .data-table { width:100%; border-collapse:collapse; }
        .table-th { padding:0.75rem 1.25rem; text-align:left; font-size:0.75rem; font-weight:600; color:var(--color-text-secondary); text-transform:uppercase; letter-spacing:0.05em; border-bottom:1px solid var(--color-border); background:var(--color-surface-2); }
        .table-row { border-bottom:1px solid var(--color-border); transition:background var(--transition-fast); }
        .table-row:hover { background:var(--color-surface-2); }
        .table-row:last-child { border-bottom:none; }
        .table-cell { padding:0.875rem 1.25rem; font-size:0.875rem; color:var(--color-text-primary); vertical-align:middle; }
        .table-empty { padding:3rem; text-align:center; color:var(--color-text-muted); font-size:0.9rem; }
        .text-muted { color:var(--color-text-muted); }

        .staff-name-cell { display:flex; align-items:center; gap:0.75rem; }
        .staff-avatar { width:36px; height:36px; border-radius:50%; background:var(--color-primary); color:#fff; font-size:0.875rem; font-weight:700; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
        .staff-name { font-weight:600; }
        .staff-email { font-size:0.8rem; color:var(--color-text-muted); }

        .spec-chips { display:flex; flex-wrap:wrap; gap:0.25rem; }
        .spec-chip { padding:0.15rem 0.5rem; background:var(--color-surface-3); border-radius:var(--radius-full); font-size:0.7rem; color:var(--color-text-secondary); font-weight:500; }

        .row-actions { display:flex; gap:0.5rem; }
        .action-btn { padding:0.3rem 0.75rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:none; font-size:0.8rem; font-weight:500; cursor:pointer; color:var(--color-text-secondary); transition:all var(--transition-fast); }
        .action-btn:hover { border-color:var(--color-primary); color:var(--color-primary); }
        .action-danger:hover { border-color:var(--color-error); color:var(--color-error); }

        /* Modal */
        .modal-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; z-index:100; padding:1rem; }
        .modal-card { background:#fff; border-radius:var(--radius-xl); box-shadow:var(--shadow-xl); width:100%; max-width:520px; overflow:hidden; animation:fadeIn 0.2s ease; }
        .modal-header { display:flex; align-items:center; justify-content:space-between; padding:1.25rem 1.5rem; border-bottom:1px solid var(--color-border); }
        .modal-title { font-size:1.05rem; font-weight:700; color:var(--color-text-primary); }
        .modal-close { background:none; border:none; cursor:pointer; color:var(--color-text-muted); font-size:1rem; }
        .modal-form { padding:1.5rem; display:flex; flex-direction:column; gap:1rem; max-height:70vh; overflow-y:auto; }
        .modal-actions { display:flex; gap:0.75rem; justify-content:flex-end; margin-top:0.5rem; }

        .form-group { display:flex; flex-direction:column; gap:0.375rem; }
        .form-label { font-size:0.8125rem; font-weight:600; color:var(--color-text-primary); }
        .form-input-light { padding:0.5rem 0.75rem; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; color:var(--color-text-primary); outline:none; width:100%; }
        .form-input-light:focus { border-color:var(--color-primary); }
        .input-error { border-color:var(--color-error) !important; }
        .form-error-light { font-size:0.75rem; color:var(--color-error); }
        .form-row-2 { display:grid; grid-template-columns:1fr 1fr; gap:1rem; }

        .spec-selector { display:flex; flex-wrap:wrap; gap:0.5rem; }
        .spec-toggle { padding:0.3rem 0.75rem; border:1px solid var(--color-border); border-radius:var(--radius-full); background:none; font-size:0.8rem; cursor:pointer; color:var(--color-text-secondary); transition:all var(--transition-fast); }
        .spec-toggle:hover { border-color:var(--color-primary); color:var(--color-primary); }
        .spec-toggle-active { background:var(--color-primary-light); border-color:var(--color-primary); color:var(--color-primary); font-weight:600; }
      `}</style>
    </div>
  )
}

export default StaffPage
