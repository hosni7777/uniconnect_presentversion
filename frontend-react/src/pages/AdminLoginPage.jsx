import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import {
  IconShield, IconUser, IconLock, IconEye, IconEyeOff,
  IconAlertCircle, IconLogIn, IconKey, IconMail,
  IconCheckCircle,
} from '../components/Icons';

// ── Password input helper ────────────────────────────────────
function PasswordInput({ id, value, onChange, placeholder, darkMode }) {
  const [show, setShow] = useState(false);
  return (
    <div className="input-wrapper">
      <span className="input-icon"><IconLock /></span>
      <input
        id={id}
        type={show ? 'text' : 'password'}
        className="form-input has-toggle"
        placeholder={placeholder || 'Enter password'}
        value={value}
        onChange={onChange}
        required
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

// ── ADMIN LOGIN ───────────────────────────────────────────────
function AdminLoginForm({ onSwitchCreate }) {
  const { login }  = useAuth();
  const navigate   = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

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

      const payload = JSON.parse(atob(data.access_token.split('.')[1]));
      if (payload.role !== 'admin') {
        setError('Access denied. This portal is for admins only.');
        return;
      }
      login(data.access_token, 'admin');
      navigate('/admin/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="alert alert-error" role="alert">
          <IconAlertCircle />{error}
        </div>
      )}

      <div className="form-group">
        <label className="form-label" htmlFor="admin-username">Username</label>
        <div className="input-wrapper">
          <span className="input-icon"><IconUser /></span>
          <input
            id="admin-username"
            type="text"
            className="form-input"
            placeholder="Admin username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
            autoComplete="username"
          />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="admin-password">Password</label>
        <PasswordInput
          id="admin-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
      </div>

      <button id="btn-admin-login" type="submit" className="btn-primary" disabled={loading}>
        {loading ? <span className="spinner" /> : <><IconLogIn size={16} /> Access Dashboard</>}
      </button>

      <div style={{ textAlign: 'center', marginTop: '20px' }}>
        <button
          type="button"
          className="admin-create-link"
          style={{ background:'none', border:'none', color:'var(--blue-300)', fontSize:'13px', cursor:'pointer', fontFamily:'inherit', fontWeight:600 }}
          onClick={onSwitchCreate}
        >
          Create admin account
        </button>
      </div>
    </form>
  );
}

// ── CREATE ADMIN FORM ─────────────────────────────────────────
function CreateAdminForm({ onSwitchLogin }) {
  const [secret,   setSecret]   = useState('');
  const [username, setUsername] = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');
  const [success,  setSuccess]  = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setLoading(true);
    try {
      await api.post(`/admin/create-admin?secret=${encodeURIComponent(secret)}`, {
        username, email, password,
      });
      setSuccess('Admin account created successfully. You can now sign in.');
      setTimeout(() => onSwitchLogin(), 2500);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create admin account.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {error && (
        <div className="alert alert-error" role="alert">
          <IconAlertCircle />{error}
        </div>
      )}
      {success && (
        <div className="alert alert-success" role="status">
          <IconCheckCircle />{success}
        </div>
      )}

      <div className="form-group">
        <label className="form-label" htmlFor="create-secret">Admin Secret Key</label>
        <div className="input-wrapper">
          <span className="input-icon"><IconKey /></span>
          <input
            id="create-secret"
            type="password"
            className="form-input"
            placeholder="Secret key from server config"
            value={secret}
            onChange={e => setSecret(e.target.value)}
            required
          />
        </div>
        <p className="secret-note">Set via ADMIN_CREATE_SECRET in the server .env file.</p>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="create-username">Username</label>
        <div className="input-wrapper">
          <span className="input-icon"><IconUser /></span>
          <input
            id="create-username"
            type="text"
            className="form-input"
            placeholder="Admin username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
            maxLength={50}
          />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="create-email">Email address</label>
        <div className="input-wrapper">
          <span className="input-icon"><IconMail /></span>
          <input
            id="create-email"
            type="email"
            className="form-input"
            placeholder="admin@example.com"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="create-password">Password</label>
        <PasswordInput
          id="create-password"
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="At least 8 characters"
        />
      </div>

      <button id="btn-create-admin" type="submit" className="btn-primary" disabled={loading}>
        {loading ? <span className="spinner" /> : 'Create Admin Account'}
      </button>

      <div style={{ textAlign:'center', marginTop:'20px' }}>
        <button
          type="button"
          style={{ background:'none', border:'none', color:'var(--blue-300)', fontSize:'13px', cursor:'pointer', fontFamily:'inherit', fontWeight:600 }}
          onClick={onSwitchLogin}
        >
          Back to admin login
        </button>
      </div>
    </form>
  );
}

// ── PAGE COMPONENT ────────────────────────────────────────────
export default function AdminLoginPage() {
  const [view, setView] = useState('login'); // 'login' | 'create'

  return (
    <>
      <title>UniConnect — Admin Portal</title>
      <div className="admin-layout">
        <div className="admin-card">
          <div className="admin-header">
            <div className="admin-icon-wrap">
              <IconShield />
            </div>
            <h1>
              {view === 'login' ? 'Admin Portal' : 'Create Admin'}
            </h1>
            <p>
              {view === 'login'
                ? 'Restricted access — administrators only.'
                : 'Register a new administrator account.'}
            </p>
          </div>

          {view === 'login'
            ? <AdminLoginForm  onSwitchCreate={() => setView('create')} />
            : <CreateAdminForm onSwitchLogin={()  => setView('login')}  />}
        </div>


      </div>
    </>
  );
}
