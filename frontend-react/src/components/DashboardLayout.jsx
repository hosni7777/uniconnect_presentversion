import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { IconLogOut, IconUser, IconBuilding } from './Icons';
import ChatBot from './ChatBot';
import * as studentApi from '../api/studentApi';
import * as companyApi from '../api/companyApi';
import topLogo from '../assets/logo-transparent.png';
import FloatingBackground from './FloatingBackground';
import SettingsModal from './SettingsModal';
import * as authApi from '../api/authApi';
import { IconMail } from './Icons';

export default function DashboardLayout({ children, navItems, activeTab, onTabChange }) {
  const { logout, role } = useAuth();
  const [profile, setProfile] = useState(null);
  const [authUser, setAuthUser] = useState(null);
  const [profileExists, setProfileExists] = useState(false);
  const [isCheckingProfile, setIsCheckingProfile] = useState(true);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(60);
  const [profileRefreshKey, setProfileRefreshKey] = useState(0);

  // Listen for profile updates dispatched by child views (e.g. after photo upload)
  useEffect(() => {
    const handler = () => setProfileRefreshKey(k => k + 1);
    window.addEventListener('profile-updated', handler);
    return () => window.removeEventListener('profile-updated', handler);
  }, []);

  // Poll for verification if needed
  useEffect(() => {
    let intervalId;
    const fetchAuth = async () => {
      try {
        const res = await authApi.getMe();
        setAuthUser(res.data);
        if (res.data && res.data.is_verified) {
          clearInterval(intervalId); // stop polling once verified
        }
      } catch (err) {
        console.error("Failed to fetch auth user", err);
      }
    };
    
    fetchAuth(); // initial fetch

    // Start polling every 3 seconds
    intervalId = setInterval(fetchAuth, 3000);
    
    return () => clearInterval(intervalId);
  }, []);

  // Resend Verification Timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown(prev => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    try {
      await authApi.resendVerification();
      setResendCooldown(60);
    } catch (err) {
      console.error("Failed to resend verification", err);
    }
  };

  // Fetch profile to see if it exists
  useEffect(() => {
    const fetchProfile = async () => {
      // Only fetch if verified
      if (!authUser?.is_verified) return;

      try {
        if (role === 'student') {
          const res = await studentApi.getStudentProfile();
          setProfile(res.data);
          setProfileExists(true);
        } else if (role === 'company') {
          const res = await companyApi.getCompanyProfile();
          setProfile(res.data);
          setProfileExists(true);
        }
      } catch (e) {
        console.error("Failed to fetch profile for sidebar", e);
        if (e.response && e.response.status === 404) {
          setProfileExists(false);
          onTabChange('profile'); // Force to profile tab
        }
      } finally {
        setIsCheckingProfile(false);
      }
    };
    fetchProfile();
  }, [role, authUser?.is_verified, onTabChange, profileRefreshKey]);

  // Full screen loading while checking profile status
  if (!authUser || (authUser.is_verified && isCheckingProfile)) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--gray-50)' }}>
        <FloatingBackground />
        <div className="loading-wrap" style={{ position: 'relative', zIndex: 1 }}><div className="loading-dots"><span/><span/><span/></div></div>
      </div>
    );
  }

  // Only lock navigation if the email is not verified
  const isLocked = !authUser?.is_verified;
  const displayNavItems = isLocked ? navItems.filter(i => i.id === 'profile') : navItems;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: 'transparent', position: 'relative', zIndex: 0 }}>
      <FloatingBackground />
      {/* TOP NAVBAR */}
      <header style={{
        height: '76px', background: 'white', borderBottom: '1px solid var(--gray-200)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 32px',
        position: 'sticky', top: 0, zIndex: 100, boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', minWidth: '230px' }}>
          <img
            src={topLogo}
            alt="UniConnect Logo"
            style={{ height: '58px', width: 'auto', objectFit: 'contain', display: 'block' }}
          />
        </div>

        {/* Navigation */}
        <nav style={{ display: 'flex', gap: '8px' }}>
          {displayNavItems.map(item => (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '8px 16px', borderRadius: '100px',
                border: 'none', cursor: 'pointer',
                background: activeTab === item.id ? 'var(--blue-50)' : 'transparent',
                color: activeTab === item.id ? 'var(--blue-600)' : 'var(--gray-600)',
                fontWeight: activeTab === item.id ? '600' : '500',
                fontSize: '14px', transition: 'all 0.2s',
                fontFamily: 'inherit'
              }}
              onMouseOver={e => { if (activeTab !== item.id) e.currentTarget.style.background = 'var(--gray-100)'; }}
              onMouseOut={e => { if (activeTab !== item.id) e.currentTarget.style.background = 'transparent'; }}
            >
              <item.icon size={16} /> {item.label}
            </button>
          ))}
        </nav>

        {/* Settings Dropdown */}
        <div style={{ position: 'relative' }}>
          <button 
            onClick={() => setDropdownOpen(!dropdownOpen)} 
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              background: 'none', border: 'none', color: 'var(--gray-700)',
              fontSize: '14px', fontWeight: '600', cursor: 'pointer', fontFamily: 'inherit',
              padding: '8px 16px', borderRadius: '100px', transition: 'background 0.2s'
            }}
            onMouseOver={e => e.currentTarget.style.background = 'var(--gray-100)'}
            onMouseOut={e => e.currentTarget.style.background = 'transparent'}
          >
            <div style={{
              width: '28px', height: '28px', borderRadius: '50%', background: 'var(--blue-100)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--blue-600)',
              fontWeight: '700', fontSize: '12px', overflow: 'hidden'
            }}>
              {profile?.profile_picture ? (
                <img src={profile.profile_picture} alt="Profile" style={{width:'100%', height:'100%', objectFit:'cover'}} />
              ) : (
                <IconUser size={14} />
              )}
            </div>
            Settings
          </button>

          {dropdownOpen && (
            <>
              <div 
                style={{ position: 'fixed', inset: 0, zIndex: 90 }} 
                onClick={() => setDropdownOpen(false)} 
              />
              <div style={{
                position: 'absolute', top: 'calc(100% + 8px)', right: 0, width: '260px',
                background: 'white', borderRadius: '12px', boxShadow: '0 10px 40px rgba(0,0,0,0.12)',
                border: '1px solid var(--gray-200)', zIndex: 100, overflow: 'hidden',
                animation: 'slideInRight 0.2s ease'
              }}>
                <div style={{ padding: '16px', borderBottom: '1px solid var(--gray-100)', background: 'var(--gray-50)' }}>
                  <p style={{ fontSize: '14px', fontWeight: '700', color: 'var(--gray-900)' }}>
                    {role === 'student' ? profile?.full_name : profile?.company_name}
                  </p>
                  <p style={{ fontSize: '13px', color: 'var(--gray-500)', marginTop: '2px', wordBreak: 'break-all' }}>
                    {profile?.contact_email || 'No email provided'}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px' }}>
                    <span style={{ padding: '2px 8px', background: 'var(--blue-100)', color: 'var(--blue-700)', borderRadius: '100px', fontSize: '11px', fontWeight: '700', textTransform: 'uppercase' }}>
                      {role}
                    </span>
                  </div>
                </div>
                
                <div style={{ padding: '8px' }}>
                  <button 
                    onClick={() => { setDropdownOpen(false); setShowSettingsModal(true); }}
                    style={{
                      width: '100%', textAlign: 'left', padding: '10px 12px', background: 'none', border: 'none',
                      fontSize: '14px', color: 'var(--gray-700)', cursor: 'pointer', borderRadius: '8px',
                      display: 'flex', alignItems: 'center', gap: '10px', transition: 'background 0.2s'
                    }}
                    onMouseOver={e => e.currentTarget.style.background = 'var(--gray-100)'}
                    onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <IconBuilding size={16} /> Account Settings
                  </button>
                  <button 
                    onClick={logout}
                    style={{
                      width: '100%', textAlign: 'left', padding: '10px 12px', background: 'none', border: 'none',
                      fontSize: '14px', color: 'var(--error)', cursor: 'pointer', borderRadius: '8px',
                      display: 'flex', alignItems: 'center', gap: '10px', transition: 'background 0.2s'
                    }}
                    onMouseOver={e => e.currentTarget.style.background = '#fee2e2'}
                    onMouseOut={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <IconLogOut size={16} /> Sign Out
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </header>

      {/* MAIN CONTAINER (Left Sidebar + Right Content) */}
      <div style={{ display: 'flex', flex: 1, maxWidth: '1200px', margin: '0 auto', width: '100%', padding: '32px' }}>
        
        {/* LEFT PROFILE SIDEBAR */}
        {activeTab !== 'profile' && (
        <aside style={{ width: '280px', flexShrink: 0, marginRight: '32px' }}>
          <div style={{ 
            background: 'white', borderRadius: '16px', padding: '24px', 
            border: '1px solid var(--gray-200)', boxShadow: '0 4px 12px rgba(0,0,0,0.02)',
            position: 'sticky', top: '96px' 
          }}>
            {/* Avatar */}
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
              <div style={{ 
                width: '100px', height: '100px', borderRadius: '50%', 
                background: 'var(--blue-50)', border: '4px solid white',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                overflow: 'hidden', color: 'var(--blue-500)', fontSize: '32px', fontWeight: '800'
              }}>
                {profile?.profile_picture ? (
                  <img src={profile.profile_picture} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  (profile?.full_name?.charAt(0) || profile?.company_name?.charAt(0) || 'U').toUpperCase()
                )}
              </div>
            </div>

            {/* User Info */}
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '18px', fontWeight: '700', color: 'var(--gray-900)', marginBottom: '4px' }}>
                {role === 'student' ? (profile?.full_name || 'Loading...') : (profile?.company_name || 'Loading...')}
              </h2>
              <p style={{ fontSize: '14px', color: 'var(--gray-500)', textTransform: 'capitalize' }}>
                {role === 'student' ? (profile?.field_of_study || 'Student') : (profile?.field_of_work || 'Company')}
              </p>
              {profile?.contact_email && (
                <p style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '4px' }}>{profile.contact_email}</p>
              )}
            </div>

            {/* Quick Stats / Info */}
            <div style={{ borderTop: '1px solid var(--gray-100)', paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {role === 'student' && profile?.graduation_year && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--gray-500)' }}>Class of</span>
                  <span style={{ fontWeight: '600', color: 'var(--gray-800)' }}>{profile.graduation_year}</span>
                </div>
              )}
              {role === 'company' && profile?.location && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--gray-500)' }}>Location</span>
                  <span style={{ fontWeight: '600', color: 'var(--gray-800)' }}>{profile.location}</span>
                </div>
              )}
              {role === 'company' && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                  <span style={{ color: 'var(--gray-500)' }}>Status</span>
                  <span style={{ fontWeight: '600', color: profile?.is_approved ? '#10b981' : '#ef4444' }}>
                    {profile?.is_approved ? 'Verified' : 'Pending'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </aside>
        )}

      <div style={{ flex: 1, minWidth: 0, paddingLeft: '0' }}>
        {/* Verification Blocker Overlay */}
        {authUser && !authUser.is_verified ? (
          <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'var(--gray-50)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px' }}>
             <FloatingBackground />
             <div className="card" style={{ maxWidth: '450px', textAlign: 'center', position: 'relative', zIndex: 1, padding: '48px 32px' }}>
                <IconMail size={48} color="var(--brand-primary)" style={{ marginBottom: '24px' }} />
                <h2 style={{ fontSize: '24px', fontWeight: '800', marginBottom: '16px' }}>Verify Your Email</h2>
                <p style={{ color: 'var(--gray-600)', lineHeight: '1.6', marginBottom: '32px' }}>
                  We've sent a verification link to <strong>{authUser.email}</strong>. 
                  Please click the link to verify your account. This page will automatically refresh once verified.
                </p>
                 <div className="loading-wrap" style={{ minHeight: 'auto', marginBottom: '24px' }}><div className="loading-dots"><span/><span/><span/></div></div>
                 
                 <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                   <button 
                     onClick={handleResend} 
                     disabled={resendCooldown > 0}
                     className="btn-primary" 
                     style={{ opacity: resendCooldown > 0 ? 0.6 : 1 }}
                   >
                     {resendCooldown > 0 ? `Resend Email (${resendCooldown}s)` : 'Resend Email'}
                   </button>
                   <button onClick={logout} className="btn-ghost">Log out</button>
                 </div>
              </div>
           </div>
        ) : (
          <main style={{ flex: 1, minWidth: 0 }}>
            <header style={{ marginBottom: '24px' }}>
              <h1 style={{ fontSize: '24px', fontWeight: '800', color: 'var(--gray-900)' }}>
                {navItems.find(i => i.id === activeTab)?.label || 'Dashboard'}
                {!profileExists && authUser?.is_verified && (
                  <span style={{ fontSize: '14px', fontWeight: 'normal', color: 'var(--red-600)', background: 'var(--red-50)', padding: '4px 12px', borderRadius: '100px', marginLeft: '12px', display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle' }}>
                    Profile Creation Required
                  </span>
                )}
              </h1>
            </header>
            <div style={{ width: '100%' }}>
              {children}
            </div>
          </main>
        )}
      </div>
    </div>
      
    {/* Floating AI Assistant */}
      <ChatBot />

      {showSettingsModal && (
        <SettingsModal onClose={() => setShowSettingsModal(false)} />
      )}
    </div>
  );
}
