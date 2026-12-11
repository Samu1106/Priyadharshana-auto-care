import { useState, useEffect, useRef } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import ConfirmModal from './ConfirmModal'
import { useQueryClient } from '@tanstack/react-query'
import useAuthStore from '../../store/authStore'
import useUIStore from '../../store/uiStore'
import useThemeStore from '../../store/themeStore'
import useSocket from '../../hooks/useSocket'
import { useGetDashboardMetrics } from '../../services/reportService'
import { useGetNotifications, useMarkAllAsRead, useMarkAsRead } from '../../services/notificationService'
import { performLogout } from '../../lib/logout'

const NAV_ITEMS = {
  owner: [
    { to: '/owner/dashboard',     label: 'Dashboard',    icon: '▦' },
    { to: '/owner/appointments',  label: 'Appointments', icon: '📅' },
    { to: '/owner/jobcards',      label: 'Job Cards',    icon: '🔧' },
    { to: '/owner/inventory',     label: 'Inventory',    icon: '📦' },
    { to: '/owner/invoices',      label: 'Invoices',     icon: '🧾' },
    { to: '/owner/customers',     label: 'Customers',    icon: '👥' },
    { to: '/owner/staff',         label: 'Staff',        icon: '👤' },
    { to: '/owner/reports',       label: 'Reports & Analytics',      icon: '📊' },
    { to: '/owner/settings?tab=system',      label: 'Settings',     icon: '⚙️' },
  ],
  employee: [
    { to: '/mechanic/dashboard',  label: 'My Jobs',      icon: '▦' },
    { to: '/mechanic/settings?tab=profile',   label: 'Settings',     icon: '⚙️' },
  ],
}

const StaffLayout = () => {
  const { user, clearUser } = useAuthStore()
  const { sidebarCollapsed, toggleSidebar, resetUI } = useUIStore()
  const { theme, toggleTheme } = useThemeStore()
  const qc = useQueryClient()
  const { disconnectSocket } = useSocket()
  const socketObj = useSocket()
  const notifRef = useRef(null)
  const [showNotifs, setShowNotifs] = useState(false)
  const navigate = useNavigate()
  
  // We fetch metrics here so badges are initialized correctly and auto-update on socket invalidate
  const { data: metrics } = useGetDashboardMetrics()
  const lowStockCount = metrics?.data?.inventory?.lowStock?.length || 0
  const pendingAppointmentsCount = metrics?.data?.appointments?.upcoming || 0

  const { data: notifData } = useGetNotifications()
  const notifications = notifData?.data || []
  const unreadCount = notifData?.unreadCount || 0
  const { mutate: markAllAsRead } = useMarkAllAsRead()
  const { mutate: markAsRead } = useMarkAsRead()

  useEffect(() => {
    if (!socketObj?.socket || !user?._id) return
    const s = socketObj.socket
    s.emit('join', `staff:${user._id}`)
    
    const handleNewNotification = (notif) => {
      qc.invalidateQueries(['notifications'])
    }
    s.on('notification:new', handleNewNotification)
    return () => {
      s.emit('leave', `staff:${user._id}`)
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

  const handleLogout = () =>
    performLogout({ clearUser, resetUI, disconnectSocket, queryClient: qc })

  const [showLogoutModal, setShowLogoutModal] = useState(false)

  const navItems = NAV_ITEMS[user?.role] || []

  const getBadge = (label) => {
    if (label === 'Inventory' && lowStockCount > 0) return lowStockCount
    if (label === 'Appointments' && pendingAppointmentsCount > 0) return pendingAppointmentsCount
    return null
  }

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
          {navItems.map(({ to, label, icon }) => {
            const badge = getBadge(label)
            return (
              <NavLink
                key={to} to={to}
                className={({ isActive }) => `sidebar-item ${isActive ? 'sidebar-item-active' : ''}`}
                title={sidebarCollapsed ? label : undefined}
              >
                <span className="sidebar-icon">{icon}</span>
                {!sidebarCollapsed && <span className="sidebar-label">{label}</span>}
                {badge && <span className="sidebar-badge">{badge}</span>}
              </NavLink>
            )
          })}
        </nav>
      </aside>

      {/* ── Main Content ── */}
      <main className="staff-main">
        {/* Top Header */}
        <header className="staff-header">
          <div className="header-left">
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
            <div className="notif-wrapper" ref={notifRef}>
              <button className="header-btn" onClick={() => setShowNotifs(!showNotifs)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={unreadCount > 0 ? "var(--color-primary)" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                {/* Badge removed as per user request, using red bell icon instead */}
              </button>
              
              {showNotifs && (
                <div className="notif-dropdown">
                  <div className="notif-header">
                    <h4>Notifications</h4>
                    {unreadCount > 0 && <button onClick={() => markAllAsRead()} className="mark-read-btn">Mark all read</button>}
                  </div>
                  <div className="notif-body">
                    {notifications.length === 0 ? (
                      <p className="no-notifs">No notifications yet</p>
                    ) : (
                      notifications.map(n => (
                        <div key={n._id} className={`notif-item ${!n.isRead ? 'unread' : ''}`} onClick={() => !n.isRead && markAsRead(n._id)}>
                          <p className="notif-title">{n.title}</p>
                          <p className="notif-msg">{n.message}</p>
                          <span className="notif-time">{new Date(n.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <button className="header-btn profile-nav-btn" title="Profile" onClick={() => navigate(`/${user?.role === 'employee' ? 'mechanic' : user?.role}/settings?tab=profile`)}>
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
        message="Are you sure you want to sign out of the system?"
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
          background: var(--color-sidebar-bg);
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
        .header-avatar img {
          width: 100%; height: 100%; object-fit: cover;
        }
        
        /* ════ Notifications ════ */
        .notif-wrapper { position: relative; display: flex; align-items: center; }
        .notif-badge {
          position: absolute; top: -2px; right: -2px;
          background: #ef4444; color: white;
          font-size: 0.6rem; font-weight: 700;
          height: 16px; min-width: 16px; padding: 0 4px;
          border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          border: 2px solid var(--color-surface-1);
        }
        .notif-dropdown {
          position: absolute; top: calc(100% + 12px); right: -10px;
          width: 320px; background: #fff;
          border-radius: var(--radius-lg);
          box-shadow: 0 10px 40px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.05);
          overflow: hidden; z-index: 50;
          animation: slideDown 0.2s ease-out forwards;
          transform-origin: top right;
          color: #1e293b;
        }
        @keyframes slideDown { from { opacity: 0; transform: translateY(-10px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
        .notif-header {
          padding: 1rem 1.25rem;
          border-bottom: 1px solid var(--color-border);
          display: flex; justify-content: space-between; align-items: center;
          background: #f8fafc;
        }
        .notif-header h4 { margin: 0; font-size: 0.95rem; font-weight: 700; color: #0f172a; }
        .mark-all-read {
          background: none; border: none; color: var(--color-primary);
          font-size: 0.75rem; font-weight: 600; cursor: pointer; padding: 0;
        }
        .mark-all-read:hover { text-decoration: underline; }
        .notif-body { max-height: 380px; overflow-y: auto; text-align: left; }
        .no-notifs { padding: 2rem; text-align: center; color: #94a3b8; font-size: 0.85rem; margin: 0; }
        .notif-item {
          padding: 1rem 1.25rem;
          border-bottom: 1px solid var(--color-border-light);
          display: flex; flex-direction: column; gap: 0.25rem;
          cursor: pointer; transition: background 0.15s;
        }
        .notif-item:hover { background: #f8fafc; }
        .notif-item:last-child { border-bottom: none; }
        .notif-item.unread { background: #fef2f2; }
        .notif-item.unread:hover { background: #fee2e2; }
        .notif-title { margin: 0; font-size: 0.85rem; font-weight: 700; color: #1e293b; }
        .notif-msg { margin: 0; font-size: 0.8rem; color: #475569; line-height: 1.4; }
        .notif-time { font-size: 0.7rem; color: #94a3b8; font-weight: 500; margin-top: 0.25rem; }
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
          border-bottom: 1px solid var(--color-sidebar-border);
          overflow: hidden;
        }
        /* Logo pill */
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
        /* Collapsed: just the logo, no text */
        .sidebar-collapsed .sidebar-logo-img {
          height: 28px;
          max-width: 52px;
        }
        /* Brand text — stacked below logo */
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
          color: var(--color-primary);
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
          padding: 0.58rem 0.75rem;
          border-radius: var(--radius-md);
          color: var(--color-sidebar-muted);
          font-size: 0.875rem;
          font-weight: 500;
          text-decoration: none;
          transition: all var(--transition-base);
          position: relative;
          white-space: nowrap;
          overflow: hidden;
          /* Left accent bar */
          border-left: 2px solid transparent;
        }
        .sidebar-item:hover {
          background: var(--color-sidebar-hover);
          color: var(--color-sidebar-text);
          border-left-color: rgba(220,38,38,0.4);
        }
        .sidebar-item-active {
          background: linear-gradient(90deg, rgba(220,38,38,0.15) 0%, transparent 100%) !important;
          color: #fff !important;
          border-left-color: #DC2626 !important;
          box-shadow: inset 0 0 20px rgba(220,38,38,0.05);
        }
        .sidebar-item-active .sidebar-icon { color: #DC2626; }

        .sidebar-icon { font-size: 1rem; flex-shrink: 0; width: 20px; text-align: center; }
        .sidebar-label { flex: 1; }

        .sidebar-badge {
          background: #DC2626;
          color: #fff;
          font-size: 0.62rem;
          font-weight: 700;
          padding: 0.1rem 0.4rem;
          border-radius: var(--radius-full);
          min-width: 18px;
          text-align: center;
          box-shadow: 0 2px 8px rgba(220,38,38,0.4);
        }
        .sidebar-item-active .sidebar-badge { background: rgba(255,255,255,0.22); box-shadow: none; }





        /* ── Main Content ── */
        .staff-main {
          flex: 1;
          margin-left: 250px;
          min-height: 100vh;
          transition: margin-left var(--transition-slow);
          overflow-x: clip;
          display: flex;
          flex-direction: column;
        }

        /* ── Top Header ── */
        .staff-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 1rem 2rem;
          background: var(--color-sidebar-bg);
          background-image: linear-gradient(90deg, rgba(220,38,38,0.08) 0%, transparent 50%, rgba(220,38,38,0.04) 100%);
          border-bottom: 1px solid rgba(220,38,38,0.2);
          position: sticky;
          top: 0;
          z-index: 40;
          box-shadow: 0 4px 25px rgba(0,0,0,0.3);
        }

        .header-left {
          display: flex;
          align-items: center;
          gap: 1rem;
          font-size: 0.9rem;
          color: rgba(255, 255, 255, 0.7);
        }

        .header-time {
          font-weight: 700;
          color: #ffffff;
          font-variant-numeric: tabular-nums;
          font-size: 1.05rem;
          letter-spacing: 0.03em;
          text-shadow: 0 0 10px rgba(220,38,38,0.3);
        }

        .header-divider {
          color: rgba(255, 255, 255, 0.2);
          font-weight: 300;
        }

        .header-welcome {
          color: rgba(255, 255, 255, 0.7);
        }

        .header-name {
          color: #DC2626;
          font-weight: 600;
        }

        .header-right {
          display: flex;
          align-items: center;
          gap: 0.85rem;
        }

        .header-btn {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: rgba(255, 255, 255, 0.8);
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          backdrop-filter: blur(4px);
        }

        .header-btn:hover {
          background: rgba(220, 38, 38, 0.15);
          color: #ffffff;
          border-color: rgba(220, 38, 38, 0.4);
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(220, 38, 38, 0.2);
        }
        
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

        .header-logout:hover {
          color: #ef4444;
          border-color: rgba(239, 68, 68, 0.5);
          background: rgba(239, 68, 68, 0.15);
          box-shadow: 0 4px 15px rgba(239, 68, 68, 0.25);
        }

        .staff-content-area {
          flex: 1;
          display: flex;
          flex-direction: column;
        }
        .sidebar-collapsed ~ .staff-main,
        .staff-layout:has(.sidebar-collapsed) .staff-main {
          margin-left: 68px;
        }
      `}</style>
    </div>
  )
}

export default StaffLayout
