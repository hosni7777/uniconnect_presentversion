import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { forgotPassword, resendVerification } from '../api/authApi';
import {
  IconUser, IconBuilding, IconMail,
  IconLock, IconEye, IconEyeOff,
  IconAlertCircle, IconCheckCircle, IconLogIn,
} from '../components/Icons';
import platformLogo from '../assets/logo-transparent.png';

// ── Shared decorative hero panel ─────────────────────────────
function AuthHero() {
  return (
    <div className="auth-hero">
      <div className="auth-hero-content">
      <div className="hero-logo">
        <img src={platformLogo} alt="UniConnect logo" />
      </div>

      <div className="hero-tagline">
        <h1>Bridge the gap between talent and opportunity.</h1>
        <p>
          UniConnect brings students and companies together on one
          professional platform — find internships, post jobs, and
          build your career.
        </p>
      </div>

      <div className="hero-badges">
        <span className="hero-badge">Students</span>
        <span className="hero-badge">Companies</span>
        <span className="hero-badge">Internships</span>
        <span className="hero-badge">Jobs</span>
      </div>
      </div>
    </div>
  );
}

// ── Small brand mark shown inside form panel ─────────────────
// ── Password input with visibility toggle ─────────────────────
function PasswordInput({ id, value, onChange, placeholder, hasError }) {
  const [show, setShow] = useState(false);
  return (
    <div className="input-wrapper">
      <span className="input-icon"><IconLock /></span>
      <input
        id={id}
        type={show ? 'text' : 'password'}
        className={`form-input has-toggle ${hasError ? 'error-input' : ''}`}
        placeholder={placeholder || 'Enter password'}
        value={value}
        onChange={onChange}
        autoComplete="current-password"
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <IconEyeOff /> : <IconEye />}
      </button>
    </div>
  );
}

// ── FORGOT PASSWORD FORM ──────────────────────────────────────
function ForgotPasswordForm({ onBack }) {
  const [email,   setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    setLoading(true);
    try {
      await forgotPassword(email);
      setMessage({ type: 'success', text: 'If that email is registered, a reset link has been sent. Check your inbox.' });
    } catch {
      setMessage({ type: 'error', text: 'Something went wrong. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <p style={{ fontSize: '14px', color: 'var(--gray-500)', marginBottom: '20px' }}>
        Enter your account email and we'll send you a link to reset your password.
      </p>
      {message && (
        <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`} role="alert">
          {message.type === 'error' ? <IconAlertCircle /> : <IconCheckCircle />} {message.text}
        </div>
      )}
      <div className="form-group">
        <label className="form-label" htmlFor="forgot-email">Email address</label>
        <div className="input-wrapper">
          <span className="input-icon"><IconMail /></span>
          <input
            id="forgot-email"
            type="email"
            className="form-input"
            placeholder="you@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />
        </div>
      </div>
      <button type="submit" className="btn-primary" disabled={loading}>
        {loading ? <span className="spinner" /> : 'Send Reset Link'}
      </button>
      <div className="auth-footer">
        <button type="button" className="auth-link" onClick={onBack}>← Back to Sign In</button>
      </div>
    </form>
  );
}

// ── VERIFY EMAIL PENDING SCREEN ───────────────────────────────
function VerifyEmailPending({ onDone }) {
  const { checkVerified } = useAuth();
  const navigate = useNavigate();
  const [countdown,  setCountdown]  = useState(60);
  const [sending,    setSending]    = useState(false);
  const [sent,       setSent]       = useState(false);
  const [checking,   setChecking]   = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const handleResend = async () => {
    setSending(true);
    try { await resendVerification(); setSent(true); setCountdown(60); }
    catch { /* ignore */ }
    finally { setSending(false); }
  };

  const handleCheck = async () => {
    setChecking(true);
    const verified = await checkVerified();
    setChecking(false);
    if (verified) onDone();
    else alert('Email not verified yet. Please check your inbox and click the link.');
  };

  return (
    <div style={{ textAlign: 'center', padding: '8px 0' }}>
      <div style={{ fontSize: '48px', marginBottom: '16px' }}>📧</div>
      <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#0f172a', margin: '0 0 8px' }}>Check your inbox</h3>
      <p style={{ color: '#64748b', fontSize: '14px', lineHeight: 1.7, margin: '0 0 24px' }}>
        We sent a verification link to your email.<br />Click it, then come back and press the button below.
      </p>

      {sent && (
        <div className="alert alert-success" style={{ marginBottom: '16px' }}>
          <IconCheckCircle /> New verification email sent!
        </div>
      )}

      <button className="btn-primary" onClick={handleCheck} disabled={checking} style={{ marginBottom: '12px' }}>
        {checking ? <span className="spinner" /> : "I've verified my email →"}
      </button>

      {countdown > 0 ? (
        <p style={{ color: '#94a3b8', fontSize: '13px', margin: '0 0 8px' }}>
          Resend available in <strong style={{ color: '#2563eb' }}>{countdown}s</strong>
        </p>
      ) : (
        <button
          onClick={handleResend}
          disabled={sending}
          style={{ background: 'none', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '9px 18px', color: '#475569', fontSize: '13px', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', width: '100%', marginBottom: '8px' }}
        >
          {sending ? 'Sending…' : 'Resend verification email'}
        </button>
      )}
    </div>
  );
}

// ── LOGIN FORM ────────────────────────────────────────────────
function LoginForm({ onSwitch }) {
  const { login, checkVerified } = useAuth();
  const navigate      = useNavigate();
  const [searchParams] = useSearchParams();

  const [username,   setUsername]   = useState('');
  const [password,   setPassword]   = useState('');
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [pendingVerify, setPendingVerify] = useState(false);

  // Banner from email verification redirect
  const verifiedParam = searchParams.get('verified');
  const verifiedBanner =
    verifiedParam === 'true'    ? { type: 'success', text: '✓ Email verified! You can now sign in.' } :
    verifiedParam === 'already' ? { type: 'success', text: '✓ Email already verified. Sign in below.' } :
    verifiedParam === 'error'   ? { type: 'error',   text: 'Verification link is invalid or expired. Request a new one after signing in.' } :
    null;

  if (showForgot) return <ForgotPasswordForm onBack={() => setShowForgot(false)} />;

  if (pendingVerify) return (
    <VerifyEmailPending onDone={() => {
      const role = localStorage.getItem('role');
      navigate(role === 'company' ? '/dashboard/company' : '/dashboard/student');
    }} />
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('username', username);
      params.append('password', password);

      const { data } = await api.post('/auth/login', params, {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });

      const payload  = JSON.parse(atob(data.access_token.split('.')[1]));
      const userRole = payload.role;
      login(data.access_token, userRole);

      // Check email verification before entering the app
      const verified = await checkVerified();
      if (!verified) {
        setPendingVerify(true);
        return;
      }
      navigate(userRole === 'company' ? '/dashboard/company' : '/dashboard/student');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid username or password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {verifiedBanner && (
        <div className={`alert ${verifiedBanner.type === 'error' ? 'alert-error' : 'alert-success'}`} role="alert">
          {verifiedBanner.type === 'error' ? <IconAlertCircle /> : <IconCheckCircle />} {verifiedBanner.text}
        </div>
      )}
      {error && (
        <div className="alert alert-error" role="alert">
          <IconAlertCircle />{error}
        </div>
      )}

      <div className="form-group">
        <label className="form-label" htmlFor="login-username">Username</label>
        <div className="input-wrapper">
          <span className="input-icon"><IconUser /></span>
          <input
            id="login-username"
            type="text"
            className="form-input"
            placeholder="Your username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
            autoComplete="username"
          />
        </div>
      </div>

      <div className="form-group">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <label className="form-label" htmlFor="login-password" style={{ margin: 0 }}>Password</label>
          <button type="button" className="auth-link" style={{ fontSize: '13px' }} onClick={() => setShowForgot(true)}>
            Forgot password?
          </button>
        </div>
        <PasswordInput
          id="login-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
      </div>

      <button id="btn-login" type="submit" className="btn-primary" disabled={loading}>
        {loading ? <span className="spinner" /> : <><IconLogIn size={16} /> Sign In</>}
      </button>

      <div className="auth-footer">
        No account?{' '}
        <button type="button" className="auth-link" onClick={onSwitch}>
          Create one
        </button>
      </div>
    </form>
  );
}

// ── SIGNUP FORM ───────────────────────────────────────────────
function SignupForm({ onSwitch }) {
  const { login } = useAuth();

  const [role,          setRole]          = useState('student');
  const [username,      setUsername]      = useState('');
  const [email,         setEmail]         = useState('');
  const [password,      setPassword]      = useState('');
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState('');
  const [pendingVerify, setPendingVerify] = useState(false);

  const navigate = useNavigate();

  if (pendingVerify) return (
    <VerifyEmailPending onDone={() => {
      navigate(role === 'company' ? '/dashboard/company' : '/dashboard/student');
    }} />
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) { setError('Please enter a valid email address.'); return; }
    if (password.length < 8)     { setError('Password must be at least 8 characters.'); return; }
    if (!/[A-Z]/.test(password)) { setError('Password must contain at least one uppercase letter.'); return; }
    if (!/[a-z]/.test(password)) { setError('Password must contain at least one lowercase letter.'); return; }
    if (!/[0-9]/.test(password)) { setError('Password must contain at least one number.'); return; }
    if (!/[^A-Za-z0-9]/.test(password)) { setError('Password must contain at least one special character.'); return; }

    setLoading(true);
    try {
      const { data } = await api.post('/auth/signup', { username, email, password, role });
      const payload  = JSON.parse(atob(data.access_token.split('.')[1]));
      login(data.access_token, payload.role || role);
      setPendingVerify(true); // show verification pending screen
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* Role selector */}
      <div className={`role-toggle ${role === 'company' ? 'company-active' : 'student-active'}`} role="group" aria-label="Account type">
        <button
          type="button"
          id="signup-role-student"
          className={`role-btn ${role === 'student' ? 'active' : ''}`}
          onClick={() => setRole('student')}
        >
          <IconUser size={16} /> Student
        </button>
        <button
          type="button"
          id="signup-role-company"
          className={`role-btn ${role === 'company' ? 'active' : ''}`}
          onClick={() => setRole('company')}
        >
          <IconBuilding size={16} /> Company
        </button>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <IconAlertCircle />{error}
        </div>
      )}

      <div className="form-group">
        <label className="form-label" htmlFor="signup-username">Username</label>
        <div className="input-wrapper">
          <span className="input-icon"><IconUser /></span>
          <input
            id="signup-username"
            type="text"
            className="form-input"
            placeholder="Choose a username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
            maxLength={50}
          />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="signup-email">Email address</label>
        <div className="input-wrapper">
          <span className="input-icon"><IconMail /></span>
          <input
            id="signup-email"
            type="email"
            className="form-input"
            placeholder="you@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="signup-password">Password</label>
        <PasswordInput
          id="signup-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="At least 8 characters"
        />
        <p className="field-hint">Min 8 chars, with uppercase, lowercase, number &amp; special character.</p>
      </div>

      <button id="btn-signup" type="submit" className="btn-primary" disabled={loading}>
        {loading ? <span className="spinner" /> : 'Create Account'}
      </button>

      <div className="auth-footer">
        Already have an account?{' '}
        <button type="button" className="auth-link" onClick={onSwitch}>
          Sign in
        </button>
      </div>
    </form>
  );
}

// ── PAGE COMPONENT ────────────────────────────────────────────
export default function AuthPage() {
  const [tab, setTab] = useState('login'); // 'login' | 'signup'

  return (
    <>
      <title>UniConnect — Sign In</title>
      <div className="auth-layout">
        <AuthHero />

        <div className="auth-form-panel">
          <div className="auth-card">
            <div className="auth-card-header">
              <h2>{tab === 'login' ? 'Welcome back' : 'Create account'}</h2>
              <p>
                {tab === 'login'
                  ? 'Sign in to your UniConnect account.'
                  : 'Join UniConnect today.'}
              </p>
            </div>

            {/* Tab switcher */}
            <div className="auth-tabs" role="tablist">
              <button
                id="tab-login"
                role="tab"
                aria-selected={tab === 'login'}
                className={`auth-tab ${tab === 'login' ? 'active' : ''}`}
                onClick={() => setTab('login')}
              >
                Sign In
              </button>
              <button
                id="tab-signup"
                role="tab"
                aria-selected={tab === 'signup'}
                className={`auth-tab ${tab === 'signup' ? 'active' : ''}`}
                onClick={() => setTab('signup')}
              >
                Sign Up
              </button>
            </div>

            {tab === 'login'
              ? <LoginForm  onSwitch={() => setTab('signup')} />
              : <SignupForm onSwitch={() => setTab('login')}  />}


          </div>
        </div>
      </div>
    </>
  );
}
