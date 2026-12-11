import React, { useState, useEffect, useRef } from 'react'
import { useGetSettings, useUpdateSetting } from '../../services/settingsService'
import { useUpdatePassword, useUpdateProfilePhoto, useUpdateProfile } from '../../services/authService'
import useAuthStore from '../../store/authStore'
import { uploadToCloudinary } from '../../lib/cloudinary'
import { toast } from 'sonner'
import { UserCircle, Settings, Key, Phone, Mail, User as UserIcon, 
  MapPin, Edit3, Image as ImageIcon, CheckCircle, Smartphone, Info, Lock
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) {
      return <div style={{padding:'2rem', color:'red'}}><h1>Render Error</h1><pre>{this.state.error?.toString()}</pre></div>;
    }
    return this.props.children;
  }
}

const SettingsPageContent = () => {
  const { user } = useAuthStore()
  const isOwner = user?.role === 'owner'
  
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') || 'profile'
  
  const [activeTab, setActiveTab] = useState(initialTab)
  
  useEffect(() => {
    const urlTab = searchParams.get('tab')
    if (urlTab && urlTab !== activeTab) {
      setActiveTab(urlTab)
    }
  }, [searchParams])

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    setSearchParams({ tab })
  }
  
  // -- System Settings State --
  const { data: settingsData, isLoading: settingsLoading } = useGetSettings({ enabled: isOwner })
  const { mutateAsync: updateSettingAsync } = useUpdateSetting()
  const [formValues, setFormValues] = useState({})
  const [sysTab, setSysTab] = useState('business') // 'business', 'operations', 'financial'
  const [isSavingAll, setIsSavingAll] = useState(false)

  useEffect(() => {
    if (settingsData?.raw && isOwner) {
      const initial = {}
      settingsData.raw.forEach(s => { initial[s.key] = s.value })
      setFormValues(initial)
    }
  }, [settingsData, isOwner])

  const handleSaveAll = async () => {
    setIsSavingAll(true)
    let hasChanges = false
    try {
      const promises = []
      settingsData?.raw?.forEach(setting => {
        const newVal = formValues[setting.key]
        if (newVal !== undefined) {
          if (JSON.stringify(newVal) !== JSON.stringify(setting.value)) {
             promises.push(updateSettingAsync({ key: setting.key, value: newVal }))
             hasChanges = true
          }
        }
      })
      
      if (hasChanges) {
        await Promise.all(promises)
        toast.success('All settings saved successfully')
      } else {
        toast.info('No changes to save')
      }
    } catch (error) {
      toast.error('Failed to save some settings')
    } finally {
      setIsSavingAll(false)
    }
  }

  const handleSettingChange = (key, value) => setFormValues(prev => ({ ...prev, [key]: value }))

  // -- Profile Settings State --
  const { mutate: updatePassword, isPending: passwordUpdating } = useUpdatePassword()
  const { mutate: updatePhoto } = useUpdateProfilePhoto()
  const { mutate: updateProfile, isPending: profileUpdating } = useUpdateProfile()
  
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' })
  const [isUploading, setIsUploading] = useState(false)
  
  const [isEditingContact, setIsEditingContact] = useState(false)
  const [contactForm, setContactForm] = useState({ phone: user?.phone || '', email: user?.email || '' })
  
  const fileInputRef = useRef(null)

  const handlePasswordSubmit = (e) => {
    e.preventDefault()
    if (pwForm.newPassword !== pwForm.confirmPassword) return toast.error('Passwords do not match')
    updatePassword(
      { currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword },
      { onSuccess: () => setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' }) }
    )
  }

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsUploading(true)
    try {
      const url = await uploadToCloudinary(file)
      updatePhoto({ photoUrl: url })
    } catch (err) {
      toast.error('Failed to upload image')
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const settingsList = settingsData?.raw || []

  // Split name for display
  const nameParts = user?.name?.split(' ') || ['User']
  const firstName = nameParts[0]
  const lastName = nameParts.slice(1).join(' ') || ''

  return (
    <div className="settings-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">{isOwner && activeTab === 'system' ? 'System Settings' : 'My Profile'}</h1>
          <p className="page-sub">
            {isOwner && activeTab === 'system' 
              ? 'Manage your business preferences and operational details.' 
              : 'Manage your account details and security settings.'}
          </p>
        </div>
        {isOwner && activeTab === 'system' && (
          <button 
            className="btn-primary global-save-btn" 
            onClick={handleSaveAll}
            disabled={isSavingAll}
          >
            {isSavingAll ? 'Saving...' : 'Save All Changes'}
          </button>
        )}
      </div>



      {activeTab === 'profile' && (
        <div className="profile-grid">
          {/* Left Column */}
          <div className="profile-left-col">
            {/* Avatar & Name Card */}
            <div className="std-card profile-summary-card">
              <div className="avatar-wrapper">
                <div className="avatar-circle">
                  {user?.profilePhoto ? (
                    <img src={user.profilePhoto} alt="Profile" className="profile-img" />
                  ) : (
                    <span className="avatar-initial">{user?.name?.[0]?.toUpperCase()}</span>
                  )}
                  <button 
                    className="avatar-edit-btn" 
                    onClick={() => fileInputRef.current?.click()}
                    title="Change Photo"
                    disabled={isUploading}
                  >
                    <Edit3 size={14} />
                  </button>
                  <input type="file" hidden ref={fileInputRef} accept="image/*" onChange={handlePhotoUpload} />
                </div>
              </div>
              <div className="profile-summary-info">
                <h2>{user?.name}</h2>
                <div className="email-display">
                  <Mail size={14} /> {user?.email || 'N/A'}
                </div>
                <div className="role-badge">{user?.role === 'employee' ? 'MECHANIC' : user?.role.toUpperCase()}</div>
              </div>
            </div>

            {/* Contact Info Card */}
            <div className="std-card contact-info-card">
              <div className="card-header-small" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Info size={16} /> CONTACT INFORMATION</div>
                {!isEditingContact ? (
                  <button className="text-btn" onClick={() => setIsEditingContact(true)}><Edit3 size={14} /> Edit</button>
                ) : (
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="text-btn" onClick={() => setIsEditingContact(false)}>Cancel</button>
                    <button 
                      className="btn-primary" 
                      style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }}
                      disabled={profileUpdating}
                      onClick={() => {
                        updateProfile({ phone: contactForm.phone, email: contactForm.email }, {
                          onSuccess: () => setIsEditingContact(false)
                        })
                      }}
                    >
                      {profileUpdating ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                )}
              </div>
              <div className="contact-info-content">
                <div className="contact-detail">
                  <label>PRIMARY PHONE</label>
                  {!isEditingContact ? (
                    <p>{user?.phone || 'Not provided'}</p>
                  ) : (
                    <input 
                      type="text" 
                      className="std-input" 
                      style={{ padding: '0.5rem', marginTop: '0.25rem', fontSize: '0.9rem' }}
                      value={contactForm.phone} 
                      onChange={e => setContactForm({ ...contactForm, phone: e.target.value })} 
                      placeholder="Phone number"
                    />
                  )}
                </div>
                <div className="contact-detail">
                  <label>EMAIL ADDRESS</label>
                  {!isEditingContact ? (
                    <p>{user?.email || 'Not provided'}</p>
                  ) : (
                    <input 
                      type="email" 
                      className="std-input" 
                      style={{ padding: '0.5rem', marginTop: '0.25rem', fontSize: '0.9rem' }}
                      value={contactForm.email} 
                      onChange={e => setContactForm({ ...contactForm, email: e.target.value })} 
                      placeholder="Email address"
                    />
                  )}
                </div>
                {isOwner && (
                  <div className="contact-detail">
                    <label>SECONDARY PHONE</label>
                    <p>0703195871</p>
                  </div>
                )}
                {user?.role === 'employee' && (
                  <div className="contact-detail">
                    <label>SPECIALIZATIONS</label>
                    <div className="spec-badges">
                      {user?.specializations?.length > 0 ? (
                        user.specializations.map(spec => (
                          <span key={spec} className="spec-badge">{spec}</span>
                        ))
                      ) : (
                        <p>None specified</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="profile-right-col">
            {/* Security Settings Card */}
            <div className="std-card security-card">
              <div className="card-header-large">
                <div className="icon-box"><Lock size={18} /></div>
                <h3>Security Settings</h3>
              </div>
              
              <form onSubmit={handlePasswordSubmit} className="security-form">
                <div className="form-group">
                  <label>Current Password</label>
                  <input 
                    type="password" 
                    required 
                    placeholder="Enter current password"
                    value={pwForm.currentPassword} 
                    onChange={e => setPwForm(p => ({ ...p, currentPassword: e.target.value }))} 
                    className="std-input"
                  />
                </div>
                <div className="form-group">
                  <label>New Password</label>
                  <input 
                    type="password" 
                    required 
                    placeholder="Minimum 8 characters"
                    value={pwForm.newPassword} 
                    onChange={e => setPwForm(p => ({ ...p, newPassword: e.target.value }))} 
                    className="std-input"
                  />
                </div>
                <div className="form-group">
                  <label>Confirm Password</label>
                  <input 
                    type="password" 
                    required 
                    placeholder="Re-enter new password"
                    value={pwForm.confirmPassword} 
                    onChange={e => setPwForm(p => ({ ...p, confirmPassword: e.target.value }))} 
                    className="std-input"
                  />
                </div>
                
                <div className="form-actions">
                  <button type="submit" className="btn-primary" disabled={passwordUpdating}>
                    {passwordUpdating ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'system' && isOwner && (
        <div className="system-settings-wrapper">
          {settingsLoading ? (
            <div className="p-8 text-center text-gray-500">Loading settings...</div>
          ) : (
            <div className="sys-dashboard-layout">
              {/* Horizontal Tabs */}
              <div className="sys-horizontal-tabs">
                <button 
                  className={`sys-tab-pill ${sysTab === 'business' ? 'active' : ''}`}
                  onClick={() => setSysTab('business')}
                >
                  <Settings size={16} /> Business Details
                </button>
                <button 
                  className={`sys-tab-pill ${sysTab === 'operations' ? 'active' : ''}`}
                  onClick={() => setSysTab('operations')}
                >
                  <CheckCircle size={16} /> Operations
                </button>
                <button 
                  className={`sys-tab-pill ${sysTab === 'financial' ? 'active' : ''}`}
                  onClick={() => setSysTab('financial')}
                >
                  <Info size={16} /> Financial
                </button>
              </div>

              {/* Main Content Area */}
              <div className="sys-content std-card">
                <div className="sys-form-grid">
                  {settingsList
                    .filter(setting => {
                      if (sysTab === 'business') return ['shop_name', 'shop_address', 'shop_phone', 'currency'].includes(setting.key)
                      if (sysTab === 'operations') return ['slot_capacity', 'working_hours', 'working_days'].includes(setting.key)
                      if (sysTab === 'financial') return ['tax_rate'].includes(setting.key)
                      return false
                    })
                    .map(setting => (
                      <div key={setting._id} className="sys-form-group">
                        <label>{setting.key.replace(/_/g, ' ')}</label>
                        <p className="sys-setting-desc">{setting.description}</p>
                        
                        {setting.key === 'working_days' ? (
                          <div className="days-checkboxes">
                            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, idx) => {
                              const currentDays = formValues['working_days'] || []
                              const isChecked = currentDays.includes(idx)
                              return (
                                <label key={day} className="day-checkbox">
                                  <input 
                                    type="checkbox" 
                                    checked={isChecked}
                                    onChange={(e) => {
                                      const newDays = e.target.checked 
                                        ? [...currentDays, idx].sort()
                                        : currentDays.filter(d => d !== idx)
                                      handleSettingChange('working_days', newDays)
                                    }}
                                  />
                                  {day}
                                </label>
                              )
                            })}
                          </div>
                        ) : setting.key === 'working_hours' ? (
                          <div className="hours-inputs">
                            <input 
                              type="time" 
                              className="std-input small-input"
                              value={formValues['working_hours']?.start || ''}
                              onChange={(e) => handleSettingChange('working_hours', { ...formValues['working_hours'], start: e.target.value })}
                            />
                            <span>to</span>
                            <input 
                              type="time" 
                              className="std-input small-input"
                              value={formValues['working_hours']?.end || ''}
                              onChange={(e) => handleSettingChange('working_hours', { ...formValues['working_hours'], end: e.target.value })}
                            />
                          </div>
                        ) : (
                          <input
                            type={setting.type === 'number' ? 'number' : 'text'}
                            className="std-input small-input"
                            value={formValues[setting.key] !== undefined ? formValues[setting.key] : ''}
                            onChange={(e) => {
                              let val = e.target.value
                              if (setting.type === 'number') val = Number(val)
                              handleSettingChange(setting.key, val)
                            }}
                          />
                        )}
                      </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <style>{`
        .settings-page {
          padding: 2rem;
          max-width: 1100px; /* Reduced max-width for tighter 2-column layout */
          margin: 0 auto;
          font-family: 'Inter', system-ui, sans-serif;
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }
        
        .page-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
          padding-bottom: 1.5rem;
          border-bottom: 1px solid #e2e8f0;
        }
        .page-title {
          font-family: 'Outfit', sans-serif;
          font-weight: 800;
          font-size: 2rem;
          color: #0f172a;
          margin-bottom: 0.5rem;
          letter-spacing: -0.02em;
        }
        .page-sub {
          font-size: 0.95rem;
          color: #64748b;
          margin-top: 0.25rem;
        }

        /* Top Tabs for Owner */
        .top-tabs {
          display: flex;
          gap: 1rem;
          margin-bottom: 2rem;
          border-bottom: 2px solid #e2e8f0;
        }
        .top-tab {
          background: none;
          border: none;
          padding: 0.75rem 1.5rem;
          font-size: 0.95rem;
          font-weight: 600;
          color: #64748b;
          cursor: pointer;
          border-bottom: 2px solid transparent;
          margin-bottom: -2px;
          transition: all 0.2s;
        }
        .top-tab:hover {
          color: #0f172a;
        }
        .top-tab.active {
          color: var(--color-primary);
          border-bottom-color: var(--color-primary);
        }

        /* -- Profile 2-Column Grid Layout -- */
        .profile-grid {
          display: grid;
          grid-template-columns: 1fr 1.8fr; /* Exactly matches the balance in the screenshot */
          gap: 1.5rem;
          align-items: stretch;
        }

        @media (max-width: 850px) {
          .profile-grid {
            grid-template-columns: 1fr;
          }
        }

        .profile-left-col {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
          height: 100%;
        }

        /* Standard Cards matching system style */
        .std-card {
          background: #ffffff;
          border-radius: 16px;
          padding: 2rem;
          color: #0f172a;
          box-shadow: var(--shadow-sm);
          border: 1px solid var(--color-border);
          transition: box-shadow 0.2s, transform 0.2s;
        }
        .std-card:hover {
          box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
          transform: translateY(-2px);
        }

        .profile-summary-card {
          text-align: center;
          padding: 2.5rem 2rem;
        }

        .avatar-wrapper {
          display: flex;
          justify-content: center;
          margin-bottom: 1.5rem;
        }

        .avatar-circle {
          width: 100px;
          height: 100px;
          border-radius: 50%;
          background: #f1f5f9;
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 2px solid #e2e8f0;
        }

        .profile-img {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          object-fit: cover;
        }
        
        .avatar-initial {
          font-size: 2.2rem;
          font-weight: 700;
          color: #94a3b8;
        }

        .avatar-edit-btn {
          position: absolute;
          bottom: 2px;
          right: 2px;
          background: var(--color-primary);
          color: white;
          width: 28px;
          height: 28px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 2px solid #ffffff;
          cursor: pointer;
          transition: transform 0.2s;
        }
        .avatar-edit-btn:hover {
          transform: scale(1.1);
          background: var(--color-primary-hover);
        }

        .profile-summary-info h2 {
          font-size: 1.25rem;
          font-weight: 700;
          margin-bottom: 0.5rem;
          font-family: 'Outfit', sans-serif;
          color: #0f172a;
        }
        .email-display {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          font-size: 0.85rem;
          color: #64748b;
          margin-bottom: 1rem;
        }
        .role-badge {
          display: inline-block;
          background: var(--color-primary-light);
          color: var(--color-primary);
          padding: 0.3rem 0.8rem;
          border-radius: 20px;
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 0.05em;
        }

        .contact-info-card {
          padding: 1.5rem 2rem;
          flex-grow: 1;
          display: flex;
          flex-direction: column;
        }
        .card-header-small {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          color: #64748b;
          margin-bottom: 1.5rem;
        }
        
        .contact-info-content {
          flex-grow: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 1.5rem;
        }
        
        .contact-detail label {
          display: block;
          font-size: 0.7rem;
          color: #94a3b8;
          font-weight: 700;
          letter-spacing: 0.05em;
          margin-bottom: 0.25rem;
        }
        .contact-detail p {
          font-size: 1rem;
          color: #0f172a;
          font-weight: 600;
        }

        .security-card {
          padding: 2.5rem;
          height: 100%;
        }

        .card-header-large {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-bottom: 2rem;
        }
        .card-header-large h3 {
          font-size: 1.2rem;
          font-weight: 700;
          color: #0f172a;
          font-family: 'Outfit', sans-serif;
        }
        
        .icon-box {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          background: #f1f5f9;
          border: 1px solid #e2e8f0;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #64748b;
        }

        .security-form {
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
        }

        .security-form .form-group label {
          font-size: 0.85rem;
          font-weight: 600;
          color: #334155;
          margin-bottom: 0.5rem;
        }

        .std-input {
          width: 100%;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 0.75rem 1rem;
          color: #0f172a;
          font-size: 0.95rem;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .std-input:focus {
          outline: none;
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px var(--color-primary-light);
        }
        .std-input::placeholder {
          color: #94a3b8;
        }

        .form-actions {
          margin-top: 1rem;
        }

        /* Buttons */
        .btn-primary {
          background: var(--color-primary);
          color: white;
          border: none;
          padding: 0.75rem 1.5rem;
          border-radius: 8px;
          font-weight: 600;
          font-size: 0.95rem;
          cursor: pointer;
          transition: background 0.2s;
        }
        .btn-primary:hover:not(:disabled) {
          background: var(--color-primary-hover);
        }
        .btn-primary:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        /* System Dashboard Layout (Horizontal Tabs) */
        .sys-dashboard-layout {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
          width: 100%;
        }

        .sys-horizontal-tabs {
          display: flex;
          gap: 1rem;
          border-bottom: 2px solid #f1f5f9;
          padding-bottom: 0;
        }

        .sys-tab-pill {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.75rem 1.5rem;
          background: transparent;
          border: none;
          border-bottom: 3px solid transparent;
          color: #64748b;
          font-weight: 600;
          font-size: 0.95rem;
          font-family: 'Inter', sans-serif;
          cursor: pointer;
          transition: all 0.2s;
          margin-bottom: -2px; /* Pull down to cover border */
        }
        
        .sys-tab-pill:hover {
          color: #0f172a;
        }
        
        .sys-tab-pill.active {
          color: var(--color-primary);
          border-bottom-color: var(--color-primary);
        }

        .sys-content {
          padding: 2.5rem;
          width: 100%;
        }

        .global-save-btn {
          padding: 0.6rem 1.5rem;
          font-size: 0.9rem;
          box-shadow: 0 4px 12px rgba(220, 38, 38, 0.2);
        }

        .sys-form-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
          gap: 2.5rem 3rem;
        }

        .sys-form-group {
          display: flex;
          flex-direction: column;
        }

        .sys-form-group label {
          display: block;
          font-family: 'Outfit', sans-serif;
          font-size: 0.95rem;
          font-weight: 700;
          color: #1e293b;
          text-transform: capitalize;
          margin-bottom: 0.25rem;
        }

        .sys-setting-desc {
          font-family: 'Inter', sans-serif;
          font-size: 0.8rem;
          color: #64748b;
          margin-bottom: 1.25rem;
        }

        .small-input {
          padding: 0.75rem 1rem;
          font-size: 0.95rem;
          border-radius: 8px;
          border: 1px solid #cbd5e1;
          width: 100%;
          background: #f8fafc;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        
        .small-input:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
          background: #ffffff;
        }

        .days-checkboxes {
          display: flex;
          flex-wrap: wrap;
          gap: 1rem;
        }
        
        .day-checkbox {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.9rem;
          color: #334155;
          cursor: pointer;
          font-weight: 500;
        }
        
        .day-checkbox input {
          accent-color: var(--color-primary);
          width: 18px;
          height: 18px;
          cursor: pointer;
        }

        .hours-inputs {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        
        .hours-inputs span {
          font-size: 0.9rem;
          color: #64748b;
          font-weight: 600;
        }
      `}</style>
    </div>
  )
}

const SettingsPage = () => (
  <ErrorBoundary>
    <SettingsPageContent />
  </ErrorBoundary>
)

export default SettingsPage
