import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { IconBuilding, IconBriefcase, IconSearch, IconX, IconAlertCircle, IconCheck, IconFileText, IconUser } from '../components/Icons';
import * as api from '../api/companyApi';
import companyLogo from '../assets/logo.jpg';

export default function CompanyDashboard() {
  const [activeTab,      setActiveTab]      = useState('opportunities');
  const [profileChecked, setProfileChecked] = useState(false);
  const [hasProfile,     setHasProfile]     = useState(true);

  useEffect(() => {
    api.getCompanyProfile()
      .then(() => { setHasProfile(true);  setProfileChecked(true); })
      .catch(e => {
        setHasProfile(e.response?.status !== 404);
        setProfileChecked(true);
        if (e.response?.status === 404) setActiveTab('profile');
      });
  }, []);

  const navItems = [
    { id: 'opportunities', label: 'My Opportunities', icon: IconBriefcase },
    { id: 'profile',       label: 'Company Profile',  icon: IconBuilding },
    { id: 'search',        label: 'Search Students',  icon: IconSearch }
  ];

  const handleTabChange = (tab) => {
    if (!hasProfile && tab !== 'profile') {
      alert('Please complete your company profile before accessing other features.');
      return;
    }
    setActiveTab(tab);
  };

  if (!profileChecked) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
      <div style={{ width: '40px', height: '40px', border: '4px solid #e2e8f0', borderTopColor: '#2563eb', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
    </div>
  );

  return (
    <DashboardLayout navItems={navItems} activeTab={activeTab} onTabChange={handleTabChange}>
      {!hasProfile && activeTab !== 'profile' && (
        <div style={{ background: '#fef9c3', border: '1px solid #fde68a', borderRadius: '10px', padding: '14px 20px', marginBottom: '20px', color: '#92400e', fontWeight: 600, fontSize: '14px' }}>
          ⚠️ Please complete your company profile to access all features.
        </div>
      )}
      {activeTab === 'opportunities' && <OpportunitiesView />}
      {activeTab === 'profile'       && <CompanyProfileView onProfileSaved={() => setHasProfile(true)} />}
      {activeTab === 'search'        && <CompanySearchView />}
    </DashboardLayout>
  );
}

// ── OPPORTUNITIES VIEW ─────────────────────────────────────────
function OpportunitiesView() {
  const [opps, setOpps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [viewingApplicants, setViewingApplicants] = useState(null); // opp ID
  const [applicants, setApplicants] = useState([]);
  const [stats, setStats] = useState({ open: 0, closed: 0, total_apps: 0 });

  useEffect(() => { loadOpps(); }, []);

  const loadOpps = async () => {
    try {
      const res = await api.getMyOpportunities();
      const data = res.data;
      setOpps(data);
      setStats({
        open: data.filter(o => o.is_open).length,
        closed: data.filter(o => !o.is_open).length,
        total_apps: data.reduce((acc, curr) => acc + (curr.applications_count || 0), 0)
      });
    } catch(e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleToggleStatus = async (id, currentStatus) => {
    try {
      await api.toggleOpportunityStatus(id, !currentStatus);
      loadOpps();
    } catch (e) { alert("Failed to change status."); }
  };

  const handleDelete = async (id) => {
    if(!window.confirm('Delete this opportunity?')) return;
    try {
      await api.deleteOpportunity(id);
      loadOpps();
    } catch(e) { alert("Failed to delete"); }
  };

  const openApplicants = async (id) => {
    setViewingApplicants(id);
    setApplicants([]);
    try {
      const res = await api.getApplicants(id);
      const apps = res.data;
      const enrichedApps = await Promise.all(apps.map(async (app) => {
        try {
          const studentRes = await api.getStudentById(app.student_id);
          return { ...app, student: studentRes.data };
        } catch(e) {
          return { ...app, student: { full_name: 'Unknown Student' } };
        }
      }));
      setApplicants(enrichedApps);
    } catch(e) { console.error(e); }
  };

  const updateAppStatus = async (appId, status) => {
    try {
      await api.updateApplicationStatus(appId, status);
      openApplicants(viewingApplicants); // refresh list
    } catch(e) { alert('Failed to update status'); }
  };

  if (showCreate) {
    return <CreateOpportunityForm onCancel={() => setShowCreate(false)} onSuccess={() => {setShowCreate(false); loadOpps();}} />;
  }

  return (
    <div>
      <div className="dash-hero" style={{background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)'}}>
        <div className="dash-hero-content">
          <h2>Manage Your Postings</h2>
          <p>Create opportunities, review applications, and find the best talent for your organization.</p>
          <div className="dash-hero-stats">
            <div className="dash-hero-stat">
              <div className="num">{stats.open}</div>
              <div className="lbl">Active Postings</div>
            </div>
            <div className="dash-hero-stat">
              <div className="num">{stats.closed}</div>
              <div className="lbl">Closed Postings</div>
            </div>
          </div>
        </div>
      </div>

      <div className="section-header">
        <h2 className="section-title">All Opportunities</h2>
        <button className="btn-primary" style={{width:'auto', margin:0}} onClick={() => setShowCreate(true)}>+ Create New</button>
      </div>

      {loading ? (
        <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
      ) : opps.length === 0 ? (
        <div className="empty-state card">
          <IconBriefcase />
          <h3>No opportunities yet</h3>
          <p>Create a job or internship posting to start receiving applications.</p>
        </div>
      ) : (
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(350px, 1fr))', gap:'20px'}}>
          {opps.map(opp => (
            <div key={opp.id} className="mgmt-card">
              <div className="mgmt-card-header">
                <div>
                  <div style={{fontSize:'16px', fontWeight:'700', color:'var(--gray-900)', marginBottom:'6px'}}>{opp.title}</div>
                  <div style={{display:'flex', gap:'6px'}}>
                    <span className={`badge ${opp.type === 'job' ? 'badge-blue' : 'badge-purple'}`}>{opp.type}</span>
                    <span className={`badge ${opp.is_open ? 'badge-green' : 'badge-gray'}`}>{opp.is_open ? 'Open' : 'Closed'}</span>
                    <span className="badge badge-yellow">{opp.applications_count || 0} Apps</span>
                  </div>
                </div>
              </div>
              <div style={{padding:'0 22px 18px', fontSize:'13px', color:'var(--gray-600)'}}>
                <div style={{marginBottom:'4px'}}><strong>Salary:</strong> {opp.salary_min ? `$${opp.salary_min} - $${opp.salary_max}` : 'Unpaid/TBD'}</div>
                <div><strong>Posted:</strong> {new Date(opp.created_at).toLocaleDateString()}</div>
              </div>
              <div className="mgmt-card-footer">
                <button className="btn-sm btn-primary-sm" style={{flex:1, justifyContent:'center'}} onClick={() => openApplicants(opp.id)}>
                  View Applicants
                </button>
                <button className="btn-sm btn-ghost-sm" style={{flex:1, justifyContent:'center'}} onClick={() => handleToggleStatus(opp.id, opp.is_open)}>
                  {opp.is_open ? 'Close' : 'Reopen'}
                </button>
                <button className="btn-sm btn-danger-sm" onClick={() => handleDelete(opp.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {viewingApplicants && (
        <>
          <div className="drawer-overlay" onClick={() => setViewingApplicants(null)}></div>
          <div className="drawer">
            <div className="drawer-header">
              <h3 style={{fontSize:'18px', fontWeight:'800', color:'var(--gray-900)'}}>Review Applicants</h3>
              <button className="modal-close" onClick={() => setViewingApplicants(null)}><IconX /></button>
            </div>
            <div className="drawer-body">
              {applicants.length === 0 ? (
                <div className="empty-state">
                  <IconUser />
                  <h3>No applicants yet</h3>
                  <p>Check back later when students apply.</p>
                </div>
              ) : (
                <div>
                  {applicants.map(app => (
                    <div key={app.id} className="applicant-card">
                      <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:'16px'}}>
                        <div style={{display:'flex', gap:'12px', alignItems:'center'}}>
                          <div className="applicant-avatar">{(app.student?.full_name || 'U').charAt(0).toUpperCase()}</div>
                          <div>
                            <div style={{fontSize:'15px', fontWeight:'700', color:'var(--gray-900)'}}>{app.student.full_name}</div>
                            <div style={{fontSize:'13px', color:'var(--gray-500)'}}>{app.student.field_of_study || 'Student'}</div>
                          </div>
                        </div>
                        <span className={`badge ${app.status === 'accepted' ? 'badge-green' : app.status === 'rejected' ? 'badge-red' : 'badge-yellow'}`}>
                          {app.status}
                        </span>
                      </div>

                      {app.student.skills && app.student.skills.length > 0 && (
                        <div className="skills-list" style={{ marginBottom: '16px' }}>
                          {app.student.skills.map(s => <span key={s.id} className="skill-chip">{s.name}</span>)}
                        </div>
                      )}

                      {app.cover_letter && (
                        <div style={{marginBottom:'16px'}}>
                          <div style={{fontSize:'12px', fontWeight:'700', color:'var(--gray-400)', textTransform:'uppercase', marginBottom:'6px'}}>Cover Letter</div>
                          <div className="cover-box" style={{fontSize:'12.5px'}}>{app.cover_letter}</div>
                        </div>
                      )}

                      <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'8px', fontSize:'13px', marginBottom:'16px', color:'var(--gray-700)'}}>
                        <div><strong>Email:</strong> {app.student.contact_email ? <a href={`mailto:${app.student.contact_email}`} style={{color:'var(--blue-600)'}}>{app.student.contact_email}</a> : 'N/A'}</div>
                        <div><strong>Phone:</strong> {app.student.contact_phone || 'N/A'}</div>
                      </div>

                      {app.student.cv && (
                        <a href={app.student.cv.file_path} target="_blank" rel="noreferrer" className="btn-sm btn-ghost-sm" style={{textDecoration:'none', marginBottom:'16px', display:'inline-flex'}}>
                          <IconFileText size={16} /> View CV / Resume
                        </a>
                      )}

                      <div className="divider" style={{margin:'16px 0'}}></div>

                      <div style={{display:'flex', gap:'10px'}}>
                        <button className="btn-success-sm" style={{flex: 1, padding:'10px', border:'none', borderRadius:'var(--radius-sm)', fontWeight:'600', cursor:'pointer'}} disabled={app.status==='accepted'} onClick={() => updateAppStatus(app.id, 'accepted')}>Accept Candidate</button>
                        <button className="btn-danger-sm" style={{flex: 1, padding:'10px', border:'none', borderRadius:'var(--radius-sm)', fontWeight:'600', cursor:'pointer'}} disabled={app.status==='rejected'} onClick={() => updateAppStatus(app.id, 'rejected')}>Reject Candidate</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function CreateOpportunityForm({ onCancel, onSuccess }) {
  const [formData, setFormData] = useState({ title: '', description: '', type: 'job', field: 'software', salary_min: '', salary_max: '', currency: 'USD', period: 'month', application_url: '' });
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = { ...formData };
    if (!payload.salary_min) delete payload.salary_min;
    else payload.salary_min = parseInt(payload.salary_min);
    
    if (!payload.salary_max) delete payload.salary_max;
    else payload.salary_max = parseInt(payload.salary_max);

    if (!payload.application_url) delete payload.application_url;

    try {
      await api.createOpportunity(payload);
      onSuccess();
    } catch (e) {
      if (e.response?.status === 422) {
        setError("Validation Error: Please ensure all fields are correct. " + JSON.stringify(e.response.data.detail));
      } else {
        setError(e.response?.data?.detail || 'Failed to create. Is your profile complete and approved by admin?');
      }
    }
  };

  return (
    <div className="card" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'24px', paddingBottom:'20px', borderBottom:'1px solid var(--gray-200)'}}>
        <h3 className="card-title" style={{fontSize:'20px', margin:0}}>Create New Opportunity</h3>
        <button className="btn-sm btn-ghost-sm" onClick={onCancel}><IconX/></button>
      </div>
      
      {error && <div className="alert alert-error"><IconAlertCircle/>{error}</div>}
      
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label-sm">Job/Internship Title</label>
          <input className="plain-input" value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} required placeholder="e.g. Senior Frontend Developer" />
        </div>
        
        <div className="form-row">
          <div className="form-group">
            <label className="form-label-sm">Opportunity Type</label>
            <select className="plain-select" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})}>
              <option value="job">Full-time Job</option>
              <option value="internship">Internship</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label-sm">Field/Category</label>
            <select className="plain-select" value={formData.field} onChange={e => setFormData({...formData, field: e.target.value})}>
              <option value="software">Software Engineering</option>
              <option value="frontend">Frontend Development</option>
              <option value="backend">Backend Development</option>
              <option value="data_science">Data Science</option>
              <option value="design">Design</option>
              <option value="marketing">Marketing</option>
            </select>
          </div>
        </div>

        <div className="form-row" style={{background:'var(--gray-50)', padding:'16px', borderRadius:'12px', border:'1px solid var(--gray-200)', marginBottom:'18px'}}>
          <div className="form-group" style={{margin:0}}>
            <label className="form-label-sm">Minimum Salary</label>
            <input type="number" className="plain-input" value={formData.salary_min} onChange={e => setFormData({...formData, salary_min: e.target.value})} placeholder="e.g. 50000" />
          </div>
          <div className="form-group" style={{margin:0}}>
            <label className="form-label-sm">Maximum Salary</label>
            <input type="number" className="plain-input" value={formData.salary_max} onChange={e => setFormData({...formData, salary_max: e.target.value})} placeholder="e.g. 80000" />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label-sm">Job Description & Requirements</label>
          <textarea className="textarea" style={{minHeight:'200px'}} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} required placeholder="Describe the role, responsibilities, and requirements..." />
        </div>

        <div className="form-group" style={{borderTop:'1px solid var(--gray-200)', paddingTop:'20px'}}>
          <label className="form-label-sm">External Application URL (Optional)</label>
          <input className="plain-input" type="url" placeholder="https://your-company.com/careers/123" value={formData.application_url} onChange={e => setFormData({...formData, application_url: e.target.value})} />
          <p className="field-hint">If provided, applicants will be redirected to this URL instead of applying through UniConnect.</p>
        </div>

        <div style={{ display: 'flex', gap: '12px', marginTop: '32px' }}>
          <button type="submit" className="btn-primary" style={{ flex: 2, padding: '14px', margin:0, fontSize:'16px' }}>Publish Opportunity</button>
          <button type="button" className="btn-ghost" style={{ flex: 1, padding: '14px' }} onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

// ── COMPANY PROFILE VIEW ───────────────────────────────────────
function CompanyProfileView({ onProfileSaved }) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({});

  useEffect(() => { loadProfile(); }, []);

  const loadProfile = async () => {
    try {
      const res = await api.getCompanyProfile();
      setProfile(res.data);
      setFormData({
        company_name: res.data.company_name || '',
        field_of_work: res.data.field_of_work || '',
        location: res.data.location || '',
        contact_email: res.data.contact_email || '',
        contact_phone: res.data.contact_phone || '',
        description: res.data.description || '',
        bio: res.data.bio || ''
      });
    } catch (e) {
      if (e.response?.status === 404) setEditing(true);
    } finally { setLoading(false); }
  };

  const handleSave = async () => {
    if (!formData.company_name?.trim() || !formData.contact_email?.trim()) {
      alert("Company Name and Contact Email are mandatory fields.");
      return;
    }
    try {
      if (profile) {
        await api.patchCompanyProfile(formData);
        setEditing(false); loadProfile();
      } else {
        await api.createCompanyProfile(formData);
        await loadProfile();
        onProfileSaved?.();
      }
    } catch (e) { alert("Error saving profile"); }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png'].includes(file.type)) {
      alert("Only JPEG and PNG images are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("Company logo must be smaller than 5 MB.");
      return;
    }
    try {
      setLoading(true);
      await api.uploadCompanyPicture(file);
      await loadProfile();
    } catch (err) { alert("Failed to upload photo"); setLoading(false); }
  };

  if (loading) return <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>;

  if (editing) {
    return (
      <div className="card">
        <h3 className="card-title" style={{fontSize:'22px', marginBottom:'24px'}}>{profile ? 'Edit Profile' : 'Create Profile'}</h3>
        <div className="form-group">
          <label className="form-label-sm">Company Name</label>
          <input className="plain-input" value={formData.company_name} onChange={e => setFormData({...formData, company_name: e.target.value})} required />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label-sm">Field of Work / Industry</label>
            <input className="plain-input" value={formData.field_of_work} onChange={e => setFormData({...formData, field_of_work: e.target.value})} />
          </div>
          <div className="form-group">
            <label className="form-label-sm">Location / Headquarters</label>
            <input className="plain-input" value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label-sm">Contact Email</label>
            <input type="email" className="plain-input" value={formData.contact_email} onChange={e => setFormData({...formData, contact_email: e.target.value})} required />
          </div>
          <div className="form-group">
            <label className="form-label-sm">Contact Phone</label>
            <input className="plain-input" value={formData.contact_phone} onChange={e => setFormData({...formData, contact_phone: e.target.value})} />
          </div>
        </div>
        <div className="form-group">
          <label className="form-label-sm">Tagline / Short Bio</label>
          <input className="plain-input" value={formData.bio} onChange={e => setFormData({...formData, bio: e.target.value})} placeholder="e.g. Innovating the future of technology." />
        </div>
        <div className="form-group">
          <label className="form-label-sm">About Us</label>
          <textarea className="textarea" style={{minHeight:'120px'}} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
        </div>
        <div style={{ display: 'flex', gap: '12px', marginTop: '32px' }}>
          <button className="btn-primary" style={{ width: 'auto', margin:0, padding: '12px 32px' }} onClick={handleSave}>Save Profile</button>
          {profile && <button className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button>}
        </div>
      </div>
    );
  }

  return (
    <div>
      {!profile.is_approved && (
        <div className="approval-banner">
          <IconAlertCircle size={18} />
          Your account is currently pending admin approval. You cannot publish opportunities until approved.
        </div>
      )}
      
      <div className="card" style={{position:'relative', overflow:'hidden', padding:0}}>
        <div style={{height:'120px', background:'linear-gradient(135deg, var(--gray-800), var(--gray-900))'}}></div>
        <div style={{padding:'0 32px 32px', position:'relative'}}>
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-end', marginTop:'-40px', marginBottom:'24px'}}>
            <div style={{ position:'relative', width:'100px', height:'100px', flexShrink:0 }}>
              <div className="profile-avatar" style={{ width:'100%', height:'100%', border:'4px solid white', boxShadow:'var(--shadow-sm)', background:'white', fontSize:'32px', fontWeight:'800' }}>
                {profile.profile_picture ? <img src={profile.profile_picture} alt="Logo" style={{objectFit:'contain', padding:'4px', width:'100%', height:'100%', borderRadius:'50%'}} /> : (profile.company_name?.charAt(0) || 'C').toUpperCase()}
              </div>
              <label title="Upload company logo" style={{ position:'absolute', bottom:'2px', right:'2px', width:'28px', height:'28px', borderRadius:'50%', background:'var(--blue-600)', border:'2px solid white', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', boxShadow:'0 1px 4px rgba(0,0,0,0.25)' }}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                <input type="file" accept="image/png, image/jpeg" style={{display:'none'}} onChange={handlePhotoUpload} />
              </label>
            </div>
            <button className="btn-primary" style={{width:'auto', margin:0, padding:'8px 24px', fontSize:'14px'}} onClick={() => setEditing(true)}>Edit Profile</button>
          </div>
          
          <div>
            <h2 style={{ fontSize: '28px', fontWeight:'800', color:'var(--gray-900)' }}>{profile.company_name}</h2>
            <p style={{ fontSize: '16px', color: 'var(--gray-500)', fontWeight:'500', marginTop:'4px' }}>{profile.bio !== 'No bio' ? profile.bio : (profile.field_of_work || 'Company')}</p>
          </div>
        </div>
      </div>

      <div style={{display:'grid', gridTemplateColumns:'2fr 1fr', gap:'20px'}}>
        <div className="card">
          <h3 className="card-title" style={{marginBottom:'16px'}}>About Us</h3>
          <p style={{fontSize: '15px', lineHeight: '1.7', color:'var(--gray-800)', whiteSpace:'pre-wrap'}}>{profile.description !== 'No description' ? profile.description : 'No description provided.'}</p>
        </div>

        <div className="card">
          <h3 className="card-title" style={{marginBottom:'16px'}}>Company Details</h3>
          <div style={{display:'flex', flexDirection:'column', gap:'16px'}}>
            <div>
              <div style={{fontSize:'11px', fontWeight:'700', color:'var(--gray-400)', textTransform:'uppercase'}}>Industry</div>
              <div style={{fontSize:'14px', fontWeight:'600', marginTop:'2px'}}>{profile.field_of_work || 'N/A'}</div>
            </div>
            <div>
              <div style={{fontSize:'11px', fontWeight:'700', color:'var(--gray-400)', textTransform:'uppercase'}}>Location</div>
              <div style={{fontSize:'14px', fontWeight:'600', marginTop:'2px'}}>{profile.location || 'N/A'}</div>
            </div>
            <div>
              <div style={{fontSize:'11px', fontWeight:'700', color:'var(--gray-400)', textTransform:'uppercase'}}>Contact Email</div>
              <div style={{fontSize:'14px', fontWeight:'600', marginTop:'2px', color:'var(--blue-600)'}}>{profile.contact_email || 'N/A'}</div>
            </div>
            <div>
              <div style={{fontSize:'11px', fontWeight:'700', color:'var(--gray-400)', textTransform:'uppercase'}}>Contact Phone</div>
              <div style={{fontSize:'14px', fontWeight:'600', marginTop:'2px'}}>{profile.contact_phone || 'N/A'}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── COMPANY SEARCH VIEW ────────────────────────────────────────
function CompanySearchView() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const LIMIT = 10;

  const runSearch = async (q, p) => {
    if (!q) return;
    setLoading(true);
    try {
      const res = await api.searchStudents(q, p, LIMIT);
      setResults(res.data);
      setHasMore(res.data.length === LIMIT);
    } catch(e) {
      if(e.response?.status === 404) setResults([]);
    } finally { setLoading(false); }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    setPage(1);
    runSearch(query, 1);
  };

  const goToPage = (p) => {
    setPage(p);
    runSearch(query, p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div>
      <div className="search-hero">
        <h3>Talent Search</h3>
        <p style={{fontSize:'14px', color:'var(--gray-500)', marginBottom:'16px'}}>Find the perfect students for your open roles.</p>
        <form className="search-row" onSubmit={handleSearch}>
          <input className="plain-input" placeholder="Search students by name..." value={query} onChange={e => setQuery(e.target.value)} required />
          <button type="submit" className="btn-primary" style={{margin:0, width:'auto', padding:'0 32px'}}>Search Candidates</button>
        </form>
      </div>

      {loading ? (
        <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
      ) : results.length > 0 ? (
        <div>
          <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(300px, 1fr))', gap:'16px'}}>
            {results.map(r => (
              <div key={r.id} className="card" style={{padding:'20px', display:'flex', alignItems:'center', gap:'16px', marginBottom:0}}>
                <div className="applicant-avatar" style={{width:'56px', height:'56px', fontSize:'20px'}}>
                  {r.full_name.charAt(0).toUpperCase()}
                </div>
                <div style={{flex:1, minWidth:0}}>
                  <h4 style={{fontSize:'16px', fontWeight:'700', color:'var(--gray-900)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{r.full_name}</h4>
                  <p style={{fontSize:'13px', color:'var(--gray-500)', marginTop:'2px'}}>{r.field_of_study || 'Student'}</p>
                  {r.cv ? (
                    <a href={r.cv.file_path} target="_blank" rel="noreferrer" className="btn-sm btn-ghost-sm" style={{textDecoration:'none', marginTop:'8px', display:'inline-flex', padding:'4px 10px', fontSize:'12px'}}>View Resume</a>
                  ) : (
                    <div style={{fontSize:'12px', color:'var(--gray-400)', marginTop:'8px'}}>No Resume</div>
                  )}
                </div>
              </div>
            ))}
          </div>
          {(page > 1 || hasMore) && (
            <div style={{display:'flex', justifyContent:'center', alignItems:'center', gap:'8px', paddingTop:'20px'}}>
              <button onClick={() => goToPage(page - 1)} disabled={page === 1} className="btn-ghost" style={{padding:'8px 16px', margin:0, fontSize:'13px', opacity: page === 1 ? 0.4 : 1}}>← Prev</button>
              <span style={{fontSize:'14px', fontWeight:'600', color:'var(--gray-600)', padding:'0 12px'}}>Page {page}</span>
              <button onClick={() => goToPage(page + 1)} disabled={!hasMore} className="btn-ghost" style={{padding:'8px 16px', margin:0, fontSize:'13px', opacity: !hasMore ? 0.4 : 1}}>Next →</button>
            </div>
          )}
        </div>
      ) : query && !loading ? (
        <div className="empty-state card">
          <IconUser />
          <h3>No students found</h3>
          <p>Try a different search term.</p>
        </div>
      ) : null}
    </div>
  );
}
