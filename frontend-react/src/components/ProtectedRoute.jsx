import { useState, useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { resendVerification } from '../api/authApi';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { token, role, isVerified, checkVerified } = useAuth();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!token) { setChecking(false); return; }
    if (isVerified !== null) { setChecking(false); return; }
    checkVerified().finally(() => setChecking(false));
  }, [token, isVerified, checkVerified]);

  if (!token) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(role)) return <Navigate to="/login" replace />;
  // Admins are always pre-verified — skip the email verification wall
  if (role === 'admin') return children;
  if (checking) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
      <div style={{ width: '40px', height: '40px', border: '4px solid #e2e8f0', borderTopColor: '#2563eb', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
    </div>
  );
  if (!isVerified) return <VerifyEmailWall />;

  return children;
}

function VerifyEmailWall() {
  const { logout } = useAuth();
  const [countdown, setCountdown]   = useState(60);
  const [sending,   setSending]     = useState(false);
  const [sent,      setSent]        = useState(false);
  const [checking,  setChecking]    = useState(false);
  const { checkVerified }           = useAuth();

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const handleResend = async () => {
    setSending(true);
    try {
      await resendVerification();
      setSent(true);
      setCountdown(60);
    } catch { /* ignore */ }
    finally { setSending(false); }
  };

  const handleCheck = async () => {
    setChecking(true);
    await checkVerified();
    setChecking(false);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: '24px' }}>
      <div style={{ maxWidth: '440px', width: '100%', background: '#fff', borderRadius: '20px', padding: '48px 40px', textAlign: 'center', boxShadow: '0 8px 40px rgba(0,0,0,0.08)' }}>
        <div style={{ width: '72px', height: '72px', background: '#eff6ff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', fontSize: '32px' }}>
          📧
        </div>
        <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', margin: '0 0 10px' }}>Check your inbox</h2>
        <p style={{ color: '#64748b', fontSize: '14px', lineHeight: 1.7, margin: '0 0 32px' }}>
          We sent a verification link to your email address.<br />
          Click it to activate your account, then come back here.
        </p>

        {sent && (
          <div style={{ background: '#d1fae5', color: '#065f46', borderRadius: '10px', padding: '10px 16px', fontSize: '13px', fontWeight: 600, marginBottom: '20px' }}>
            ✓ New verification email sent!
          </div>
        )}

        <button
          onClick={handleCheck}
          disabled={checking}
          style={{ width: '100%', padding: '13px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '10px', fontWeight: 700, fontSize: '15px', cursor: checking ? 'not-allowed' : 'pointer', marginBottom: '12px', fontFamily: 'inherit', opacity: checking ? 0.7 : 1 }}
        >
          {checking ? 'Checking…' : "I've verified my email"}
        </button>

        {countdown > 0 ? (
          <p style={{ color: '#94a3b8', fontSize: '13px', margin: '0 0 20px' }}>
            Resend available in <strong style={{ color: '#2563eb' }}>{countdown}s</strong>
          </p>
        ) : (
          <button
            onClick={handleResend}
            disabled={sending}
            style={{ background: 'none', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 20px', color: '#475569', fontSize: '13px', fontWeight: 600, cursor: sending ? 'not-allowed' : 'pointer', marginBottom: '20px', fontFamily: 'inherit' }}
          >
            {sending ? 'Sending…' : 'Resend verification email'}
          </button>
        )}

        <div>
          <button onClick={logout} style={{ background: 'none', border: 'none', color: '#94a3b8', fontSize: '13px', cursor: 'pointer', fontFamily: 'inherit' }}>
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
