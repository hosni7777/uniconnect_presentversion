import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../api/authApi';
import platformLogo from '../assets/logo-transparent.png';

export default function ResetPasswordPage() {
  const [searchParams]  = useSearchParams();
  const navigate        = useNavigate();
  const token           = searchParams.get('token');

  const [newPassword,     setNewPassword]     = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading,         setLoading]         = useState(false);
  const [message,         setMessage]         = useState(null);
  const [done,            setDone]            = useState(false);

  useEffect(() => {
    if (!token) setMessage({ type: 'error', text: 'Invalid or missing reset link. Please request a new one.' });
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setMessage({ type: 'error', text: 'Password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: "Passwords don't match." });
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      await resetPassword(token, newPassword);
      setDone(true);
      setMessage({ type: 'success', text: 'Password reset successfully! You can now sign in.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.detail || 'Reset link is invalid or expired.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--gray-50)', padding: '24px' }}>
      <div style={{ width: '100%', maxWidth: '420px' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <img src={platformLogo} alt="UniConnect" style={{ height: '52px', objectFit: 'contain' }} />
        </div>

        <div className="card" style={{ padding: '40px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--gray-900)', marginBottom: '8px' }}>
            Set New Password
          </h2>
          <p style={{ color: 'var(--gray-500)', fontSize: '14px', marginBottom: '28px' }}>
            Choose a strong password for your account.
          </p>

          {message && (
            <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`} style={{ marginBottom: '20px' }}>
              {message.text}
            </div>
          )}

          {!done ? (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label-sm">New Password</label>
                <input
                  type="password"
                  className="plain-input"
                  placeholder="At least 8 characters"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  disabled={!token}
                  required
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label-sm">Confirm New Password</label>
                <input
                  type="password"
                  className="plain-input"
                  placeholder="Repeat your new password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  disabled={!token}
                  required
                />
              </div>
              <button
                type="submit"
                className="btn-primary"
                disabled={loading || !token}
                style={{ marginTop: '8px' }}
              >
                {loading ? 'Resetting...' : 'Reset Password'}
              </button>
            </form>
          ) : (
            <button className="btn-primary" onClick={() => navigate('/login')}>
              Go to Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/login')}
            style={{ marginTop: '16px', width: '100%', background: 'none', border: 'none', color: 'var(--gray-500)', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit' }}
          >
            ← Back to Sign In
          </button>
        </div>
      </div>
    </div>
  );
}
