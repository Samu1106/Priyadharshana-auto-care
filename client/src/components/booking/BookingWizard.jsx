import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, addDays, parseISO, isToday, isBefore, startOfDay } from 'date-fns'
import { toast } from 'sonner'
import useAuthStore from '../../store/authStore'
import { useGetVehicles, useAddVehicle } from '../../services/vehicleService'
import { useGetSlots, useCreateAppointment } from '../../services/appointmentService'
import { useGetSettings } from '../../services/settingsService'
import { uploadMultipleImages } from '../../lib/cloudinary'

const SERVICES = [
  'Oil Change', 'Brake Service', 'Engine Repair', 'Electrical',
  'AC & Cooling', 'Transmission', 'Suspension', 'Tire Service',
  'Body Work', 'Diagnostics', 'Full Service', 'Other',
]

const SERVICE_ICONS = {
  'Oil Change': '🛢️', 'Brake Service': '🛑', 'Engine Repair': '⚙️',
  'Electrical': '⚡', 'AC & Cooling': '❄️', 'Transmission': '🔩',
  'Suspension': '🔧', 'Tire Service': '🔄', 'Body Work': '🚗',
  'Diagnostics': '🔍', 'Full Service': '✅', 'Other': '📋',
}

const STEPS = ['Date & Time', 'Vehicle & Services', 'Details & Confirm']

// ── Build 14-day calendar grid ────────────────────────────────────────────
const buildCalendarDays = () => {
  const today = new Date()
  return Array.from({ length: 21 }, (_, i) => addDays(today, i + 1))
}

// ─────────────────────────────────────────────────────────────────────────
const BookingWizard = ({ defaultCustomerId, isStaffBooking = false }) => {
  const { user } = useAuthStore()
  const navigate = useNavigate()

  // Wizard state
  const [step, setStep] = useState(0)
  const [formData, setFormData] = useState({
    vehicleId: '',
    services: [],
    date: '',
    timeSlot: '',
    description: '',
    images: [],          // final Cloudinary URLs
  })

  // Image upload state
  const [imageFiles, setImageFiles] = useState([])
  const [uploadProgress, setUploadProgress] = useState({})
  const [isUploading, setIsUploading] = useState(false)

  // Add-vehicle inline mini-form state
  const [showAddVehicle, setShowAddVehicle] = useState(false)
  const [newVehicle, setNewVehicle] = useState({ make: '', model: '', year: new Date().getFullYear(), registrationNumber: '', fuelType: 'Petrol' })

  const customerId = isStaffBooking ? defaultCustomerId : user?._id

  const { data: vehiclesData } = useGetVehicles({ customerId: isStaffBooking ? customerId : undefined })
  const { data: slotsData, isFetching: loadingSlots } = useGetSlots(formData.date)
  const { data: settingsData } = useGetSettings()
  const { mutate: addVehicle, isPending: addingVehicle } = useAddVehicle()
  const { mutate: createAppointment, isPending: booking } = useCreateAppointment()

  const vehicles = vehiclesData?.data || []
  const slots = slotsData?.slots || []
  const workingDays = settingsData?.data?.working_days || [1, 2, 3, 4, 5, 6] // Default to Mon-Sat if not loaded

  // ── Step helpers ──────────────────────────────────────────────────────
  const update = (key, val) => setFormData(prev => ({ ...prev, [key]: val }))

  const toggleService = (service) => {
    setFormData(prev => ({
      ...prev,
      services: prev.services.includes(service)
        ? prev.services.filter(s => s !== service)
        : [...prev.services, service],
    }))
  }

  const canProceedStep0 = formData.date && formData.timeSlot
  const canProceedStep1 = formData.vehicleId && formData.services.length > 0

  // ── Image handling ─────────────────────────────────────────────────────
  const handleImageSelect = useCallback((e) => {
    const files = Array.from(e.target.files || []).slice(0, 5)
    setImageFiles(files)
  }, [])

  const handleImagesDrop = useCallback((e) => {
    e.preventDefault()
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/')).slice(0, 5)
    setImageFiles(files)
  }, [])

  // ── Submit booking ─────────────────────────────────────────────────────
  const handleSubmit = async () => {
    let imageUrls = []

    if (imageFiles.length > 0) {
      setIsUploading(true)
      try {
        imageUrls = await uploadMultipleImages(imageFiles, (idx, pct) => {
          setUploadProgress(prev => ({ ...prev, [idx]: pct }))
        })
      } catch (err) {
        toast.error('Image upload failed. Booking without images.')
      }
      setIsUploading(false)
    }

    const payload = {
      vehicleId: formData.vehicleId,
      date: formData.date,
      timeSlot: formData.timeSlot,
      services: formData.services,
      description: formData.description,
      images: imageUrls,
      ...(isStaffBooking && { customerId }),
    }

    createAppointment(payload, {
      onSuccess: () => navigate('/customer/dashboard'),
    })
  }

  // ── Add vehicle inline ─────────────────────────────────────────────────
  const handleAddVehicle = () => {
    if (!newVehicle.make || !newVehicle.model || !newVehicle.registrationNumber) {
      toast.error('Make, Model, and Registration Number are required')
      return
    }
    const payload = isStaffBooking ? { ...newVehicle, customerId } : newVehicle
    addVehicle(payload, {
      onSuccess: (res) => {
        update('vehicleId', res.data.data._id)
        setShowAddVehicle(false)
        setNewVehicle({ make: '', model: '', year: new Date().getFullYear(), registrationNumber: '', fuelType: 'Petrol' })
      },
    })
  }

  const calendarDays = buildCalendarDays()

  return (
    <div className="wizard-wrap">
      {/* ── Step Indicator ── */}
      <div className="wizard-steps">
        {STEPS.map((label, i) => (
          <div key={i} className={`wizard-step ${i === step ? 'wizard-step-active' : i < step ? 'wizard-step-done' : ''}`}>
            <div className="wizard-step-num">{i < step ? '✓' : i + 1}</div>
            <span className="wizard-step-label">{label}</span>
            {i < STEPS.length - 1 && <div className={`wizard-step-line ${i < step ? 'wizard-step-line-done' : ''}`} />}
          </div>
        ))}
      </div>

      {/* ── Step 1: Vehicle & Services ── */}
      {step === 1 && (
        <div className="wizard-panel animate-fade-in">
          <h2 className="panel-title">Select Your Vehicle</h2>

          {vehicles.length > 0 ? (
            <div className="vehicle-grid">
              {vehicles.map(v => (
                <button key={v._id} type="button"
                  className={`vehicle-card ${formData.vehicleId === v._id ? 'vehicle-card-selected' : ''}`}
                  onClick={() => update('vehicleId', v._id)}>
                  <span className="vehicle-icon">🚗</span>
                  <div className="vehicle-info">
                    <p className="vehicle-name">{v.make} {v.model} ({v.year})</p>
                    <p className="vehicle-reg">{v.registrationNumber}</p>
                    <span className="vehicle-fuel">{v.fuelType}</span>
                  </div>
                  {formData.vehicleId === v._id && <span className="vehicle-check">✓</span>}
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-box">
              <p>🚘</p>
              <p>No vehicles added yet. Add your vehicle to continue.</p>
            </div>
          )}

          {/* Add Vehicle inline */}
          {!showAddVehicle ? (
            <button className="btn-outline-sm" onClick={() => setShowAddVehicle(true)}>+ Add New Vehicle</button>
          ) : (
            <div className="add-vehicle-form">
              <h3 className="panel-subtitle">New Vehicle</h3>
              <div className="form-row-3">
                <div className="form-group"><label className="form-label">Make *</label><input className="form-input-sm" placeholder="Toyota" value={newVehicle.make} onChange={e => setNewVehicle(p => ({ ...p, make: e.target.value }))} /></div>
                <div className="form-group"><label className="form-label">Model *</label><input className="form-input-sm" placeholder="Corolla" value={newVehicle.model} onChange={e => setNewVehicle(p => ({ ...p, model: e.target.value }))} /></div>
                <div className="form-group"><label className="form-label">Year</label><input type="number" className="form-input-sm" value={newVehicle.year} onChange={e => setNewVehicle(p => ({ ...p, year: Number(e.target.value) }))} /></div>
              </div>
              <div className="form-row-2">
                <div className="form-group"><label className="form-label">Registration No. *</label><input className="form-input-sm" placeholder="ABC-1234" value={newVehicle.registrationNumber} onChange={e => setNewVehicle(p => ({ ...p, registrationNumber: e.target.value.toUpperCase() }))} /></div>
                <div className="form-group"><label className="form-label">Fuel Type</label>
                  <select className="form-input-sm" value={newVehicle.fuelType} onChange={e => setNewVehicle(p => ({ ...p, fuelType: e.target.value }))}>
                    {['Petrol', 'Diesel', 'Hybrid', 'Electric'].map(f => <option key={f}>{f}</option>)}
                  </select>
                </div>
              </div>
              <div className="btn-row">
                <button className="btn-outline-sm" onClick={() => setShowAddVehicle(false)}>Cancel</button>
                <button className="btn-primary-sm" onClick={handleAddVehicle} disabled={addingVehicle}>{addingVehicle ? 'Adding…' : 'Add Vehicle'}</button>
              </div>
            </div>
          )}

          {/* Services */}
          <h2 className="panel-title" style={{ marginTop: '2rem' }}>Select Services Needed</h2>
          
          <div className="diagnostic-policy-banner">
            <strong>Diagnostic & Service Request Policy:</strong> Service labour charges and required fluid capacities are determined upon physical vehicle inspection. Required spare parts will be dispatched for your digital approval before installation.
          </div>

          <div className="services-grid">
            {SERVICES.map(service => (
              <button key={service} type="button"
                className={`service-chip ${formData.services.includes(service) ? 'service-chip-selected' : ''}`}
                onClick={() => toggleService(service)}>
                <div className="service-chip-content">
                  <span className="service-chip-name"><span>{SERVICE_ICONS[service]}</span> {service}</span>
                  <span className="service-chip-price">Price upon inspection</span>
                </div>
                {formData.services.includes(service) && <span className="chip-check">✓</span>}
              </button>
            ))}
          </div>

          <div className="wizard-footer" style={{ justifyContent: 'space-between' }}>
            <button className="btn-back" onClick={() => setStep(0)}>← Back</button>
            <button className="btn-next" onClick={() => setStep(2)} disabled={!canProceedStep1}>
              Next: Add Details →
            </button>
          </div>
        </div>
      )}

      {/* ── Step 0: Date & Time ── */}
      {step === 0 && (
        <div className="wizard-panel animate-fade-in">
          <h2 className="panel-title">Select a Date</h2>
          <div className="calendar-grid">
            {calendarDays.map(day => {
              const dateStr = format(day, 'yyyy-MM-dd')
              const isSelected = formData.date === dateStr
              const dayNum = day.getDay()
              const isClosed = !workingDays.includes(dayNum)
              return (
                <button key={dateStr} type="button" disabled={isClosed}
                  className={`calendar-day ${isSelected ? 'calendar-day-selected' : ''} ${isClosed ? 'calendar-day-closed' : ''}`}
                  onClick={() => { update('date', dateStr); update('timeSlot', '') }}>
                  <span className="cal-day-name">{format(day, 'EEE')}</span>
                  <span className="cal-day-num">{format(day, 'd')}</span>
                  <span className="cal-month">{format(day, 'MMM')}</span>
                  {isClosed && <span className="cal-closed">Closed</span>}
                </button>
              )
            })}
          </div>

          {formData.date && (
            <>
              <h2 className="panel-title" style={{ marginTop: '2rem' }}>Select a Time Slot</h2>
              {loadingSlots ? (
                <div className="slots-loading">
                  {[...Array(8)].map((_, i) => <div key={i} className="skeleton" style={{ height: 60, borderRadius: 10 }} />)}
                </div>
              ) : slots.length === 0 ? (
                <div className="empty-box"><p>Workshop is closed on this day.</p></div>
              ) : (
                <div className="slots-grid">
                  {slots.map(s => (
                    <button key={s.slot} type="button" disabled={s.isFull}
                      className={`slot-card ${formData.timeSlot === s.slot ? 'slot-card-selected' : ''} ${s.isFull ? 'slot-card-full' : ''}`}
                      onClick={() => update('timeSlot', s.slot)}>
                      <span className="slot-time">{s.slot}</span>
                      <div className="slot-bar-wrap">
                        <div className="slot-bar" style={{ width: `${((s.capacity - s.available) / s.capacity) * 100}%`, background: s.isFull ? '#dc2626' : s.available <= 1 ? '#d97706' : '#16a34a' }} />
                      </div>
                      <span className={`slot-avail ${s.isFull ? 'slot-full-text' : s.available <= 1 ? 'slot-warn-text' : 'slot-ok-text'}`}>
                        {s.isFull ? 'Full' : `${s.available} slot${s.available !== 1 ? 's' : ''} left`}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          <div className="wizard-footer" style={{ justifyContent: 'flex-end' }}>
            <button className="btn-next" onClick={() => setStep(1)} disabled={!canProceedStep0}>
              Next: Vehicle Details →
            </button>
          </div>
        </div>
      )}

      {/* ── Step 2: Details & Confirm ── */}
      {step === 2 && (
        <div className="wizard-panel animate-fade-in">
          <h2 className="panel-title">Describe the Issue <span className="optional-label">(optional)</span></h2>
          <textarea className="description-area" rows={4}
            placeholder="Describe any symptoms, sounds, or specific concerns you've noticed…"
            value={formData.description}
            onChange={e => update('description', e.target.value)}
          />

          <h2 className="panel-title" style={{ marginTop: '1.5rem' }}>Upload Vehicle Photos <span className="optional-label">(optional, max 5)</span></h2>
          <div className="dropzone"
            onDragOver={e => e.preventDefault()}
            onDrop={handleImagesDrop}
            onClick={() => document.getElementById('image-upload').click()}>
            {imageFiles.length > 0 ? (
              <div className="image-previews">
                {imageFiles.map((file, i) => (
                  <div key={i} className="image-thumb" onClick={(e) => e.stopPropagation()}>
                    <img src={URL.createObjectURL(file)} alt={file.name} />
                    <button 
                      type="button" 
                      className="thumb-remove" 
                      onClick={(e) => {
                        e.stopPropagation();
                        setImageFiles(prev => prev.filter((_, idx) => idx !== i));
                      }}
                      title="Remove image"
                    >
                      ×
                    </button>
                    {uploadProgress[i] !== undefined && uploadProgress[i] < 100 && (
                      <div className="thumb-progress">
                        <div className="thumb-progress-bar" style={{ width: `${uploadProgress[i]}%` }} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="dropzone-placeholder">
                <span>📷</span>
                <p>Drag & drop photos here, or <strong>click to browse</strong></p>
                <p className="drop-sub">JPG, PNG, WEBP • Max 5 photos</p>
              </div>
            )}
            <input id="image-upload" type="file" accept="image/*" multiple style={{ display: 'none' }} onChange={handleImageSelect} />
          </div>

          {/* Booking Summary */}
          <div className="summary-card">
            <h3 className="summary-title">Booking Summary</h3>
            {(() => {
              const vehicle = vehicles.find(v => v._id === formData.vehicleId)
              return (
                <div className="summary-rows">
                  <div className="summary-row"><span>Vehicle</span><strong>{vehicle ? `${vehicle.make} ${vehicle.model} (${vehicle.registrationNumber})` : '—'}</strong></div>
                  <div className="summary-row"><span>Services</span><strong>{formData.services.join(', ')}</strong></div>
                  <div className="summary-row"><span>Estimated Cost</span><strong>Determined after inspection</strong></div>
                  <div className="summary-row"><span>Date</span><strong>{formData.date ? format(parseISO(formData.date), 'EEEE, d MMMM yyyy') : '—'}</strong></div>
                  <div className="summary-row"><span>Time Slot</span><strong>{formData.timeSlot}</strong></div>
                </div>
              )
            })()}
          </div>

          <div className="wizard-footer">
            <button className="btn-back" onClick={() => setStep(1)}>← Back</button>
            <button className="btn-confirm" onClick={handleSubmit} disabled={booking || isUploading}>
              {isUploading ? '📤 Uploading photos…' : booking ? '⏳ Booking…' : '✅ Confirm Booking'}
            </button>
          </div>
        </div>
      )}

      <style>{`
        .wizard-wrap { max-width: 860px; margin: 0 auto; font-family: 'Inter', system-ui, -apple-system, sans-serif; -webkit-font-smoothing: antialiased; color: #0f172a; }

        /* Steps */
        .wizard-steps { display:flex; align-items:center; margin-bottom:2rem; position:relative; }
        .wizard-step { display:flex; align-items:center; flex:1; position:relative; }
        .wizard-step:last-child { flex:0; }
        .wizard-step-num { width:32px; height:32px; border-radius:50%; background:var(--color-border); color:var(--color-text-muted); font-size:0.8rem; font-weight:700; display:flex; align-items:center; justify-content:center; flex-shrink:0; transition:all var(--transition-base); }
        .wizard-step-active .wizard-step-num { background:var(--color-primary); color:#fff; box-shadow:0 0 0 4px rgba(220,38,38,0.2); }
        .wizard-step-done .wizard-step-num { background:var(--color-success); color:#fff; }
        .wizard-step-label { margin-left:0.5rem; font-size:0.8rem; font-weight:600; color:var(--color-text-muted); white-space:nowrap; }
        .wizard-step-active .wizard-step-label { color:#1e293b; font-weight:800; }
        .wizard-step-done .wizard-step-label { color:var(--color-success); }
        .wizard-step-line { flex:1; height:2px; background:var(--color-border); margin:0 0.75rem; transition:background var(--transition-slow); }
        .wizard-step-line-done { background:var(--color-success); }

        /* Panel */
        .wizard-panel { background:#fff; border:1px solid var(--color-border); border-radius:var(--radius-xl); padding:2rem; box-shadow:var(--shadow-sm); }
        .panel-title { font-size:1.1rem; font-weight:700; color:var(--color-text-primary); margin-bottom:1rem; }
        .panel-subtitle { font-size:0.9rem; font-weight:700; color:var(--color-text-primary); margin-bottom:0.75rem; }
        .optional-label { font-size:0.75rem; font-weight:400; color:var(--color-text-muted); }

        /* Vehicle grid */
        .vehicle-grid { display:flex; flex-direction:column; gap:0.5rem; margin-bottom:1rem; }
        .vehicle-card { display:flex; align-items:center; gap:1rem; padding:1rem 1.25rem; border:2px solid var(--color-border); border-radius:var(--radius-lg); cursor:pointer; background:#fff; transition:all var(--transition-base); text-align:left; }
        .vehicle-card:hover { border-color:#93c5fd; background:#eff6ff; }
        .vehicle-card-selected { border-color:#3b82f6 !important; background:#eff6ff !important; box-shadow: 0 4px 6px -1px rgba(59, 130, 246, 0.1); }
        .vehicle-icon { font-size:1.5rem; }
        .vehicle-info { flex:1; }
        .vehicle-name { font-size:0.9375rem; font-weight:600; color:var(--color-text-primary); }
        .vehicle-reg { font-size:0.8rem; color:var(--color-text-secondary); font-family:monospace; }
        .vehicle-fuel { font-size:0.7rem; background:var(--color-surface-3); padding:0.15rem 0.5rem; border-radius:var(--radius-full); color:var(--color-text-secondary); }
        .vehicle-check { width:24px; height:24px; border-radius:50%; background:#3b82f6; color:#fff; display:flex; align-items:center; justify-content:center; font-size:0.75rem; font-weight:700; flex-shrink:0; }

        /* Add vehicle form */
        .add-vehicle-form { background:var(--color-surface-2); border:1px solid var(--color-border); border-radius:var(--radius-lg); padding:1.25rem; margin-top:0.75rem; }
        .form-row-3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:0.75rem; margin-bottom:0.75rem; }
        .form-row-2 { display:grid; grid-template-columns:1fr 1fr; gap:0.75rem; margin-bottom:0.75rem; }
        .form-group { display:flex; flex-direction:column; gap:0.3rem; }
        .form-label { font-size:0.78rem; font-weight:600; color:var(--color-text-primary); }
        .form-input-sm { padding:0.45rem 0.65rem; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.875rem; color:var(--color-text-primary); outline:none; width:100%; }
        .form-input-sm:focus { border-color:var(--color-primary); }
        .btn-row { display:flex; gap:0.5rem; justify-content:flex-end; margin-top:0.5rem; }
        .btn-outline-sm { padding:0.4rem 1rem; border:1px solid var(--color-border); border-radius:var(--radius-md); background:none; font-size:0.8125rem; cursor:pointer; color:var(--color-text-secondary); margin-top:0.75rem; }
        .btn-primary-sm { padding:0.4rem 1rem; border:none; border-radius:var(--radius-md); background:var(--color-primary); color:#fff; font-size:0.8125rem; cursor:pointer; font-weight:600; }
        .btn-primary-sm:disabled { opacity:0.6; cursor:not-allowed; }

        /* Services */
        .diagnostic-policy-banner { background: #eff6ff; border-left: 4px solid #3b82f6; padding: 1rem; border-radius: 0 var(--radius-md) var(--radius-md) 0; font-size: 0.85rem; color: #334155; margin-bottom: 1.5rem; line-height: 1.5; }
        .diagnostic-policy-banner strong { color: #1e3a8a; display: block; margin-bottom: 0.25rem; font-size: 0.9rem; }
        .services-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(170px,1fr)); gap:0.5rem; }
        .service-chip { display:flex; align-items:center; gap:0.5rem; padding:0.625rem 0.875rem; border:2px solid var(--color-border); border-radius:var(--radius-lg); background:#fff; cursor:pointer; font-size:0.875rem; font-weight:500; color:var(--color-text-secondary); transition:all var(--transition-fast); text-align:left; position:relative; }
        .service-chip:hover { border-color:#93c5fd; color:var(--color-text-primary); }
        .service-chip-selected { border-color:#3b82f6; background:#eff6ff; color:#1d4ed8; font-weight:600; box-shadow: 0 2px 4px rgba(59, 130, 246, 0.1); }
        .service-chip-content { display:flex; flex-direction:column; gap:0.25rem; }
        .service-chip-name { display:flex; align-items:center; gap:0.5rem; }
        .service-chip-price { font-size:0.7rem; color:var(--color-text-muted); font-style:italic; }
        .service-chip-selected .service-chip-price { color:#2563eb; }
        .chip-check { margin-left:auto; font-size:0.75rem; }

        /* Calendar */
        .calendar-grid { display:grid; grid-template-columns:repeat(7,1fr); gap:0.375rem; }
        .calendar-day { display:flex; flex-direction:column; align-items:center; gap:0.1rem; padding:0.5rem 0.25rem; border:2px solid var(--color-border); border-radius:var(--radius-lg); cursor:pointer; background:#fff; transition:all var(--transition-fast); }
        .calendar-day:hover:not(:disabled) { border-color:#93c5fd; background:#eff6ff; }
        .calendar-day-selected { border-color:#2563eb !important; background:#3b82f6 !important; box-shadow: 0 4px 6px -1px rgba(59, 130, 246, 0.2); }
        .calendar-day-selected .cal-day-name, .calendar-day-selected .cal-day-num, .calendar-day-selected .cal-month { color:#fff !important; }
        .calendar-day-closed { opacity:0.4; cursor:not-allowed; }
        .cal-day-name { font-size:0.65rem; color:var(--color-text-muted); text-transform:uppercase; font-weight:600; }
        .cal-day-num { font-size:1.1rem; font-weight:800; color:var(--color-text-primary); line-height:1; }
        .cal-month { font-size:0.65rem; color:var(--color-text-muted); }
        .cal-closed { font-size:0.55rem; color:var(--color-error); font-weight:600; }

        /* Slots */
        .slots-loading { display:grid; grid-template-columns:repeat(auto-fill,minmax(140px,1fr)); gap:0.5rem; }
        .slots-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(140px,1fr)); gap:0.5rem; }
        .slot-card { display:flex; flex-direction:column; align-items:center; gap:0.375rem; padding:0.875rem 0.5rem; border:2px solid var(--color-border); border-radius:var(--radius-lg); cursor:pointer; background:#fff; transition:all var(--transition-fast); }
        .slot-card:hover:not(:disabled) { border-color:#93c5fd; }
        .slot-card-selected { border-color:#3b82f6 !important; background:#eff6ff !important; box-shadow: 0 2px 4px rgba(59, 130, 246, 0.1); }
        .slot-card-full { opacity:0.5; cursor:not-allowed; }
        .slot-time { font-size:0.875rem; font-weight:700; color:var(--color-text-primary); }
        .slot-bar-wrap { width:80%; height:4px; background:var(--color-surface-3); border-radius:var(--radius-full); overflow:hidden; }
        .slot-bar { height:100%; border-radius:var(--radius-full); transition:width var(--transition-base); }
        .slot-avail { font-size:0.7rem; font-weight:600; }
        .slot-ok-text { color:var(--color-success); }
        .slot-warn-text { color:var(--color-warning); }
        .slot-full-text { color:var(--color-error); }

        /* Description */
        .description-area { width:100%; padding:0.75rem 1rem; border:1px solid var(--color-border); border-radius:var(--radius-lg); font-size:0.9375rem; color:var(--color-text-primary); outline:none; resize:vertical; min-height:100px; font-family:inherit; transition:border-color var(--transition-base); }
        .description-area:focus { border-color:#3b82f6; box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1); }

        /* Dropzone */
        .dropzone { border:2px dashed var(--color-border); border-radius:var(--radius-lg); padding:1.5rem; text-align:center; cursor:pointer; transition:all var(--transition-base); margin-bottom:1.5rem; }
        .dropzone:hover { border-color:#3b82f6; background:#eff6ff; }
        .dropzone-placeholder span { font-size:2.5rem; display:block; margin-bottom:0.5rem; }
        .dropzone-placeholder p { font-size:0.875rem; color:var(--color-text-secondary); }
        .drop-sub { font-size:0.75rem; color:var(--color-text-muted); margin-top:0.25rem; }
        .image-previews { display:flex; flex-wrap:wrap; gap:0.5rem; justify-content:center; }
        .image-thumb { position:relative; width:80px; height:80px; border-radius:var(--radius-md); overflow:hidden; }
        .image-thumb img { width:100%; height:100%; object-fit:cover; }
        .thumb-remove { position:absolute; top:4px; right:4px; width:20px; height:20px; border-radius:50%; background:rgba(0,0,0,0.6); color:#fff; font-size:14px; font-weight:bold; border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; line-height:1; transition:background 0.2s; }
        .thumb-remove:hover { background:var(--color-error); }
        .thumb-progress { position:absolute; bottom:0; left:0; right:0; height:4px; background:rgba(0,0,0,0.2); }
        .thumb-progress-bar { height:100%; background:#3b82f6; }

        /* Summary */
        .summary-card { background:var(--color-surface-2); border:1px solid var(--color-border); border-radius:var(--radius-lg); padding:1.25rem; }
        .summary-title { font-size:0.9rem; font-weight:700; color:var(--color-text-primary); margin-bottom:0.875rem; }
        .summary-rows { display:flex; flex-direction:column; gap:0.625rem; }
        .summary-row { display:flex; justify-content:space-between; align-items:flex-start; gap:1rem; font-size:0.875rem; }
        .summary-row span { color:var(--color-text-secondary); flex-shrink:0; }
        .summary-row strong { color:var(--color-text-primary); text-align:right; }

        /* Footer Nav */
        .wizard-footer { display:flex; justify-content:space-between; align-items:center; margin-top:2rem; padding-top:1.5rem; border-top:1px solid var(--color-border); }
        .wizard-est-total { display:flex; flex-direction:column; }
        .wizard-est-label { font-size:0.75rem; color:var(--color-text-muted); text-transform:uppercase; font-weight:600; letter-spacing:0.05em; }
        .wizard-est-value { font-size:1.25rem; font-weight:800; color:var(--color-text-primary); }
        .btn-next, .btn-confirm { padding:0.625rem 1.5rem; background:var(--color-primary); color:#fff; border:none; border-radius:var(--radius-md); font-size:0.9375rem; font-weight:600; cursor:pointer; transition:all var(--transition-base); box-shadow:0 4px 12px rgba(220,38,38,0.3); }
        .btn-next:hover:not(:disabled), .btn-confirm:hover:not(:disabled) { background:var(--color-primary-hover); transform:translateY(-1px); }
        .btn-next:disabled, .btn-confirm:disabled { opacity:0.5; cursor:not-allowed; transform:none; }
        .btn-back { padding:0.625rem 1.25rem; background:none; border:1px solid var(--color-border); border-radius:var(--radius-md); font-size:0.9rem; font-weight:500; cursor:pointer; color:var(--color-text-secondary); transition:all var(--transition-base); }
        .btn-back:hover { border-color:var(--color-text-secondary); color:var(--color-text-primary); }

        .empty-box { text-align:center; padding:2rem; color:var(--color-text-muted); font-size:0.9rem; }
        .empty-box p:first-child { font-size:2rem; margin-bottom:0.5rem; }

        @media (max-width: 640px) {
          .calendar-grid { grid-template-columns:repeat(4,1fr); }
          .form-row-3 { grid-template-columns:1fr 1fr; }
          .wizard-step-label { display:none; }
        }
      `}</style>
    </div>
  )
}

export default BookingWizard
