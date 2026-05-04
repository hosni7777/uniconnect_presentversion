import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { IconHome, IconUser, IconBriefcase, IconSearch, IconFileText, IconCheck, IconX, IconAlertCircle, IconFilter } from '../components/Icons';
import * as api from '../api/studentApi';
import companyLogo from '../assets/logo.jpg';
import LearningHubView from '../components/LearningHubView';
import { IconBook } from '../components/Icons';

export default function StudentDashboard() {
  const [activeTab, setActiveTab] = useState('feed');

  const navItems = [
    { id: 'feed', label: 'Opportunities Feed', icon: IconHome },
    { id: 'applications', label: 'My Applications', icon: IconFileText },
    { id: 'learning', label: 'Learning Hub', icon: IconBook },
    { id: 'profile', label: 'My Profile', icon: IconUser },
    { id: 'search', label: 'Search Platform', icon: IconSearch }
  ];

  return (
    <DashboardLayout navItems={navItems} activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'feed' && <FeedView />}
      {activeTab === 'applications' && <ApplicationsView />}
      {activeTab === 'learning' && <LearningHubView />}
      {activeTab === 'profile' && <ProfileView />}
      {activeTab === 'search' && <SearchView />}
    </DashboardLayout>
  );
}

// ── FEED VIEW ──────────────────────────────────────────────────
function FeedView() {
  const [opps, setOpps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterForm, setFilterForm] = useState({ keyword: '', company_name: '', type: '', field: '', min_salary: '', max_salary: '' });
  const [appliedFilters, setAppliedFilters] = useState({ keyword: '', company_name: '', type: '', field: '', min_salary: '', max_salary: '' });
  const [showFilters, setShowFilters] = useState(false);
  const [viewingOpp, setViewingOpp] = useState(null); // opportunity details modal
  const [applyingTo, setApplyingTo] = useState(null); // application form modal
  const [coverLetter, setCoverLetter] = useState('');
  const [message, setMessage] = useState('');
  const [stats, setStats] = useState({ total: 0, jobs: 0, internships: 0, newThisWeek: 0 });

  useEffect(() => { loadFeed(); }, []);

  const loadFeed = async (params = appliedFilters) => {
    setLoading(true);
    const activeFilters = Object.fromEntries(Object.entries(params).filter(([_, v]) => v !== ''));
    try {
      const res = await api.getFeed(activeFilters);
      const data = res.data;
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

      setOpps(data);
      setStats({
        total: data.length,
        jobs: data.filter(o => o.type === 'job').length,
        internships: data.filter(o => o.type === 'internship').length,
        newThisWeek: data.filter(o => new Date(o.created_at) >= oneWeekAgo).length
      });
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleSearch = (e) => {
    if (e) e.preventDefault();
    setAppliedFilters(filterForm);
    setShowFilters(false);
    loadFeed(filterForm);
  };

  const clearFilters = () => {
    const reset = { keyword: '', company_name: '', type: '', field: '', min_salary: '', max_salary: '' };
    setFilterForm(reset);
    setAppliedFilters(reset);
    loadFeed(reset);
  };

  const activeFilterTags = Object.entries(appliedFilters).filter(([k, v]) => v !== '' && k !== 'keyword');

  const handleApply = async () => {
    if (!applyingTo) return;
    
    let newTab = null;
    if (applyingTo.application_url) {
      newTab = window.open('about:blank', '_blank');
    }

    try {
      const res = await api.applyToOpportunity({ opportunity_id: applyingTo.id, cover_letter: coverLetter });
      setMessage({ type: 'success', text: res.data.message || 'Applied successfully!' });
      
      if (newTab && applyingTo.application_url) {
        newTab.location.href = applyingTo.application_url;
      }
      setApplyingTo(null); setCoverLetter('');
    } catch (e) {
      if (newTab) newTab.close();
      
      if (applyingTo.source === 'platform' && applyingTo.application_url) {
        window.open(applyingTo.application_url, '_blank');
        setMessage({ type: 'success', text: 'Redirected to external platform!' });
        setApplyingTo(null); setCoverLetter('');
      } else {
        setMessage({ type: 'error', text: e.response?.data?.detail || 'Failed to apply' });
      }
    }
    setTimeout(() => setMessage(''), 4000);
  };

  const startApplication = (opp) => {
    setViewingOpp(null);
    setApplyingTo(opp);
  };

  return (
    <div>
      <div className="dash-hero">
        <div className="dash-hero-content">
          <h2>Discover Your Next Big Opportunity</h2>
          <p>Browse through hundreds of curated jobs and internships from top companies. Your dream career starts here.</p>
          <div className="dash-hero-stats">
            <div className="dash-hero-stat">
              <div className="num">{stats.total}</div>
              <div className="lbl">Total Openings</div>
            </div>
            <div className="dash-hero-stat">
              <div className="num" style={{ color: 'var(--success)' }}>+{stats.newThisWeek}</div>
              <div className="lbl">New This Week</div>
            </div>
            <div className="dash-hero-stat">
              <div className="num">{stats.jobs}</div>
              <div className="lbl">Full-time Jobs</div>
            </div>
            <div className="dash-hero-stat">
              <div className="num">{stats.internships}</div>
              <div className="lbl">Internships</div>
            </div>
          </div>
        </div>
      </div>

      {message && (
        <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {message.type === 'error' ? <IconAlertCircle /> : <IconCheck />} {message.text}
        </div>
      )}

      <div className="card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', marginTop: '24px' }}>
        {/* Connected Filter Top Bar */}
        <div style={{ background: 'white', padding: '24px 32px', borderBottom: '1px solid var(--gray-200)' }}>
          <form onSubmit={handleSearch} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', gap: '12px' }}>
              <div style={{ flex: 1, position: 'relative' }}>
                <IconSearch size={20} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                <input 
                  className="plain-input" 
                  style={{ paddingLeft: '48px', width: '100%' }} 
                  placeholder="Search job title, keywords..." 
                  value={filterForm.keyword} 
                  onChange={e => setFilterForm({...filterForm, keyword: e.target.value})} 
                />
              </div>
              <button type="button" className={`btn-ghost ${showFilters ? 'active-filter' : ''}`} style={{ width: 'auto', background: showFilters ? 'var(--blue-50)' : 'transparent', color: showFilters ? 'var(--blue-600)' : 'var(--gray-700)' }} onClick={() => setShowFilters(!showFilters)}>
                <IconFilter size={18} /> Advanced Filters
              </button>
              <button type="submit" className="btn-primary" style={{ width: 'auto', padding: '0 32px', margin: 0 }}>Search</button>
            </div>

            {/* Active filter badges */}
            {activeFilterTags.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', marginTop: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--gray-500)', textTransform: 'uppercase', marginRight: '8px' }}>Active:</span>
                {activeFilterTags.map(([key, val]) => (
                  <span key={key} style={{ background: 'var(--blue-50)', color: 'var(--blue-700)', padding: '4px 12px', borderRadius: '100px', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {key.replace('_', ' ')}: {val}
                    <button type="button" onClick={() => {
                       const newForm = { ...filterForm, [key]: '' };
                       setFilterForm(newForm);
                       setAppliedFilters(newForm);
                       loadFeed(newForm);
                    }} style={{ background: 'none', border: 'none', color: 'var(--blue-600)', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}>
                      <IconX size={14} />
                    </button>
                  </span>
                ))}
                <button type="button" onClick={clearFilters} style={{ background: 'none', border: 'none', color: 'var(--gray-500)', fontSize: '13px', cursor: 'pointer', fontWeight: '500', marginLeft: '8px' }}>Clear All</button>
              </div>
            )}

            {/* Advanced Filters Panel */}
            {showFilters && (
              <div style={{ background: 'var(--gray-50)', padding: '20px', borderRadius: '12px', border: '1px solid var(--gray-200)', marginTop: '8px', animation: 'slideDown 0.2s ease-out' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label-sm">Company</label>
                    <input className="plain-input" placeholder="Company Name" value={filterForm.company_name} onChange={e => setFilterForm({...filterForm, company_name: e.target.value})} />
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label-sm">Field</label>
                    <select className="plain-select" value={filterForm.field} onChange={e => setFilterForm({...filterForm, field: e.target.value})}>
                      <option value="">All Fields</option>
                      <option value="software">Software</option>
                      <option value="data_science">Data Science</option>
                      <option value="design">Design</option>
                      <option value="marketing">Marketing</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label-sm">Type</label>
                    <select className="plain-select" value={filterForm.type} onChange={e => setFilterForm({...filterForm, type: e.target.value})}>
                      <option value="">All Types</option>
                      <option value="job">Job</option>
                      <option value="internship">Internship</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label-sm">Minimum Salary</label>
                    <div style={{ display: 'flex', alignItems: 'center', background: 'white', border: '1px solid var(--gray-200)', borderRadius: 'var(--radius)', padding: '0 12px' }}>
                      <span style={{ color: 'var(--gray-500)' }}>$</span>
                      <input type="number" style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', padding: '10px 8px', fontSize: '14px' }} placeholder="e.g. 50000" value={filterForm.min_salary} onChange={e => setFilterForm({...filterForm, min_salary: e.target.value})} />
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '20px', gap: '12px' }}>
                  <button type="button" className="btn-ghost" onClick={clearFilters}>Reset</button>
                  <button type="submit" className="btn-primary" style={{ width: 'auto' }}>Apply Advanced Filters</button>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Connected Feed Area */}
        <div style={{ background: 'rgba(248, 250, 252, 0.4)', padding: '32px', flex: 1, minHeight: '400px' }}>
          {loading ? (
            <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
          ) : opps.length === 0 ? (
            <div className="empty-state" style={{ background: 'white', borderRadius: '16px', border: '1px dashed var(--gray-300)' }}>
              <IconBriefcase />
              <h3>No opportunities found</h3>
              <p>Try adjusting your filters or search terms.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {opps.map(opp => (
                <div key={opp.id + opp.source} className="feed-card" style={{ display: 'flex', alignItems: 'center', padding: '16px 24px', gap: '20px' }} onClick={() => setViewingOpp(opp)}>
                  <div className="feed-card-logo" style={{ width: '56px', height: '56px' }}>{(opp.company_name || 'C').charAt(0).toUpperCase()}</div>
                  <div className="feed-card-body" style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '4px' }}>
                      <h4 style={{ fontSize: '16px', fontWeight: '700', color: 'var(--gray-900)', margin: 0 }}>{opp.title}</h4>
                      {opp.min_salary > 0 && <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--success)' }}>${opp.min_salary.toLocaleString()} / mo</span>}
                    </div>
                    <div style={{ fontSize: '14px', color: 'var(--gray-500)', fontWeight: '500', marginBottom: '8px' }}>{opp.company_name}</div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <span className={`badge ${opp.type === 'job' ? 'badge-blue' : 'badge-purple'}`}>{opp.type}</span>
                      <span className="badge badge-gray">{opp.field}</span>
                      {opp.source === 'platform' && <span className="badge badge-yellow">Platform</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="btn-ghost" style={{ padding: '8px 16px', margin: 0, fontSize: '13px' }} onClick={(e) => { e.stopPropagation(); setViewingOpp(opp); }}>Details</button>
                      <button className="btn-primary" style={{ padding: '8px 16px', margin: 0, fontSize: '13px', width: 'auto' }} onClick={(e) => { e.stopPropagation(); startApplication(opp); }}>Apply</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {viewingOpp && (
        <div className="modal-overlay" onClick={() => setViewingOpp(null)}>
          <div className="modal" style={{maxWidth: '700px'}} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{display:'flex', alignItems:'center', gap:'16px'}}>
                <div className="feed-card-logo" style={{width:'64px', height:'64px', fontSize:'24px'}}>{(viewingOpp.company_name || 'C').charAt(0).toUpperCase()}</div>
                <div>
                  <h3 className="modal-title" style={{marginBottom:'4px'}}>{viewingOpp.title}</h3>
                  <div style={{fontSize:'16px', color:'var(--blue-600)', fontWeight:'600'}}>{viewingOpp.company_name}</div>
                </div>
              </div>
              <button className="modal-close" onClick={() => setViewingOpp(null)}><IconX /></button>
            </div>
            
            <div style={{display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom:'24px'}}>
              <span className={`badge ${viewingOpp.type === 'job' ? 'badge-blue' : 'badge-purple'}`}>{viewingOpp.type}</span>
              <span className="badge badge-gray">{viewingOpp.field}</span>
              <span className="badge badge-gray">{viewingOpp.salary_min ? `$${viewingOpp.salary_min}-$${viewingOpp.salary_max}` : 'Unpaid'}</span>
              {viewingOpp.source === 'platform' && <span className="badge badge-yellow">Scraped from Platform</span>}
            </div>
            
            <div style={{background: 'var(--gray-50)', padding: '24px', borderRadius: '12px', border: '1px solid var(--gray-200)', marginBottom: '24px'}}>
              <h4 style={{fontSize: '15px', marginBottom: '12px', fontWeight:'700'}}>About the Opportunity</h4>
              <p style={{fontSize: '14.5px', lineHeight: '1.7', whiteSpace: 'pre-wrap', color: 'var(--gray-800)'}}>{viewingOpp.description}</p>
            </div>

            <div style={{display: 'flex', justifyContent: 'flex-end', gap: '12px'}}>
              <button className="btn-ghost" onClick={() => setViewingOpp(null)}>Close</button>
              <button className="btn-primary" style={{width:'auto', margin:0, padding:'10px 32px'}} onClick={() => startApplication(viewingOpp)}>Apply Now</button>
            </div>
          </div>
        </div>
      )}

      {applyingTo && (
        <div className="modal-overlay" onClick={() => setApplyingTo(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Apply to {applyingTo.company_name}</h3>
              <button className="modal-close" onClick={() => setApplyingTo(null)}><IconX /></button>
            </div>
            
            <div className="apply-steps">
              <div className="apply-step done">1. Review Profile</div>
              <div className="apply-step active">2. Application Details</div>
            </div>

            <div style={{background:'var(--blue-50)', border:'1px solid var(--blue-100)', padding:'16px', borderRadius:'12px', marginBottom:'24px'}}>
              <h4 style={{fontSize:'14px', color:'var(--blue-800)', marginBottom:'4px'}}>Applying for:</h4>
              <p style={{fontSize:'16px', fontWeight:'700', color:'var(--blue-900)'}}>{applyingTo.title}</p>
            </div>

            {applyingTo.application_url ? (
              <div style={{textAlign:'center', padding:'20px 0'}}>
                <IconAlertCircle size={48} style={{color:'var(--blue-400)', margin:'0 auto 16px', display:'block'}} />
                <h4 style={{fontSize:'18px', marginBottom:'8px'}}>External Application</h4>
                <p style={{color:'var(--gray-600)', marginBottom:'24px'}}>This opportunity requires applying directly on the company's website. We will redirect you there.</p>
              </div>
            ) : (
              <div className="form-group">
                <label className="form-label-sm">Cover Letter (Optional but recommended)</label>
                <textarea className="textarea" style={{minHeight:'150px'}} value={coverLetter} onChange={e => setCoverLetter(e.target.value)} placeholder="Introduce yourself and explain why you're a great fit for this role..." />
              </div>
            )}
            
            <div style={{display:'flex', gap:'12px'}}>
              <button className="btn-ghost" style={{flex:1}} onClick={() => setApplyingTo(null)}>Cancel</button>
              <button className="btn-primary" style={{flex:2, margin:0}} onClick={handleApply}>
                {applyingTo.application_url ? 'Continue to Website' : 'Submit Application'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── APPLICATIONS VIEW ──────────────────────────────────────────
function ApplicationsView() {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewingApp, setViewingApp] = useState(null);

  useEffect(() => { loadApps(); }, []);

  const loadApps = async () => {
    try {
      const res = await api.getMyApplications();
      setApps(res.data);
    } catch(e) { console.error(e); }
    finally { setLoading(false); }
  };

  const getStatusDisplay = (status) => {
    if(status === 'accepted') return { color: 'var(--success)', bg: '#d1fae5', text: 'Accepted' };
    if(status === 'rejected') return { color: 'var(--error)', bg: '#fee2e2', text: 'Rejected' };
    return { color: '#f59e0b', bg: '#fef3c7', text: 'Under Review' };
  };

  return (
    <div>
      {loading ? (
        <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
      ) : apps.length === 0 ? (
        <div className="empty-state card">
          <IconFileText />
          <h3>No applications yet</h3>
          <p>Go to the Feed to find and apply to opportunities.</p>
        </div>
      ) : (
        <div className="card" style={{padding:0, overflow:'hidden'}}>
          <table style={{width:'100%', borderCollapse:'collapse'}}>
            <thead>
              <tr style={{background:'var(--gray-50)', borderBottom:'1px solid var(--gray-200)', textAlign:'left'}}>
                <th style={{padding:'16px 24px', fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase'}}>Role</th>
                <th style={{padding:'16px 24px', fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase'}}>Company</th>
                <th style={{padding:'16px 24px', fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase'}}>Date Applied</th>
                <th style={{padding:'16px 24px', fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase'}}>Status</th>
                <th style={{padding:'16px 24px', fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase'}}>Action</th>
              </tr>
            </thead>
            <tbody>
              {apps.map(app => {
                const s = getStatusDisplay(app.status);
                return (
                  <tr key={app.id} style={{borderBottom:'1px solid var(--gray-100)', transition:'background .15s'}} onMouseOver={e => e.currentTarget.style.background='var(--gray-50)'} onMouseOut={e => e.currentTarget.style.background='transparent'}>
                    <td style={{padding:'16px 24px', fontWeight:'600', color:'var(--gray-900)'}}>{app.opportunity ? app.opportunity.title : `Opp #${app.opportunity_id}`}</td>
                    <td style={{padding:'16px 24px', color:'var(--gray-600)'}}>{app.opportunity ? app.opportunity.company.company_name : 'Unknown'}</td>
                    <td style={{padding:'16px 24px', color:'var(--gray-500)', fontSize:'14px'}}>{new Date(app.applied_at).toLocaleDateString()}</td>
                    <td style={{padding:'16px 24px'}}>
                      <span style={{display:'inline-flex', alignItems:'center', gap:'6px', background:s.bg, color:s.color, padding:'4px 10px', borderRadius:'100px', fontSize:'12px', fontWeight:'700'}}>
                        <div className={`status-dot ${app.status}`} style={{marginTop:0, width:'8px', height:'8px'}}></div>
                        {s.text}
                      </span>
                    </td>
                    <td style={{padding:'16px 24px'}}>
                      <button className="btn-sm btn-ghost-sm" onClick={() => setViewingApp(app)}>View Details</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {viewingApp && viewingApp.opportunity && (
        <div className="modal-overlay" onClick={() => setViewingApp(null)}>
          <div className="modal" style={{maxWidth: '600px'}} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{borderBottom:'1px solid var(--gray-200)', paddingBottom:'20px', marginBottom:'20px'}}>
              <div>
                <h3 className="modal-title" style={{fontSize:'22px', marginBottom:'4px'}}>{viewingApp.opportunity.title}</h3>
                <p style={{fontSize:'16px', color:'var(--blue-600)', fontWeight:'600'}}>{viewingApp.opportunity.company.company_name}</p>
              </div>
              <button className="modal-close" onClick={() => setViewingApp(null)}><IconX /></button>
            </div>
            
            <div style={{display:'flex', gap:'24px', marginBottom:'24px'}}>
              <div style={{flex:1}}>
                <div style={{fontSize:'12px', color:'var(--gray-500)', fontWeight:'700', textTransform:'uppercase', marginBottom:'4px'}}>Applied On</div>
                <div style={{fontWeight:'600'}}>{new Date(viewingApp.applied_at).toLocaleDateString()}</div>
              </div>
              <div style={{flex:1}}>
                <div style={{fontSize:'12px', color:'var(--gray-500)', fontWeight:'700', textTransform:'uppercase', marginBottom:'4px'}}>Current Status</div>
                <div style={{fontWeight:'600', color: getStatusDisplay(viewingApp.status).color}}>{getStatusDisplay(viewingApp.status).text}</div>
              </div>
            </div>

            {viewingApp.cover_letter && (
              <div style={{marginBottom:'24px'}}>
                <div style={{fontSize:'13px', color:'var(--gray-600)', fontWeight:'700', textTransform:'uppercase', marginBottom:'8px'}}>Your Cover Letter</div>
                <div className="cover-box">{viewingApp.cover_letter}</div>
              </div>
            )}

            <div>
              <div style={{fontSize:'13px', color:'var(--gray-600)', fontWeight:'700', textTransform:'uppercase', marginBottom:'8px'}}>Opportunity Details</div>
              <div style={{background:'var(--gray-50)', padding:'16px', borderRadius:'12px', border:'1px solid var(--gray-200)'}}>
                <p style={{fontSize:'14px', lineHeight:'1.6', whiteSpace:'pre-wrap', color:'var(--gray-800)'}}>{viewingApp.opportunity.description}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── PROFILE VIEW ───────────────────────────────────────────────
function ProfileView() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({});
  const [newSkill, setNewSkill] = useState('');
  const [isAddingSkill, setIsAddingSkill] = useState(false);

  useEffect(() => { loadProfile(); }, []);

  const loadProfile = async () => {
    try {
      const res = await api.getStudentProfile();
      setProfile(res.data);
      setFormData({
        full_name: res.data.full_name || '',
        field_of_study: res.data.field_of_study || '',
        graduation_year: res.data.graduation_year || '',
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
    if (!formData.full_name?.trim() || !formData.contact_email?.trim()) {
      alert("Full Name and Contact Email are mandatory fields.");
      return;
    }
    const payload = { ...formData, graduation_year: formData.graduation_year ? parseInt(formData.graduation_year) : null };
    try {
      if (profile) {
        await api.patchStudentProfile(payload);
        setEditing(false); loadProfile();
      } else {
        await api.createStudentProfile(payload);
        window.location.reload(); // Reload to unlock dashboard!
      }
    } catch (e) { alert("Error saving profile"); }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      setLoading(true);
      await api.uploadStudentPicture(file);
      await loadProfile();
    } catch (err) { alert("Failed to upload photo"); setLoading(false); }
  };

  const handleCvUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      alert("Only PDF files are allowed for CVs.");
      return;
    }
    try {
      setLoading(true);
      await api.uploadCV(file);
      await loadProfile();
    } catch (err) { 
      alert(err.response?.data?.detail || "Failed to upload CV"); 
      setLoading(false); 
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!newSkill.trim()) {
      setIsAddingSkill(false);
      return;
    }
    try {
      await api.addSkill(newSkill.trim());
      setNewSkill('');
      setIsAddingSkill(false);
      loadProfile();
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to add skill");
    }
  };

  if (loading) return <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>;

  if (editing) {
    return (
      <div className="card">
        <h3 className="card-title" style={{fontSize:'22px', marginBottom:'24px'}}>{profile ? 'Edit Profile' : 'Create Profile'}</h3>
        <div className="form-group">
          <label className="form-label-sm">Full Name</label>
          <input className="plain-input" value={formData.full_name} onChange={e => setFormData({...formData, full_name: e.target.value})} required />
        </div>
        <div className="form-row">
          <div className="form-group">
            <label className="form-label-sm">Field of Study</label>
            <input className="plain-input" value={formData.field_of_study} onChange={e => setFormData({...formData, field_of_study: e.target.value})} />
          </div>
          <div className="form-group">
            <label className="form-label-sm">Graduation Year</label>
            <input type="number" className="plain-input" value={formData.graduation_year} onChange={e => setFormData({...formData, graduation_year: e.target.value})} />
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
          <label className="form-label-sm">Headline / Bio</label>
          <input className="plain-input" value={formData.bio} onChange={e => setFormData({...formData, bio: e.target.value})} placeholder="e.g. Aspiring Software Engineer" />
        </div>
        <div className="form-group">
          <label className="form-label-sm">About Me</label>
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
      <div className="card" style={{position:'relative', overflow:'hidden', padding:0}}>
        <div style={{height:'120px', background:'var(--hero-gradient)'}}></div>
        <div style={{padding:'0 32px 32px', position:'relative'}}>
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'flex-end', marginTop:'-40px', marginBottom:'24px'}}>
            <div className="profile-avatar" style={{ width: '100px', height: '100px', border:'4px solid white', boxShadow:'var(--shadow-sm)', position:'relative', cursor:'pointer', fontSize:'32px', fontWeight:'800' }}>
              {profile.profile_picture ? <img src={profile.profile_picture} alt="Avatar" /> : (profile.full_name?.charAt(0) || 'U').toUpperCase()}
              <label style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.5)', color:'white', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'12px', fontWeight:'700', opacity:0, transition:'opacity .2s', cursor:'pointer' }} onMouseOver={e=>e.currentTarget.style.opacity=1} onMouseOut={e=>e.currentTarget.style.opacity=0}>
                UPLOAD
                <input type="file" accept="image/png, image/jpeg" style={{display:'none'}} onChange={handlePhotoUpload} />
              </label>
            </div>
            <button className="btn-primary" style={{width:'auto', margin:0, padding:'8px 24px', fontSize:'14px'}} onClick={() => setEditing(true)}>Edit Profile</button>
          </div>
          
          <div>
            <h2 style={{ fontSize: '28px', fontWeight:'800', color:'var(--gray-900)' }}>{profile.full_name}</h2>
            <p style={{ fontSize: '16px', color: 'var(--brand-primary)', fontWeight:'600', marginTop:'4px' }}>{profile.bio !== 'No bio' ? profile.bio : (profile.field_of_study || 'Student')}</p>
          </div>
        </div>
      </div>

      <div style={{display:'grid', gridTemplateColumns:'2fr 1fr', gap:'20px'}}>
        <div className="card">
          <h3 className="card-title" style={{marginBottom:'16px'}}>About Me</h3>
          <p style={{fontSize: '15px', lineHeight: '1.7', color:'var(--gray-800)', whiteSpace:'pre-wrap'}}>{profile.description !== 'No description' ? profile.description : 'No description provided.'}</p>
          
          <div className="divider"></div>
          
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px'}}>
            <h3 className="card-title" style={{margin:0}}>Skills</h3>
            {!isAddingSkill && (
              <button className="btn-sm btn-ghost-sm" style={{margin:0}} onClick={() => setIsAddingSkill(true)}>+ Add Skill</button>
            )}
          </div>
          <div className="skills-list" style={{marginBottom:'16px'}}>
            {profile.skills?.length ? profile.skills.map(s => <div key={s.id} className="skill-chip">{s.name}</div>) : <p style={{fontSize:'14px', color:'var(--gray-500)'}}>No skills listed.</p>}
          </div>
          {isAddingSkill && (
            <form onSubmit={handleAddSkill} style={{display:'flex', gap:'8px', animation:'slideIn 0.2s ease'}}>
              <input 
                className="plain-input" 
                placeholder="Type skill and press Enter..." 
                value={newSkill} 
                onChange={e => setNewSkill(e.target.value)} 
                autoFocus
                style={{flex: 1, padding:'8px 12px', fontSize:'14px'}}
              />
              <button type="submit" className="btn-sm btn-primary-sm" style={{margin:0}}>Save</button>
              <button type="button" className="btn-sm btn-ghost-sm" style={{margin:0}} onClick={() => { setIsAddingSkill(false); setNewSkill(''); }}>Cancel</button>
            </form>
          )}
        </div>

        <div className="card">
          <h3 className="card-title" style={{marginBottom:'16px'}}>Details</h3>
          <div style={{display:'flex', flexDirection:'column', gap:'16px'}}>
            <div>
              <div style={{fontSize:'11px', fontWeight:'700', color:'var(--gray-400)', textTransform:'uppercase'}}>Education</div>
              <div style={{fontSize:'14px', fontWeight:'600', marginTop:'2px'}}>{profile.field_of_study || 'N/A'} {profile.graduation_year ? `(Class of ${profile.graduation_year})` : ''}</div>
            </div>
            <div>
              <div style={{fontSize:'11px', fontWeight:'700', color:'var(--gray-400)', textTransform:'uppercase'}}>Email</div>
              <div style={{fontSize:'14px', fontWeight:'600', marginTop:'2px', color:'var(--blue-600)'}}>{profile.contact_email || 'N/A'}</div>
            </div>
            <div>
              <div style={{fontSize:'11px', fontWeight:'700', color:'var(--gray-400)', textTransform:'uppercase'}}>Phone</div>
              <div style={{fontSize:'14px', fontWeight:'600', marginTop:'2px'}}>{profile.contact_phone || 'N/A'}</div>
            </div>
            <div>
              <div style={{fontSize:'11px', fontWeight:'700', color:'var(--gray-400)', textTransform:'uppercase'}}>Resume</div>
              <div style={{marginTop:'4px', display:'flex', gap:'8px', alignItems:'center'}}>
                {profile.cv ? <a href={`http://127.0.0.1:8000/${profile.cv.file_path}`} target="_blank" rel="noreferrer" className="btn-sm btn-ghost-sm" style={{textDecoration:'none'}}><IconFileText size={14}/> View Resume</a> : <span style={{fontSize:'14px', color:'var(--gray-500)'}}>Not uploaded</span>}
                <label className="btn-sm btn-primary-sm" style={{cursor:'pointer', margin:0}}>
                  Upload CV
                  <input type="file" accept="application/pdf" style={{display:'none'}} onChange={handleCvUpload} />
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── SEARCH VIEW ────────────────────────────────────────────────
function SearchView() {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('companies');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [viewingProfile, setViewingProfile] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query) return;
    setLoading(true);
    try {
      const res = type === 'companies' ? await api.searchCompanies(query) : await api.searchStudents(query);
      setResults(res.data);
    } catch(e) {
      if(e.response?.status === 404) setResults([]);
      else console.error(e);
    } finally { setLoading(false); }
  };

  return (
    <div>
      <div className="search-hero">
        <h3>Network Search</h3>
        <form className="search-row" onSubmit={handleSearch}>
          <select className="plain-select" style={{maxWidth:'200px'}} value={type} onChange={e => {setType(e.target.value); setResults([]);}}>
            <option value="companies">Companies</option>
            <option value="students">Students</option>
          </select>
          <input className="plain-input" placeholder="Type a name to search..." value={query} onChange={e => setQuery(e.target.value)} required />
          <button type="submit" className="btn-primary" style={{margin:0, width:'auto', padding:'0 32px'}}>Search</button>
        </form>
      </div>

      {loading ? (
        <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
      ) : results.length > 0 ? (
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(300px, 1fr))', gap:'16px'}}>
          {results.map(r => (
            <div key={r.id} className="card" style={{padding:'20px', display:'flex', alignItems:'center', gap:'16px', marginBottom:0, cursor:'pointer', transition: 'box-shadow 0.2s', ':hover': {boxShadow: 'var(--shadow-md)'}}} onClick={() => setViewingProfile(r)}>
              <div className="applicant-avatar" style={{width:'56px', height:'56px', fontSize:'20px', overflow:'hidden'}}>
                {r.profile_picture ? (
                  <img src={r.profile_picture} alt="Avatar" style={{width:'100%', height:'100%', objectFit:'cover'}} />
                ) : (
                  (r.company_name || r.full_name)?.charAt(0).toUpperCase()
                )}
              </div>
              <div style={{flex:1, minWidth:0}}>
                <h4 style={{fontSize:'16px', fontWeight:'700', color:'var(--gray-900)', whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis'}}>{r.company_name || r.full_name}</h4>
                <p style={{fontSize:'13px', color:'var(--blue-600)', fontWeight:'600', marginTop:'2px'}}>{r.field_of_work || r.field_of_study || 'Student'}</p>
              </div>
            </div>
          ))}
        </div>
      ) : query && !loading ? (
        <div className="empty-state card">
          <IconSearch />
          <h3>No results found</h3>
          <p>Try a different search term.</p>
        </div>
      ) : null}

      {viewingProfile && (
        <div className="modal-overlay" onClick={() => setViewingProfile(null)}>
          <div className="modal" style={{maxWidth: '700px', padding: '32px'}} onClick={e => e.stopPropagation()}>
            <div className="modal-header" style={{borderBottom:'1px solid var(--gray-200)', paddingBottom:'20px', marginBottom:'20px'}}>
              <div style={{display:'flex', alignItems:'center', gap:'20px'}}>
                <div className="profile-avatar" style={{width:'80px', height:'80px', fontSize:'32px', fontWeight:'800', overflow:'hidden', flexShrink: 0}}>
                  {viewingProfile.profile_picture ? (
                    <img src={viewingProfile.profile_picture} alt="Avatar" style={{width:'100%', height:'100%', objectFit:'cover'}} />
                  ) : (
                    (viewingProfile.company_name || viewingProfile.full_name)?.charAt(0).toUpperCase()
                  )}
                </div>
                <div>
                  <h3 className="modal-title" style={{fontSize:'24px', marginBottom:'4px'}}>{viewingProfile.company_name || viewingProfile.full_name}</h3>
                  <p style={{fontSize:'16px', color:'var(--blue-600)', fontWeight:'600'}}>{viewingProfile.field_of_work || viewingProfile.field_of_study || 'Student'}</p>
                </div>
              </div>
              <button className="modal-close" onClick={() => setViewingProfile(null)}><IconX /></button>
            </div>

            <div style={{display:'grid', gap:'24px'}}>
              {/* About section */}
              <div>
                <h4 style={{fontSize:'16px', fontWeight:'700', marginBottom:'12px', color:'var(--gray-900)'}}>About</h4>
                <div style={{background:'var(--gray-50)', padding:'20px', borderRadius:'12px', border:'1px solid var(--gray-200)'}}>
                  <p style={{fontSize:'15px', lineHeight:'1.7', color:'var(--gray-800)', whiteSpace:'pre-wrap'}}>
                    {viewingProfile.description && viewingProfile.description !== 'No description' 
                      ? viewingProfile.description 
                      : 'No description provided.'}
                  </p>
                </div>
              </div>

              {/* Details section depending on type */}
              <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'20px'}}>
                {type === 'students' && (
                  <>
                    <div>
                      <div style={{fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase', marginBottom:'4px'}}>Graduation Year</div>
                      <div style={{fontSize:'15px', fontWeight:'600'}}>{viewingProfile.graduation_year || 'N/A'}</div>
                    </div>
                    <div>
                      <div style={{fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase', marginBottom:'4px'}}>Skills</div>
                      <div style={{display:'flex', flexWrap:'wrap', gap:'6px', marginTop:'4px'}}>
                        {viewingProfile.skills?.length > 0 
                          ? viewingProfile.skills.map(s => <span key={s.id} className="badge badge-blue">{s.name}</span>)
                          : <span style={{fontSize:'14px', color:'var(--gray-500)'}}>No skills listed</span>}
                      </div>
                    </div>
                    {viewingProfile.cv && (
                      <div style={{gridColumn: '1 / -1'}}>
                        <div style={{fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase', marginBottom:'4px'}}>Resume</div>
                        <a href={`http://127.0.0.1:8000/${viewingProfile.cv.file_path}`} target="_blank" rel="noreferrer" className="btn-sm btn-ghost-sm" style={{textDecoration:'none', display:'inline-flex', alignItems:'center', gap:'8px', marginTop:'4px', width:'auto'}}>
                          <IconFileText size={16}/> View Resume
                        </a>
                      </div>
                    )}
                  </>
                )}

                {type === 'companies' && (
                  <>
                    <div>
                      <div style={{fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase', marginBottom:'4px'}}>Location</div>
                      <div style={{fontSize:'15px', fontWeight:'600'}}>{viewingProfile.location || 'N/A'}</div>
                    </div>
                  </>
                )}

                {/* Contact Info */}
                <div>
                  <div style={{fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase', marginBottom:'4px'}}>Contact Email</div>
                  <div style={{fontSize:'15px', fontWeight:'600'}}>{viewingProfile.contact_email || 'N/A'}</div>
                </div>
                <div>
                  <div style={{fontSize:'12px', fontWeight:'700', color:'var(--gray-500)', textTransform:'uppercase', marginBottom:'4px'}}>Contact Phone</div>
                  <div style={{fontSize:'15px', fontWeight:'600'}}>{viewingProfile.contact_phone || 'N/A'}</div>
                </div>
              </div>
            </div>
            
            <div style={{display:'flex', justifyContent:'flex-end', marginTop:'32px'}}>
              <button className="btn-primary" style={{width:'auto', margin:0, padding:'10px 32px'}} onClick={() => setViewingProfile(null)}>Close Profile</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
