import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../../lib/api'
import useAuthStore from '../../store/authStore'

/* ─────────────────────────────────────────
   Schemas
───────────────────────────────────────── */
const loginSchema = z.object({
  email: z.string().min(1, 'Email or Phone is required'),
  password: z.string().min(1, 'Password is required'),
})

const forgotSchema = z.object({
  identifier: z
    .string()
    .min(1, 'Please enter your registered email or phone number')
    .max(120, 'Identifier is too long'),
})

/* ─────────────────────────────────────────
   View constants
───────────────────────────────────────── */
const VIEW = { LOGIN: 'login', FORGOT: 'forgot', SENT: 'sent' }

/* ═══════════════════════════════════════════
   Component
═══════════════════════════════════════════ */
const LoginPage = () => {
  const navigate  = useNavigate()
  const location  = useLocation()
  const setUser   = useAuthStore((s) => s.setUser)

  const [view, setView]             = useState(VIEW.LOGIN)
  const [sentIdentifier, setSentId] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // ── Role routing ──
  const fromPath = location.state?.from?.pathname
  const ROLE_CONFIG = {
    customer: { default: '/customer/dashboard', prefix: '/customer' },
    owner:    { default: '/owner/dashboard',    prefix: '/owner'    },
    employee: { default: '/mechanic/dashboard', prefix: '/mechanic' },
  }

  // ── Login form ──
  const {
    register: regLogin,
    handleSubmit: handleLogin,
    formState: { errors: loginErrors },
  } = useForm({ resolver: zodResolver(loginSchema) })

  // ── Forgot form ──
  const {
    register: regForgot,
    handleSubmit: handleForgot,
    formState: { errors: forgotErrors },
    reset: resetForgot,
  } = useForm({ resolver: zodResolver(forgotSchema) })

  // ── Login mutation ──
  const { mutate: login, isPending } = useMutation({
    mutationFn: (data) => api.post('/auth/login', data),
    onSuccess: ({ data }) => {
      setUser(data.user)
      toast.success(`Welcome back, ${data.user.name}!`)
      const config = ROLE_CONFIG[data.user.role]
      const destination =
        config && fromPath?.startsWith(config.prefix)
          ? fromPath
          : config?.default ?? '/login'
      navigate(destination, { replace: true })
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Login failed. Please try again.')
    },
  })

  // ── Forgot Password — simulated submit ──
  const [isSending, setIsSending] = useState(false)
  const onForgotSubmit = (data) => {
    setIsSending(true)
    // Simulate network delay — backend integration pending
    setTimeout(() => {
      setIsSending(false)
      setSentId(data.identifier)
      setView(VIEW.SENT)
    }, 1500)
  }

  const goBack = () => {
    setView(VIEW.LOGIN)
    resetForgot()
    setSentId('')
  }

  /* ──────────────────────────────────────
     Render helpers
  ────────────────────────────────────── */
  const renderLoginView = () => (
    <>
      <h2 className="auth-title">Welcome back</h2>
      <p className="auth-subtitle">Sign in to your account to continue</p>

      <form onSubmit={handleLogin(login)} className="auth-form" noValidate>
        {/* Email or Phone */}
        <div className="form-group">
          <label htmlFor="email" className="form-label">Email or Phone</label>
          <div className="input-wrap">
            <span className="input-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                <polyline points="22,6 12,13 2,6"/>
              </svg>
            </span>
            <input
              id="email" type="text" autoComplete="username"
              className={`form-input ${loginErrors.email ? 'form-input-error' : ''}`}
              placeholder="Enter your email or phone number"
              {...regLogin('email')}
            />
          </div>
          {loginErrors.email && <p className="form-error">{loginErrors.email.message}</p>}
        </div>

        {/* Password */}
        <div className="form-group">
          <div className="form-label-row">
            <label htmlFor="password" className="form-label">Password</label>
            <button
              type="button"
              className="forgot-trigger"
              onClick={() => setView(VIEW.FORGOT)}>
              Forgot Password?
            </button>
          </div>
          <div className="input-wrap">
            <span className="input-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
            </span>
            <input
              id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password"
              className={`form-input has-toggle ${loginErrors.password ? 'form-input-error' : ''}`}
              placeholder="••••••••"
              {...regLogin('password')}
            />
            <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
              {showPassword ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              )}
            </button>
          </div>
          {loginErrors.password && <p className="form-error">{loginErrors.password.message}</p>}
        </div>

        <button type="submit" id="login-submit" className="btn-primary" disabled={isPending}>
          {isPending ? (
            <span className="btn-loading"><span className="spinner" /> Signing in...</span>
          ) : 'Sign In'}
        </button>
      </form>

      <div className="auth-footer">
        <p>Don&apos;t have an account?{' '}
          <Link to="/register" className="auth-link">Create one</Link>
        </p>
      </div>
    </>
  )

  const renderForgotView = () => (
    <>
      {/* Back button */}
      <button className="back-btn" onClick={goBack}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="19" y1="12" x2="5" y2="12"/>
          <polyline points="12 19 5 12 12 5"/>
        </svg>
        Back to Sign In
      </button>

      {/* Lock icon */}
      <div className="fp-icon-wrap">
        <div className="fp-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            <circle cx="12" cy="16" r="1" fill="currentColor"/>
          </svg>
        </div>
      </div>

      <h2 className="auth-title">Reset your password</h2>
      <p className="auth-subtitle">
        Enter your registered email address or phone number and we'll send you a verification code.
      </p>

      <form onSubmit={handleForgot(onForgotSubmit)} className="auth-form" noValidate>
        <div className="form-group">
          <label htmlFor="identifier" className="form-label">Email or Phone Number</label>
          <div className="input-wrap">
            <span className="input-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
            </span>
            <input
              id="identifier"
              type="text"
              autoComplete="email"
              className={`form-input ${forgotErrors.identifier ? 'form-input-error' : ''}`}
              placeholder="you@example.com or +94 7X XXX XXXX"
              {...regForgot('identifier')}
            />
          </div>
          {forgotErrors.identifier &&
            <p className="form-error">{forgotErrors.identifier.message}</p>}
        </div>

        <button
          type="submit"
          id="fp-send-btn"
          className="btn-primary"
          disabled={isSending}>
          {isSending ? (
            <span className="btn-loading"><span className="spinner" /> Sending Code...</span>
          ) : (
            <span className="btn-loading" style={{ gap: '0.5rem' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"/>
                <polygon points="22 2 15 22 11 13 2 9 22 2"/>
              </svg>
              Send Verification Code
            </span>
          )}
        </button>
      </form>

      {/* Method note */}
      <p className="fp-method-note">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8" x2="12" y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        Delivery method (Email / SMS) is pending supervisor approval.
      </p>
    </>
  )

  const renderSentView = () => (
    <>
      {/* Success illustration */}
      <div className="sent-icon-wrap">
        <div className="sent-icon sent-icon-anim">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
            <polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
        </div>
      </div>

      {/* Success banner */}
      <div className="sent-banner">
        <div className="sent-banner-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
            <polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
          Verification Code Sent Successfully!
        </div>
        <p className="sent-banner-body">
          A verification code has been dispatched to&nbsp;
          <strong className="sent-identifier">{sentIdentifier}</strong>.
          Please check your inbox or messages.
        </p>
        <div className="sent-badge">
          ⚠️ Backend integration pending supervisor approval
        </div>
      </div>

      <p className="sent-note">
        Didn't receive anything? Make sure the identifier is correct or contact support.
      </p>

      <button className="btn-primary" onClick={goBack} style={{ marginTop: '0.25rem' }}>
        Back to Sign In
      </button>
    </>
  )

  /* ──────────────────────────────────────
     Main render
  ────────────────────────────────────── */
  return (
    <div className="auth-page">
      <div className="auth-container">
        {/* Brand */}
        <div className="auth-brand">
          {/* Logo — left side */}
          <div className="auth-logo-container">
            <img
              src="/logo.jpg"
              alt="Priyadharshana Auto Care"
              className="auth-logo-img"
            />
          </div>
          {/* Text — right side */}
          <div className="auth-brand-text">
            <span className="auth-brand-name">Priyadharshana</span>
            <span className="auth-brand-name auth-brand-name-2">Auto Care</span>
            <span className="auth-brand-tagline">Management System</span>
          </div>
        </div>

        {/* Card — animates when view changes */}
        <div className={`auth-card auth-card-anim-${view}`} key={view}>
          {view === VIEW.LOGIN  && renderLoginView()}
          {view === VIEW.FORGOT && renderForgotView()}
          {view === VIEW.SENT   && renderSentView()}
        </div>
      </div>

      {/* ── Scoped styles ── */}
      <style>{`
        /* ════ Page ════ */
        .auth-page {
          min-height: 100vh;
          background:
            linear-gradient(rgba(0, 0, 0, 0.6), rgba(8, 8, 9, 0.9)),
            url('/garage_dark_bg.jpg') center/cover no-repeat fixed;
          display: flex; align-items: center; justify-content: center;
          padding: 1.5rem;
          position: relative; overflow: hidden;
        }
        /* Red ambient spotlight */
        .auth-page::before {
          content: '';
          position: absolute;
          width: 700px; height: 700px;
          background: radial-gradient(circle, rgba(220,38,38,0.10) 0%, rgba(220,38,38,0.03) 40%, transparent 70%);
          top: -140px; left: 50%; transform: translateX(-50%);
          pointer-events: none;
        }
        /* Subtle dot-grid texture */
        .auth-page::after {
          content: '';
          position: absolute; inset: 0;
          background-image: radial-gradient(rgba(255,255,255,0.025) 1px, transparent 1px);
          background-size: 28px 28px;
          pointer-events: none;
        }

        /* ════ Container ════ */
        .auth-container {
          width: 100%; max-width: 440px;
          position: relative; z-index: 1;
        }

        /* ════ Brand (horizontal) ════ */
        .auth-brand {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 1.25rem;
          margin-bottom: 2rem;
          justify-content: center;
        }
        /* Logo pill — left */
        .auth-logo-container {
          flex-shrink: 0;
          background: #ffffff;
          border-radius: var(--radius-lg);
          padding: 0.5rem 0.9rem;
          box-shadow: 0 4px 20px rgba(0,0,0,0.45);
          transition: box-shadow var(--transition-base);
        }
        .auth-logo-container:hover {
          box-shadow: 0 6px 28px rgba(0,0,0,0.55), 0 0 0 1px rgba(220,38,38,0.25);
        }
        .auth-logo-img {
          height: 64px;
          width: auto;
          object-fit: contain;
          display: block;
          max-width: 160px;
        }
        /* Brand text — right */
        .auth-brand-text {
          display: flex; flex-direction: column; line-height: 1.25;
        }
        .auth-brand-name {
          font-family: var(--font-display);
          font-size: 1.55rem;
          font-weight: 700;
          color: #ffffff;
          white-space: nowrap;
          letter-spacing: 0.01em;
        }
        .auth-brand-name-2 {
          font-size: 1.25rem;
          font-weight: 600;
          color: var(--color-primary);
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }
        .auth-brand-tagline {
          font-size: 0.68rem;
          font-weight: 500;
          color: rgba(255,255,255,0.38);
          text-transform: uppercase;
          letter-spacing: 0.14em;
          margin-top: 0.25rem;
        }

        /* ════ Card ════ */
        .auth-card {
          background: rgba(255,255,255,0.04);
          backdrop-filter: blur(28px);
          -webkit-backdrop-filter: blur(28px);
          border: 1px solid rgba(255,255,255,0.09);
          border-radius: var(--radius-xl);
          padding: 2rem 2.25rem;
          box-shadow:
            0 25px 60px rgba(0,0,0,0.6),
            0 0 0 1px rgba(220,38,38,0.08),
            inset 0 1px 0 rgba(255,255,255,0.06);
          animation: cardIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both;
          position: relative;
          overflow: hidden;
        }
        /* Red shimmer top-border */
        .auth-card::before {
          content: '';
          position: absolute;
          top: 0; left: 10%; right: 10%;
          height: 1px;
          background: linear-gradient(90deg, transparent, rgba(220,38,38,0.7), rgba(255,100,100,0.9), rgba(220,38,38,0.7), transparent);
          border-radius: var(--radius-full);
        }
        @keyframes cardIn {
          from { opacity: 0; transform: translateY(16px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0)   scale(1);    }
        }

        .auth-title {
          font-size: 1.5rem; font-weight: 700;
          color: #ffffff; margin-bottom: 0.375rem;
        }
        .auth-subtitle {
          font-size: 0.875rem; color: #94a3b8;
          margin-bottom: 1.75rem; line-height: 1.6;
        }

        /* ════ Form ════ */
        .auth-form { display: flex; flex-direction: column; gap: 1.25rem; }
        .form-group { display: flex; flex-direction: column; gap: 0.4rem; }

        .form-label-row {
          display: flex; align-items: center; justify-content: space-between;
        }
        .form-label {
          font-size: 0.875rem; font-weight: 500; color: #e2e8f0;
        }

        /* ── Forgot trigger link ── */
        .forgot-trigger {
          background: none; border: none; cursor: pointer; padding: 0;
          font-size: 0.8125rem; font-weight: 600;
          color: var(--color-primary);
          transition: color 0.15s, text-decoration 0.15s;
          text-decoration: none;
          letter-spacing: 0.01em;
        }
        .forgot-trigger:hover { color: #f87171; text-decoration: underline; }

        /* ── Input with icon ── */
        .input-wrap { position: relative; display: flex; align-items: center; }
        .input-icon {
          position: absolute; left: 0.85rem;
          color: #64748b; pointer-events: none;
          display: flex; align-items: center;
          transition: color 0.2s;
        }
        .input-wrap:focus-within .input-icon { color: var(--color-primary); }

        .form-input {
          padding: 0.65rem 0.875rem 0.65rem 2.6rem;
          background: rgba(255,255,255,0.07);
          border: 1px solid rgba(255,255,255,0.13);
          border-radius: var(--radius-md);
          color: #ffffff;
          font-size: 0.9375rem;
          transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
          outline: none; width: 100%;
        }
        .form-input::placeholder { color: #4b5563; }
        .form-input:focus {
          border-color: var(--color-primary);
          box-shadow: 0 0 0 3px rgba(220,38,38,0.18);
          background: rgba(255,255,255,0.09);
        }
        .form-input-error { border-color: #f87171 !important; box-shadow: 0 0 0 3px rgba(248,113,113,0.15) !important; }
        .form-error { font-size: 0.8rem; color: #fca5a5; margin-top: 0.1rem; }
        
        .password-toggle {
          position: absolute; right: 0.85rem;
          background: none; border: none; padding: 0;
          color: #64748b; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: color 0.2s;
        }
        .password-toggle:hover { color: #e2e8f0; }
        .form-input.has-toggle { padding-right: 2.6rem; }

        /* ════ Primary button ════ */
        .btn-primary {
          width: 100%; padding: 0.7rem 1.5rem;
          background: var(--color-primary);
          color: #ffffff; font-weight: 600; font-size: 0.9375rem;
          border: none; border-radius: var(--radius-md); cursor: pointer;
          transition: background 0.2s, transform 0.15s, box-shadow 0.2s;
          margin-top: 0.5rem;
          box-shadow: 0 4px 14px rgba(220,38,38,0.4);
          display: flex; align-items: center; justify-content: center; gap: 0.5rem;
        }
        .btn-primary:hover:not(:disabled) {
          background: var(--color-primary-hover);
          transform: translateY(-1px);
          box-shadow: 0 6px 22px rgba(220,38,38,0.5);
        }
        .btn-primary:active:not(:disabled) { transform: translateY(0); }
        .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
        .btn-loading { display: flex; align-items: center; justify-content: center; gap: 0.5rem; }
        .spinner {
          width: 16px; height: 16px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top-color: #fff; border-radius: 50%;
          animation: spin 0.7s linear infinite; display: inline-block;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* ════ Auth footer ════ */
        .auth-footer { margin-top: 1.5rem; text-align: center; font-size: 0.875rem; color: #94a3b8; }
        .auth-link { color: var(--color-primary); font-weight: 600; transition: color 0.15s; }
        .auth-link:hover { color: #f87171; }

        /* ════════════════════════════════
           FORGOT PASSWORD VIEW
        ════════════════════════════════ */
        .back-btn {
          display: inline-flex; align-items: center; gap: 0.4rem;
          background: none; border: none; cursor: pointer; padding: 0;
          font-size: 0.8125rem; font-weight: 500;
          color: #64748b;
          margin-bottom: 1.5rem;
          transition: color 0.15s;
        }
        .back-btn:hover { color: #e2e8f0; }

        .fp-icon-wrap { display: flex; justify-content: center; margin-bottom: 1.25rem; }
        .fp-icon {
          width: 64px; height: 64px; border-radius: 50%;
          background: rgba(220,38,38,0.12);
          border: 1px solid rgba(220,38,38,0.25);
          color: var(--color-primary);
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 0 24px rgba(220,38,38,0.15);
        }

        .fp-method-note {
          display: flex; align-items: center; gap: 0.4rem;
          font-size: 0.78rem; color: #64748b;
          margin-top: 1rem; line-height: 1.5;
          padding: 0.6rem 0.75rem;
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.07);
          border-radius: var(--radius-md);
        }

        /* ════════════════════════════════
           SUCCESS / SENT VIEW
        ════════════════════════════════ */
        .sent-icon-wrap { display: flex; justify-content: center; margin-bottom: 1.25rem; }
        .sent-icon {
          width: 72px; height: 72px; border-radius: 50%;
          background: rgba(34,197,94,0.1);
          border: 1px solid rgba(34,197,94,0.3);
          color: #4ade80;
          display: flex; align-items: center; justify-content: center;
        }
        .sent-icon-anim { animation: popIn 0.5s cubic-bezier(0.34,1.56,0.64,1) both; }
        @keyframes popIn {
          from { transform: scale(0.5); opacity: 0; }
          to   { transform: scale(1);   opacity: 1; }
        }

        .sent-banner {
          background: rgba(34,197,94,0.08);
          border: 1px solid rgba(34,197,94,0.25);
          border-radius: var(--radius-lg);
          padding: 1.1rem 1.2rem;
          margin-bottom: 1rem;
        }
        .sent-banner-title {
          display: flex; align-items: center; gap: 0.5rem;
          font-size: 0.9rem; font-weight: 700; color: #4ade80;
          margin-bottom: 0.5rem;
        }
        .sent-banner-body {
          font-size: 0.84rem; color: #94a3b8; line-height: 1.6; margin: 0 0 0.75rem;
        }
        .sent-identifier {
          color: #e2e8f0; font-weight: 600;
        }
        .sent-badge {
          display: inline-flex; align-items: center; gap: 0.35rem;
          font-size: 0.74rem; font-weight: 600;
          color: #fbbf24;
          background: rgba(251,191,36,0.1);
          border: 1px solid rgba(251,191,36,0.25);
          border-radius: 20px;
          padding: 0.28rem 0.7rem;
        }
        .sent-note {
          font-size: 0.8125rem; color: #475569;
          text-align: center; line-height: 1.6;
          margin-bottom: 0.5rem;
        }

        /* ════ Responsive ════ */
        @media (max-width: 480px) {
          .auth-card { padding: 1.5rem 1.25rem; }
          .auth-title { font-size: 1.3rem; }
        }
      `}</style>
    </div>
  )
}

export default LoginPage
