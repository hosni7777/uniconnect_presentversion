import React, { useState, useEffect } from 'react';
import { IconX, IconAlertCircle, IconCheck, IconLock, IconUser, IconMail } from './Icons';
import * as authApi from '../api/authApi';

export default function SettingsModal({ onClose }) {
  const [user,           setUser]           = useState(null);
  const [loading,        setLoading]        = useState(true);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resetCooldown,  setResetCooldown]  = useState(0);
  const [message,        setMessage]        = useState(null);

  useEffect(() => {
    authApi.getMe().then(res => {
      setUser(res.data);
      setLoading(false);
    }).catch(() => {
      setMessage({ type: 'error', text: 'Failed to load user info.' });
      setLoading(false);
    });
  }, []);

  // Countdown timers
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => setResendCooldown(p => p - 1), 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const t = setInterval(() => setResetCooldown(p => p - 1), 1000);
    return () => clearInterval(t);
  }, [resetCooldown]);

  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    try {
      await authApi.resendVerification();
      setResendCooldown(60);
      setMessage({ type: 'success', text: 'Verification email sent! Check your inbox.' });
    } catch {
      setMessage({ type: 'error', text: 'Failed to send verification email.' });
    }
  };

  const handleSendPasswordReset = async () => {
    if (resetCooldown > 0 || !user?.email) return;
    try {
      await authApi.forgotPassword(user.email);
      setResetCooldown(60);
      setMessage({ type: 'success', text: `Password reset link sent to ${user.email}. Check your inbox.` });
    } catch {
      setMessage({ type: 'error', text: 'Failed to send reset email. Please try again.' });
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1000 }}>
      <div className="modal" style={{ maxWidth: '460px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Account Settings</h3>
          <button className="modal-close" onClick={onClose}><IconX /></button>
        </div>

        {loading ? (
          <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', padding: '4px 0' }}>

            {message && (
              <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>
                {message.type === 'error' ? <IconAlertCircle /> : <IconCheck />} {message.text}
              </div>
            )}

            {/* ── Account Details ── */}
            <div style={{ background: 'var(--gray-50)', padding: '16px', borderRadius: '12px', border: '1px solid var(--gray-200)' }}>
              <h4 style={{ fontSize: '13px', fontWeight: '700', marginBottom: '14px', color: 'var(--gray-700)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconUser size={15} /> Account Details
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--gray-500)', textTransform: 'uppercase' }}>Username</span>
                  <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--gray-900)' }}>{user?.username}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--gray-500)', textTransform: 'uppercase' }}>Email</span>
                  <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--gray-900)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <IconMail size={13} color="var(--gray-400)" /> {user?.email}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--gray-500)', textTransform: 'uppercase' }}>Email Status</span>
                  {user?.is_verified ? (
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#16a34a', background: '#dcfce7', padding: '3px 10px', borderRadius: '100px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <IconCheck size={12} /> Verified
                    </span>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: '700', color: '#d97706', background: '#fef3c7', padding: '3px 10px', borderRadius: '100px' }}>
                        Unverified
                      </span>
                      <button
                        onClick={handleResendVerification}
                        disabled={resendCooldown > 0}
                        style={{ fontSize: '12px', color: 'var(--blue-600)', background: 'none', border: 'none', cursor: resendCooldown > 0 ? 'default' : 'pointer', fontWeight: '600', padding: 0, opacity: resendCooldown > 0 ? 0.5 : 1, fontFamily: 'inherit' }}
                      >
                        {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend Email'}
                      </button>
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--gray-500)', textTransform: 'uppercase' }}>Role</span>
                  <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--blue-700)', background: 'var(--blue-50)', padding: '3px 10px', borderRadius: '100px', textTransform: 'capitalize' }}>
                    {user?.role}
                  </span>
                </div>
              </div>
            </div>

            {/* ── Password ── */}
            <div style={{ background: 'var(--gray-50)', padding: '16px', borderRadius: '12px', border: '1px solid var(--gray-200)' }}>
              <h4 style={{ fontSize: '13px', fontWeight: '700', marginBottom: '6px', color: 'var(--gray-700)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconLock size={15} /> Password
              </h4>
              <p style={{ fontSize: '13px', color: 'var(--gray-500)', marginBottom: '14px', lineHeight: 1.5 }}>
                We'll send a secure reset link to <strong>{user?.email}</strong>. Click the link in the email to set a new password.
              </p>
              <button
                onClick={handleSendPasswordReset}
                disabled={resetCooldown > 0}
                className="btn-ghost"
                style={{ margin: 0, width: '100%', opacity: resetCooldown > 0 ? 0.6 : 1, cursor: resetCooldown > 0 ? 'default' : 'pointer' }}
              >
                {resetCooldown > 0 ? `Reset link sent — check your inbox (${resetCooldown}s)` : 'Send Password Reset Email'}
              </button>
            </div>

          </div>
        )}
      </div>
    </div>
  );
}
