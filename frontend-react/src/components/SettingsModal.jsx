import React, { useState, useEffect } from 'react';
import { IconX, IconAlertCircle, IconCheck, IconLock, IconUser, IconMail } from './Icons';
import * as authApi from '../api/authApi';

export default function SettingsModal({ onClose }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [message, setMessage] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    authApi.getMe().then(res => {
      setUser(res.data);
      setLoading(false);
    }).catch(err => {
      setMessage({ type: 'error', text: 'Failed to load user info.' });
      setLoading(false);
    });
  }, []);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: "New passwords don't match." });
      return;
    }
    if (!currentPassword || !newPassword) {
      setMessage({ type: 'error', text: "Please fill all password fields." });
      return;
    }
    
    setIsSaving(true);
    setMessage(null);
    try {
      await authApi.changePassword(currentPassword, newPassword);
      setMessage({ type: 'success', text: "Password changed successfully!" });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.detail || "Failed to change password." });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1000 }}>
      <div className="modal" style={{ maxWidth: '500px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">Account Settings</h3>
          <button className="modal-close" onClick={onClose}><IconX /></button>
        </div>
        
        {loading ? (
           <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {message && (
              <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>
                {message.type === 'error' ? <IconAlertCircle /> : <IconCheck />} {message.text}
              </div>
            )}
            
            {/* User Info Section */}
            <div style={{ background: 'var(--gray-50)', padding: '16px', borderRadius: '12px', border: '1px solid var(--gray-200)' }}>
              <h4 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '16px', color: 'var(--gray-700)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconUser size={16} /> Profile Details
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--gray-500)', textTransform: 'uppercase', marginBottom: '4px' }}>Username</div>
                  <div style={{ fontSize: '15px', color: 'var(--gray-900)', fontWeight: '500' }}>{user?.username}</div>
                </div>
                <div>
                  <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--gray-500)', textTransform: 'uppercase', marginBottom: '4px' }}>Email</div>
                  <div style={{ fontSize: '15px', color: 'var(--gray-900)', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <IconMail size={14} color="var(--gray-400)" /> {user?.email}
                  </div>
                </div>
              </div>
            </div>

            {/* Change Password Section */}
            <div>
              <h4 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '16px', color: 'var(--gray-700)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <IconLock size={16} /> Change Password
              </h4>
              <form onSubmit={handleChangePassword} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <input 
                    type="password" 
                    className="plain-input" 
                    placeholder="Current Password" 
                    value={currentPassword} 
                    onChange={e => setCurrentPassword(e.target.value)} 
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <input 
                    type="password" 
                    className="plain-input" 
                    placeholder="New Password" 
                    value={newPassword} 
                    onChange={e => setNewPassword(e.target.value)} 
                  />
                </div>
                <div className="form-group" style={{ marginBottom: '8px' }}>
                  <input 
                    type="password" 
                    className="plain-input" 
                    placeholder="Confirm New Password" 
                    value={confirmPassword} 
                    onChange={e => setConfirmPassword(e.target.value)} 
                  />
                </div>
                <button type="submit" className="btn-primary" disabled={isSaving} style={{ margin: 0 }}>
                  {isSaving ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </div>
            
          </div>
        )}
      </div>
    </div>
  );
}
