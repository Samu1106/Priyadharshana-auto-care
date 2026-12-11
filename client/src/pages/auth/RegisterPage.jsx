import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState, useEffect } from 'react'
import { z } from 'zod'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../../lib/api'
import useAuthStore from '../../store/authStore'

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address').optional().or(z.literal('')),
  phone: z.string().min(9, 'Please enter a valid phone number'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  verificationMethod: z.string().optional(),
}).refine((d) => d.password === d.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
})

const RegisterPage = () => {
  const navigate = useNavigate()
  const setUser = useAuthStore((s) => s.setUser)

  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [method, setMethod] = useState('email')
  const [otp, setOtp] = useState('')
  const [timeLeft, setTimeLeft] = useState(60)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Utility to mask email (e.g., kavi******@gmail.com)
  const maskEmail = (em) => {
    if (!em) return ''
    const [name, domain] = em.split('@')
    if (!domain) return em
    const maskedName = name.length > 4 ? name.substring(0, 4) + '*'.repeat(name.length - 4) : name[0] + '*'.repeat(name.length - 1)
    return `${maskedName}@${domain}`
  }

  // Utility to mask phone (e.g., 071 **** *89)
  const maskPhone = (ph) => {
    if (!ph) return ''
    const clean = ph.replace(/\D/g, '')
    if (clean.length >= 9) {
      const last2 = clean.slice(-2)
      const first3 = clean.slice(0, 3)
      return `${first3} **** *${last2}`
    }
    return '****'
  }

  useEffect(() => {
    if (step === 2 && timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [step, timeLeft])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(registerSchema) })

  const { mutate: registerUser, isPending: isRegistering } = useMutation({
    mutationFn: (data) => api.post('/auth/register', data),
    onSuccess: (res) => {
      setEmail(res.data.email)
      setPhone(res.data.phone || '') // Ensure phone is stored from API or form
      setMethod(res.data.method)
      setStep(2)
      setTimeLeft(60)
      toast.success(res.data.message)
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to send verification code')
    },
  })

  const { mutate: verifyOtp, isPending: isVerifying } = useMutation({
    mutationFn: (data) => api.post('/auth/verify-otp', data),
    onSuccess: (res) => {
      toast.success('Account verified and created successfully!')
      setUser(res.data.user)
      navigate('/customer/dashboard', { replace: true })
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Invalid or expired OTP')
    },
  })

  const { mutate: resendOtp, isPending: isResending } = useMutation({
    mutationFn: (data) => api.post('/auth/resend-otp', data),
    onSuccess: (res) => {
      toast.success(res.data.message)
      setTimeLeft(60)
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to resend code')
    },
  })

  const onSubmitDetails = ({ confirmPassword, verificationMethod, ...data }) => {
    registerUser({ ...data, verificationMethod: verificationMethod || 'email' })
  }

  const onSubmitOTP = (e) => {
    e.preventDefault()
    if (otp.length !== 6) {
      toast.error('Please enter a valid 6-digit code')
      return
    }
    verifyOtp({ email, phone, otp })
  }

  const handleResend = () => {
    if (timeLeft === 0) resendOtp({ email, phone, method })
  }

  return (
    <div className="auth-page">
      <div className="auth-container" style={{ maxWidth: '460px' }}>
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

        <div className="auth-card">
          <h2 className="auth-title">Create your account</h2>
          <p className="auth-subtitle">Book appointments and track your vehicle repairs</p>

          {step === 1 ? (
            <form onSubmit={handleSubmit(onSubmitDetails)} className="auth-form" noValidate>
                <div className="form-group">
                  <label htmlFor="name" className="form-label">Full Name</label>
                  <div className="input-wrap">
                    <span className="input-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
                      </svg>
                    </span>
                    <input id="name" type="text" className={`form-input ${errors.name ? 'form-input-error' : ''}`}
                      placeholder="John Fernando" {...register('name')} />
                  </div>
                  {errors.name && <p className="form-error">{errors.name.message}</p>}
                </div>
                <div className="form-group">
                  <label htmlFor="phone" className="form-label">Phone Number</label>
                  <div className="input-wrap">
                    <span className="input-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                      </svg>
                    </span>
                    <input id="phone" type="tel" className={`form-input ${errors.phone ? 'form-input-error' : ''}`} placeholder="07X XXX XXXX" {...register('phone')} />
                  </div>
                  {errors.phone && <p className="form-error">{errors.phone.message}</p>}
                </div>

              <div className="form-group">
                <label htmlFor="email" className="form-label">Email address (Optional)</label>
                <div className="input-wrap">
                  <span className="input-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                      <polyline points="22,6 12,13 2,6"/>
                    </svg>
                  </span>
                  <input id="email" type="email" className={`form-input ${errors.email ? 'form-input-error' : ''}`}
                    placeholder="you@example.com" {...register('email')} />
                </div>
                {errors.email && <p className="form-error">{errors.email.message}</p>}
              </div>

              <div className="form-group">
                <label className="form-label">Verification Method</label>
                <div style={{ display: 'flex', gap: '1rem', marginTop: '0.375rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input type="radio" value="email" {...register('verificationMethod')} defaultChecked />
                    <span className="form-label" style={{ fontSize: '0.875rem' }}>Email</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input type="radio" value="sms" {...register('verificationMethod')} />
                    <span className="form-label" style={{ fontSize: '0.875rem' }}>SMS</span>
                  </label>
                </div>
              </div>

                <div className="form-group">
                  <label htmlFor="password" className="form-label">Password</label>
                  <div className="input-wrap">
                    <span className="input-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                      </svg>
                    </span>
                    <input id="password" type={showPassword ? 'text' : 'password'} className={`form-input has-toggle ${errors.password ? 'form-input-error' : ''}`}
                      placeholder="Min. 8 characters" {...register('password')} />
                    <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      )}
                    </button>
                  </div>
                  {errors.password && <p className="form-error">{errors.password.message}</p>}
                </div>
                <div className="form-group">
                  <label htmlFor="confirmPassword" className="form-label">Confirm Password</label>
                  <div className="input-wrap">
                    <span className="input-icon">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                      </svg>
                    </span>
                    <input id="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} className={`form-input has-toggle ${errors.confirmPassword ? 'form-input-error' : ''}`}
                      placeholder="Repeat password" {...register('confirmPassword')} />
                    <button type="button" className="password-toggle" onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                      {showConfirmPassword ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && <p className="form-error">{errors.confirmPassword.message}</p>}
                </div>

              <button type="submit" id="register-submit" className="btn-primary" disabled={isRegistering}>
                {isRegistering ? (
                  <span className="btn-loading"><span className="spinner" /> Sending Code...</span>
                ) : 'Continue'}
              </button>
            </form>
          ) : (
            <form onSubmit={onSubmitOTP} className="auth-form" noValidate>
              <div style={{ textAlign: 'center', marginBottom: '1rem' }}>
                <p style={{ fontSize: '0.875rem', color: '#94a3b8', marginBottom: '0.375rem' }}>
                  We've sent a 6-digit verification code to your {method === 'sms' ? 'phone' : 'email'}.
                </p>
                <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: '#ffffff' }}>
                  {method === 'sms' ? maskPhone(phone) : maskEmail(email)}
                </p>
              </div>

              <div className="form-group">
                <label htmlFor="otp" className="form-label" style={{ textAlign: 'center', width: '100%', display: 'block' }}>Enter Code</label>
                <input 
                  id="otp"
                  type="text" 
                  maxLength={6}
                  className="form-input" 
                  style={{ textAlign: 'center', fontSize: '1.5rem', letterSpacing: '0.25em', fontFamily: 'monospace' }}
                  placeholder="------"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  required
                />
              </div>

              <button type="submit" className="btn-primary" disabled={isVerifying || otp.length !== 6}>
                {isVerifying ? (
                  <span className="btn-loading"><span className="spinner" /> Verifying...</span>
                ) : 'Verify & Create Account'}
              </button>

              <div style={{ textAlign: 'center', marginTop: '1rem' }}>
                <button 
                  type="button" 
                  onClick={handleResend}
                  disabled={timeLeft > 0 || isResending}
                  style={{ background: 'none', border: 'none', cursor: timeLeft > 0 ? 'not-allowed' : 'pointer', fontSize: '0.875rem', fontWeight: 600, color: timeLeft > 0 ? '#64748b' : 'var(--color-primary)' }}
                >
                  {isResending ? 'Resending...' : timeLeft > 0 ? `Resend code in 0:${timeLeft.toString().padStart(2, '0')}` : 'Resend Code'}
                </button>
                <br/>
                <button type="button" onClick={() => setStep(1)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.875rem', color: '#94a3b8', marginTop: '0.75rem' }}>
                  Back to Registration
                </button>
              </div>
            </form>
          )}

          <div className="auth-footer">
            <p>Already have an account? <Link to="/login" className="auth-link">Sign in</Link></p>
          </div>
        </div>
      </div>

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

export default RegisterPage
