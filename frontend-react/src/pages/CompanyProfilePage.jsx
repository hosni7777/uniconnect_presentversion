import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { IconX, IconArrowLeft, IconBriefcase, IconAlertCircle, IconCheck } from '../components/Icons';
import * as api from '../api/companyApi';
import * as studentApi from '../api/studentApi';

export default function CompanyProfilePage() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const [company, setCompany] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewingOpp, setViewingOpp] = useState(null);
  const [applyingTo, setApplyingTo] = useState(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [applyResult, setApplyResult] = useState(null); // { type: 'success'|'already'|'error', text }
  const [applySubmitting, setApplySubmitting] = useState(false);

  useEffect(() => { fetchData(); }, [companyId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [companyRes, oppRes] = await Promise.all([
        api.getCompanyById(companyId),
        api.getCompanyOpportunitiesById(companyId, 1, 50)
      ]);
      setCompany(companyRes.data);
      setOpportunities(oppRes.data);
    } catch (e) {
      console.error(e);
      alert('Failed to load company profile');
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!applyingTo) return;
    setApplySubmitting(true);

    // For external-URL opportunities: open the URL immediately, track in backend silently
    if (applyingTo.application_url) {
      window.open(applyingTo.application_url, '_blank');
      studentApi.applyToOpportunity({ opportunity_id: applyingTo.id, cover_letter: coverLetter }).catch(() => {});
      setApplyResult({ type: 'success', text: 'You have been redirected to the company\'s application page!' });
      setApplySubmitting(false);
      return;
    }

    // Internal application (no external URL)
    try {
      const res = await studentApi.applyToOpportunity({ opportunity_id: applyingTo.id, cover_letter: coverLetter });
      setApplyResult({ type: 'success', text: res.data.message || 'Application submitted successfully!' });
    } catch (e) {
      const detail = e.response?.data?.detail || '';
      const isAlready = e.response?.status === 409 || detail.toLowerCase().includes('already applied');
      if (isAlready) {
        setApplyResult({ type: 'already', text: 'You have already applied to this opportunity.' });
      } else {
        setApplyResult({ type: 'error', text: detail || 'Failed to submit application. Please try again.' });
      }
    } finally {
      setApplySubmitting(false);
    }
  };

  const closeApplyModal = () => {
    setApplyingTo(null);
    setCoverLetter('');
    setApplyResult(null);
  };

  const startApplication = (opp) => {
    setViewingOpp(null);
    setApplyingTo(opp);
    setApplyResult(null);
    setCoverLetter('');
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: '16px', color: '#94a3b8' }}>Loading company profile...</div>
      </div>
    );
  }

  if (!company) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <div style={{ fontSize: '18px', fontWeight: '600', color: '#ef4444', marginBottom: '16px' }}>Company not found</div>
        <button onClick={() => navigate(-1)} style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}>Go Back</button>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', paddingBottom: '40px' }}>
      {/* Header */}
      <div style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: '#fff', padding: '32px', display: 'flex', alignItems: 'center', gap: '24px', position: 'relative' }}>
        <button onClick={() => navigate(-1)} style={{ position: 'absolute', top: '20px', left: '20px', background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff', width: '40px', height: '40px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px' }}>
          <IconArrowLeft size={20} />
        </button>

        <div style={{ width: '100px', height: '100px', background: '#fff', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '48px', fontWeight: '800', color: '#667eea', marginLeft: '24px' }}>
          {(company.company_name || 'C').charAt(0).toUpperCase()}
        </div>

        <div>
          <h1 style={{ fontSize: '36px', fontWeight: '800', margin: 0, marginBottom: '8px' }}>{company.company_name}</h1>
          <p style={{ fontSize: '16px', opacity: 0.9, margin: 0 }}>{company.field_of_work || 'Company'}</p>
          {company.location && <p style={{ fontSize: '14px', opacity: 0.85, margin: '4px 0 0 0' }}>📍 {company.location}</p>}
        </div>
      </div>

      {/* Main Content */}
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '32px 20px' }}>


        {/* Company Info */}
        <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '32px', marginBottom: '32px' }}>
          <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#0f172a', marginBottom: '24px' }}>About the Company</h2>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '24px', marginBottom: '24px' }}>
            <div>
              <div style={{ fontSize: '12px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>Field of Work</div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#1e293b' }}>{company.field_of_work || '—'}</div>
            </div>
            <div>
              <div style={{ fontSize: '12px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>Location</div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#1e293b' }}>{company.location || '—'}</div>
            </div>
            <div>
              <div style={{ fontSize: '12px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>Contact</div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#1e293b' }}>
                <a href={`mailto:${company.contact_email}`} style={{ color: '#2563eb', textDecoration: 'none', fontWeight: '600' }}>
                  {company.contact_email || '—'}
                </a>
              </div>
            </div>
          </div>

          <div style={{ padding: '16px', background: '#f0f9ff', borderLeft: '4px solid #2563eb', borderRadius: '6px' }}>
            <p style={{ fontSize: '14px', color: '#1e293b', margin: 0 }}>
              {company.is_approved ? (
                <span style={{ color: '#16a34a', fontWeight: '600' }}>✓ Verified Company</span>
              ) : (
                <span style={{ color: '#ea580c', fontWeight: '600' }}>⏳ Pending Verification</span>
              )}
            </p>
          </div>
        </div>

        {/* Opportunities */}
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: '700', color: '#0f172a', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <IconBriefcase size={24} />
            Open Opportunities ({opportunities.length})
          </h2>

          {opportunities.length === 0 ? (
            <div style={{ background: '#fff', borderRadius: '12px', border: '1px dashed #e2e8f0', padding: '48px 32px', textAlign: 'center' }}>
              <div style={{ fontSize: '48px', marginBottom: '12px' }}>📭</div>
              <div style={{ fontSize: '16px', fontWeight: '600', color: '#0f172a', marginBottom: '8px' }}>No open opportunities</div>
              <p style={{ fontSize: '14px', color: '#64748b', margin: 0 }}>Check back soon for new job postings from this company.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {opportunities.map(opp => (
                <div key={opp.id} style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'start', transition: 'all 0.2s', cursor: 'pointer' }} onMouseEnter={e => e.currentTarget.style.borderColor = '#2563eb'} onMouseLeave={e => e.currentTarget.style.borderColor = '#e2e8f0'} onClick={() => setViewingOpp(opp)}>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: '0 0 8px 0' }}>{opp.title}</h3>
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: '700', background: opp.type === 'job' ? '#dbeafe' : '#f3e8ff', color: opp.type === 'job' ? '#1e40af' : '#5b21b6', padding: '4px 12px', borderRadius: '6px', textTransform: 'capitalize' }}>
                        {opp.type}
                      </span>
                      {opp.field && <span style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', padding: '4px 12px', background: '#f1f5f9', borderRadius: '6px' }}>{opp.field}</span>}
                    </div>
                    <p style={{ fontSize: '14px', color: '#64748b', margin: 0 }}>
                      {opp.description?.substring(0, 120)}{opp.description?.length > 120 ? '...' : ''}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right', whiteSpace: 'nowrap', marginLeft: '20px' }}>
                    {opp.salary_min > 0 && (
                      <div style={{ fontSize: '16px', fontWeight: '700', color: '#16a34a', marginBottom: '12px' }}>
                        ${opp.salary_min.toLocaleString()} / mo
                      </div>
                    )}
                    <button onClick={(e) => { e.stopPropagation(); setViewingOpp(opp); }} style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}>
                      View Details
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Opportunity Detail Modal */}
      {viewingOpp && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }} onClick={() => setViewingOpp(null)}>
          <div style={{ background: '#fff', borderRadius: '16px', padding: '32px', maxWidth: '700px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
              <div>
                <h2 style={{ fontSize: '22px', fontWeight: '800', color: '#0f172a', margin: '0 0 4px 0' }}>{viewingOpp.title}</h2>
                <p style={{ fontSize: '15px', color: '#2563eb', fontWeight: '600', margin: 0 }}>{company.company_name}</p>
              </div>
              <button onClick={() => setViewingOpp(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}>
                <IconX size={24} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '24px' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', background: viewingOpp.type === 'job' ? '#dbeafe' : '#f3e8ff', color: viewingOpp.type === 'job' ? '#1e40af' : '#5b21b6', padding: '4px 12px', borderRadius: '6px', textTransform: 'capitalize' }}>{viewingOpp.type}</span>
              {viewingOpp.field && <span style={{ fontSize: '12px', fontWeight: '600', color: '#64748b', padding: '4px 12px', background: '#f1f5f9', borderRadius: '6px' }}>{viewingOpp.field}</span>}
              {viewingOpp.salary_min > 0 && <span style={{ fontSize: '12px', fontWeight: '700', color: '#16a34a', padding: '4px 12px', background: '#d1fae5', borderRadius: '6px' }}>${viewingOpp.salary_min.toLocaleString()} – ${viewingOpp.salary_max?.toLocaleString()} / mo</span>}
            </div>

            <div style={{ background: '#f8fafc', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '24px' }}>
              <h4 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '12px', color: '#0f172a' }}>About the Opportunity</h4>
              <p style={{ fontSize: '14.5px', lineHeight: '1.7', whiteSpace: 'pre-wrap', color: '#334155', margin: 0 }}>{viewingOpp.description}</p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <button onClick={() => setViewingOpp(null)} style={{ background: 'transparent', border: '1px solid #e2e8f0', color: '#64748b', padding: '10px 24px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}>Close</button>
              <button onClick={() => startApplication(viewingOpp)} style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '10px 32px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600' }}>Apply Now</button>
            </div>
          </div>
        </div>
      )}

      {/* Apply Modal */}
      {applyingTo && (
        <div className="modal-overlay" onClick={closeApplyModal}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Apply to {company.company_name}</h3>
              <button className="modal-close" onClick={closeApplyModal}><IconX /></button>
            </div>

            {/* ── Result screen ── */}
            {applyResult ? (
              <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                {applyResult.type === 'success' && (
                  <>
                    <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#d1fae5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                      <IconCheck size={32} style={{ color: '#16a34a' }} />
                    </div>
                    <h4 style={{ fontSize: '20px', fontWeight: '700', color: '#15803d', marginBottom: '8px' }}>Application Sent!</h4>
                    <p style={{ color: 'var(--gray-600)', marginBottom: '28px', lineHeight: '1.6' }}>{applyResult.text}</p>
                  </>
                )}
                {applyResult.type === 'already' && (
                  <>
                    <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#fef9c3', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                      <IconAlertCircle size={32} style={{ color: '#ca8a04' }} />
                    </div>
                    <h4 style={{ fontSize: '20px', fontWeight: '700', color: '#92400e', marginBottom: '8px' }}>Already Applied</h4>
                    <p style={{ color: 'var(--gray-600)', marginBottom: '28px', lineHeight: '1.6' }}>{applyResult.text}</p>
                  </>
                )}
                {applyResult.type === 'error' && (
                  <>
                    <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                      <IconAlertCircle size={32} style={{ color: '#dc2626' }} />
                    </div>
                    <h4 style={{ fontSize: '20px', fontWeight: '700', color: '#dc2626', marginBottom: '8px' }}>Something went wrong</h4>
                    <p style={{ color: 'var(--gray-600)', marginBottom: '28px', lineHeight: '1.6' }}>{applyResult.text}</p>
                  </>
                )}
                <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                  {applyResult.type === 'error' && (
                    <button className="btn-ghost" style={{ width: 'auto', padding: '10px 24px' }} onClick={() => setApplyResult(null)}>
                      Try Again
                    </button>
                  )}
                  <button className="btn-primary" style={{ width: 'auto', margin: 0, padding: '10px 32px' }} onClick={closeApplyModal}>
                    Close
                  </button>
                </div>
              </div>
            ) : (
              /* ── Application form ── */
              <>
                <div className="apply-steps">
                  <div className="apply-step done">1. Review Profile</div>
                  <div className="apply-step active">2. Application Details</div>
                </div>

                <div style={{ background: 'var(--blue-50)', border: '1px solid var(--blue-100)', padding: '16px', borderRadius: '12px', marginBottom: '24px' }}>
                  <h4 style={{ fontSize: '14px', color: 'var(--blue-800)', marginBottom: '4px' }}>Applying for:</h4>
                  <p style={{ fontSize: '16px', fontWeight: '700', color: 'var(--blue-900)' }}>{applyingTo.title}</p>
                </div>

                {applyingTo.application_url ? (
                  <div style={{ textAlign: 'center', padding: '20px 0' }}>
                    <IconAlertCircle size={48} style={{ color: 'var(--blue-400)', margin: '0 auto 16px', display: 'block' }} />
                    <h4 style={{ fontSize: '18px', marginBottom: '8px' }}>External Application</h4>
                    <p style={{ color: 'var(--gray-600)', marginBottom: '24px' }}>This opportunity requires applying directly on the company's website. We will redirect you there.</p>
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label-sm">Cover Letter (Optional but recommended)</label>
                    <textarea className="textarea" style={{ minHeight: '150px' }} value={coverLetter} onChange={e => setCoverLetter(e.target.value)} placeholder="Introduce yourself and explain why you're a great fit for this role..." />
                  </div>
                )}

                <div style={{ display: 'flex', gap: '12px' }}>
                  <button className="btn-ghost" style={{ flex: 1 }} onClick={closeApplyModal}>Cancel</button>
                  <button className="btn-primary" style={{ flex: 2, margin: 0 }} onClick={handleApply} disabled={applySubmitting}>
                    {applySubmitting ? 'Submitting…' : applyingTo.application_url ? 'Continue to Website' : 'Submit Application'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
