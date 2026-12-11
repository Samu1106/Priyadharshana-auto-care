import { useState, useEffect, useRef } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import useAuthStore from '../../store/authStore'
import useThemeStore from '../../store/themeStore'
import { performLogout } from '../../lib/logout'
import useSocket from '../../hooks/useSocket'
import { useGetNotifications, useMarkAllAsRead, useMarkAsRead } from '../../services/notificationService'
import ConfirmModal from './ConfirmModal'

const CustomerLayout = () => {
  const { user, clearUser } = useAuthStore()
  const [showNotifs, setShowNotifs] = useState(false)
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const navigate = useNavigate()
  const notifRef = useRef(null)
  const qc = useQueryClient()
  const socketObj = useSocket()
  const { theme, toggleTheme } = useThemeStore()

  const { data: notifData } = useGetNotifications()
  const notifications = notifData?.data || []
  const unreadCount = notifData?.unreadCount || 0
  const { mutate: markAllAsRead } = useMarkAllAsRead()
  const { mutate: markAsRead } = useMarkAsRead()

  useEffect(() => {
    if (!socketObj?.socket || !user?._id) return
    const s = socketObj.socket
    s.emit('join', `customer:${user._id}`)
    
    const handleNewNotification = (notif) => {
      qc.invalidateQueries(['notifications'])
    }
    s.on('notification:new', handleNewNotification)
    return () => {
      s.emit('leave', `customer:${user._id}`)
      s.off('notification:new', handleNewNotification)
    }
  }, [socketObj, user, qc])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifs(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = () => performLogout({ clearUser, disconnectSocket: socketObj.disconnectSocket, queryClient: qc })

  const navLinks = [
    { to: '/customer/dashboard', label: 'Dashboard',       icon: '▦' },
    { to: '/customer/book',      label: 'Book Service',    icon: '📅' },
    { to: '/customer/history',   label: 'Service History', icon: '🔧' },
    { to: '/customer/invoices',  label: 'Invoices',        icon: '🧾' },
    { to: '/customer/settings?tab=profile',  label: 'Settings',        icon: '⚙️' },
  ]

  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="staff-layout">
      {/* ── Sidebar ── */}
      <aside className={`sidebar ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
        {/* Brand */}
        <div className="sidebar-brand">
          <div className="sidebar-logo-wrap">
            <img
              src="/logo.jpg"
              alt="Priyadharshana Auto Care"
              className="sidebar-logo-img"
            />
          </div>
          {!sidebarCollapsed && (
            <div className="sidebar-brand-text">
              <span className="sidebar-brand-name">Priyadharshana</span>
              <span className="sidebar-brand-name-2">AUTO CARE</span>
            </div>
          )}
        </div>

        {/* Nav Items */}
        <nav className="sidebar-nav">
          {navLinks.map(({ to, label, icon }) => (
            <NavLink
              key={to} to={to}
              className={({ isActive }) => `sidebar-item ${isActive ? 'sidebar-item-active' : ''}`}
              title={sidebarCollapsed ? label : undefined}
            >
              <span className="sidebar-icon">{icon}</span>
              {!sidebarCollapsed && <span className="sidebar-label">{label}</span>}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* ── Main Content ── */}
      <main className="staff-main">
        {/* Top Header */}
        <header className="staff-header">
          <div className="header-left">
            <button className="header-btn" onClick={() => setSidebarCollapsed(!sidebarCollapsed)} title="Toggle Sidebar">
               <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            </button>
            <span className="header-time">{now.toLocaleTimeString('en-US')}</span>
            <span className="header-date">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
            <span className="header-divider">|</span>
            <span className="header-welcome">Welcome, <span className="header-name">{user?.name}</span></span>
          </div>
          <div className="header-right">
            <button className="header-btn" title="Theme" onClick={toggleTheme}>
              {theme === 'light' ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
              )}
            </button>
            {/* Notification Bell */}
            <div className="customer-notif-wrapper" ref={notifRef}>
              <button className="header-btn customer-notif-btn" onClick={() => setShowNotifs(!showNotifs)} title="Notifications">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={unreadCount > 0 ? "var(--color-primary)" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                {/* Badge removed as per user request, using red bell icon instead */}
              </button>
              
              {showNotifs && (
                <div className="customer-notif-dropdown">
                  <div className="customer-notif-header">
                    <h4>Notifications</h4>
                    {unreadCount > 0 && (
                      <button onClick={() => markAllAsRead()} className="mark-all-read">Mark all as read</button>
                    )}
                  </div>
                  <div className="customer-notif-list">
                    {notifications.length === 0 ? (
                      <div className="notif-empty">No notifications yet</div>
                    ) : (
                      notifications.map(notif => (
                        <div 
                          key={notif._id} 
                          className={`notif-item ${notif.isRead ? 'read' : 'unread'}`}
                          onClick={() => !notif.isRead && markAsRead(notif._id)}
                        >
                          <div className="notif-icon">{notif.type === 'appointment' ? '📅' : notif.type === 'job_card' ? '🔧' : notif.type === 'parts_approval' ? '⚠️' : '🔔'}</div>
                          <div className="notif-content">
                            <h5>{notif.title}</h5>
                            <p>{notif.message}</p>
                            <span className="notif-time">{new Date(notif.createdAt).toLocaleDateString()}</span>
                          </div>
                          {!notif.isRead && <div className="notif-dot"></div>}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            
            <button className="header-btn profile-nav-btn" title="Profile" onClick={() => navigate('/customer/settings?tab=profile')}>
              {user?.profilePhoto ? (
                <img src={user.profilePhoto} alt="Profile" className="nav-profile-img" />
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              )}
            </button>

            <button className="header-btn header-logout" onClick={() => setShowLogoutModal(true)} title="Logout">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            </button>
          </div>
        </header>

        <div className="staff-content-area">
          <Outlet />
        </div>
      </main>

      <ConfirmModal 
        isOpen={showLogoutModal}
        title="Sign Out"
        message="Are you sure you want to sign out of the portal?"
        confirmText="Yes, Sign Out"
        cancelText="Cancel"
        onConfirm={handleLogout}
        onCancel={() => setShowLogoutModal(false)}
      />

      <style>{`
        /* ════ Layout Shell ════ */
        .staff-layout {
          display: flex;
          min-height: 100vh;
          background: var(--color-surface-2);
        }

        /* ════ Sidebar ════ */
        .sidebar {
          width: 250px;
          min-width: 250px;
          background: #0f172a;
          background-image:
            radial-gradient(ellipse 80% 60% at 50% 0%, rgba(220,38,38,0.06) 0%, transparent 70%),
            linear-gradient(180deg, rgba(220,38,38,0.03) 0%, transparent 40%);
          display: flex;
          flex-direction: column;
          position: fixed;
          left: 0; top: 0; bottom: 0;
          z-index: 50;
          transition: width var(--transition-slow), min-width var(--transition-slow);
          box-shadow: 4px 0 40px rgba(0,0,0,0.45), inset -1px 0 0 rgba(255,255,255,0.04);
          /* Subtle red top accent line */
          border-top: 2px solid #DC2626;
        }
        .sidebar-collapsed {
          width: 68px;
          min-width: 68px;
        }

        /* ── Sidebar Brand ── */
        .sidebar-brand {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.4rem;
          padding: 1rem 0.75rem 0.85rem;
          border-bottom: 1px solid rgba(255,255,255,0.05);
          overflow: hidden;
        }
        .sidebar-logo-wrap {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: var(--radius-lg);
          padding: 0.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all var(--transition-base);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.05);
        }
        .sidebar-logo-wrap:hover {
          background: rgba(255, 255, 255, 0.08);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.1), 0 0 0 1px rgba(220,38,38,0.25);
        }
        .sidebar-logo-img {
          height: 38px;
          width: auto;
          max-width: 160px;
          object-fit: contain;
          display: block;
        }
        .sidebar-collapsed .sidebar-logo-img {
          height: 28px;
          max-width: 52px;
        }
        .sidebar-brand-text {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0;
          line-height: 1.2;
          text-align: center;
        }
        .sidebar-brand-name {
          font-family: var(--font-display);
          font-size: 0.9rem;
          font-weight: 700;
          color: #ffffff;
          white-space: nowrap;
          letter-spacing: 0.01em;
        }
        .sidebar-brand-name-2 {
          font-family: var(--font-display);
          font-size: 0.68rem;
          font-weight: 600;
          color: #fca5a5;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          white-space: nowrap;
        }

        /* ── Nav ── */
        .sidebar-nav {
          flex: 1;
          padding: 0.6rem 0.5rem;
          display: flex;
          flex-direction: column;
          gap: 1px;
          overflow-y: auto;
          overflow-x: hidden;
        }
        .sidebar-item {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.65rem 0.85rem;
          border-radius: var(--radius-md);
          font-size: 0.875rem;
          font-weight: 500;
          color: rgba(255,255,255,0.55);
          text-decoration: none;
          transition: all 0.18s ease;
          position: relative;
          white-space: nowrap;
        }
        .sidebar-collapsed .sidebar-item {
          justify-content: center;
          padding: 0.75rem;
        }
        .sidebar-icon {
          font-size: 1rem;
          line-height: 1;
          opacity: 0.8;
          transition: transform 0.2s, opacity 0.2s;
        }
        .sidebar-item:hover {
          background: rgba(255,255,255,0.04);
          color: rgba(255,255,255,0.9);
        }
        .sidebar-item:hover .sidebar-icon {
          transform: scale(1.1);
          opacity: 1;
        }
        .sidebar-item-active {
          background: linear-gradient(90deg, rgba(220,38,38,0.12) 0%, transparent 100%);
          color: #fca5a5 !important;
          font-weight: 600;
          border-left: 3px solid #DC2626;
        }
        .sidebar-item-active .sidebar-icon {
          color: #fca5a5;
          opacity: 1;
          filter: drop-shadow(0 0 4px rgba(220,38,38,0.4));
        }

        /* ════ Main Content ════ */
        .staff-main {
          flex: 1;
          margin-left: 250px;
          display: flex;
          flex-direction: column;
          min-width: 0;
          transition: margin-left var(--transition-slow);
          background: var(--color-surface-2);
        }
        .sidebar-collapsed + .staff-main {
          margin-left: 68px;
        }

        /* ── Header ── */
        .staff-header {
          height: 60px;
          background: white;
          border-bottom: 1px solid var(--color-border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 1.5rem;
          position: sticky;
          top: 0;
          z-index: 40;
          box-shadow: 0 1px 2px rgba(0,0,0,0.02);
        }
        .header-left {
          display: flex;
          align-items: center;
          gap: 1rem;
          font-size: 0.8125rem;
          font-weight: 500;
          color: var(--color-text-muted);
        }
        .header-time { color: var(--color-text-secondary); font-variant-numeric: tabular-nums; }
        .header-date { display: none; }
        .header-divider { color: var(--color-border); }
        .header-welcome { color: var(--color-text-secondary); }
        .header-name { font-weight: 700; color: var(--color-primary); }

        .header-right {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .header-btn {
          width: 36px; height: 36px;
          border: none; background: transparent;
          border-radius: var(--radius-md);
          color: var(--color-text-secondary);
          display: flex; align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }
        .header-btn:hover { background: var(--color-surface-3); color: var(--color-text-primary); }
        .header-logout:hover { color: var(--color-danger); background: var(--color-danger-light); }

        .profile-nav-btn {
          padding: 0;
          overflow: hidden;
        }
        
        .nav-profile-img {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          object-fit: cover;
        }

        /* ── Content Area ── */
        .staff-content-area {
          flex: 1;
          padding: 1.5rem;
          display: flex;
          flex-direction: column;
        }

        /* Notification Dropdown */
        .customer-notif-wrapper { position: relative; display: flex; align-items: center; }
        .customer-notif-btn { position: relative; }
        .customer-notif-badge {
          position: absolute; top: 0px; right: 2px;
          background: #ef4444; color: white;
          font-size: 0.6rem; font-weight: 700;
          height: 16px; min-width: 16px; padding: 0 4px;
          border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          border: 2px solid white;
        }
        .customer-notif-dropdown {
          position: absolute; top: calc(100% + 8px); right: 0px;
          width: 340px; background: #fff;
          border-radius: var(--radius-lg);
          box-shadow: 0 10px 40px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.05);
          overflow: hidden; z-index: 50;
          animation: slideDown 0.2s ease-out forwards;
          transform-origin: top right;
        }
        @keyframes slideDown { from { opacity: 0; transform: translateY(-10px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
        .customer-notif-header {
          padding: 1rem 1.25rem;
          border-bottom: 1px solid var(--color-border);
          display: flex; justify-content: space-between; align-items: center;
          background: #f8fafc;
        }
        .customer-notif-header h4 { margin: 0; font-size: 0.95rem; font-weight: 700; color: #0f172a; }
        .mark-all-read {
          background: none; border: none; color: var(--color-primary);
          font-size: 0.75rem; font-weight: 600; cursor: pointer; padding: 0;
        }
        .mark-all-read:hover { text-decoration: underline; }
        .customer-notif-list { max-height: 380px; overflow-y: auto; text-align: left; }
        .notif-empty { padding: 2rem; text-align: center; color: #94a3b8; font-size: 0.85rem; }
        .notif-item {
          padding: 1rem 1.25rem;
          border-bottom: 1px solid var(--color-border-light);
          display: flex; gap: 0.75rem;
          cursor: pointer; transition: background 0.15s;
        }
        .notif-item:hover { background: #f8fafc; }
        .notif-item:last-child { border-bottom: none; }
        .notif-item.unread { background: #fef2f2; }
        .notif-item.unread:hover { background: #fee2e2; }
        .notif-icon { font-size: 1.25rem; flex-shrink: 0; margin-top: 2px; }
        .notif-content { flex: 1; }
        .notif-content h5 { margin: 0 0 0.25rem 0; font-size: 0.85rem; font-weight: 700; color: #1e293b; }
        .notif-content p { margin: 0 0 0.5rem 0; font-size: 0.8rem; color: #475569; line-height: 1.4; }
        .notif-time { font-size: 0.7rem; color: #94a3b8; font-weight: 500; }
        .notif-dot { width: 8px; height: 8px; background: #ef4444; border-radius: 50%; flex-shrink: 0; margin-top: 6px; }

        @media (min-width: 1024px) {
          .header-date { display: inline; }
        }
        @media (max-width: 768px) {
          .sidebar { transform: translateX(-100%); }
          .staff-main { margin-left: 0 !important; }
          .header-time, .header-welcome, .header-divider { display: none; }
        }
      `}</style>
    </div>
  )
}

export default CustomerLayout
