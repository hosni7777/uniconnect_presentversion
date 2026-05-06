import React, { useState, useEffect, useCallback } from 'react'; // useCallback kept for refreshRoad
import * as api from '../api/studentApi';
import { IconArrowLeft } from './Icons';

const DIFF_COLORS = {
  Beginner:     { bg: '#dcfce3', text: '#16a34a' },
  Intermediate: { bg: '#fef9c3', text: '#ca8a04' },
  Advanced:     { bg: '#fee2e2', text: '#dc2626' },
};

const TYPE_ICON = { Video: '📹', Article: '📄', Course: '🎓', Documentation: '📚' };

export default function LearningHubView() {
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 32px', textAlign: 'center' }}>
      <div style={{ fontSize: '64px', marginBottom: '20px' }}>🚧</div>
      <h2 style={{ fontSize: '26px', fontWeight: 800, color: '#1e40af', marginBottom: '10px' }}>Coming Soon</h2>
      <p style={{ color: '#3b82f6', fontSize: '15px', maxWidth: '380px', lineHeight: 1.7, margin: 0 }}>
        The Learning Hub is being prepared. Check back soon!
      </p>
    </div>
  );

  // eslint-disable-next-line no-unreachable
  const [viewMode, setViewMode]       = useState('home');  // 'home' | 'wizard' | 'confirm' | 'road'
  const [wizardStack, setWizardStack] = useState([]);      // [{node, choices}]
  const [myPaths, setMyPaths]         = useState([]);
  const [loading, setLoading]         = useState(true);

  // Road view state
  const [roadData, setRoadData]           = useState(null);  // { is_enrolled, stations }
  const [enrolledNodeId, setEnrolledNodeId] = useState(null);
  const [activeStation, setActiveStation] = useState(0);

  useEffect(() => { loadHome(); }, []);

  const loadHome = async () => {
    setLoading(true);
    try {
      const [fieldsRes, pathsRes] = await Promise.all([
        api.getLearningFields(),
        api.getMyPaths(),
      ]);
      setWizardStack([{ node: null, choices: fieldsRes.data }]);
      setMyPaths(pathsRes.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  // ── Wizard ────────────────────────────────────────────────────────────────

  const handleChoiceClick = async (node) => {
    if (node.is_leaf) {
      await previewPath(node.id);
      return;
    }
    setLoading(true);
    try {
      const res = await api.getLearningChildren(node.id);
      const { children } = res.data;
      setWizardStack(prev => [...prev, { node, choices: children }]);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const goBackInWizard = () => {
    // wizardStack[0] = root/fields level; [1] = first real choice level
    // Going back from level 1 means going home
    if (wizardStack.length <= 2) {
      setViewMode('home');
    } else {
      setWizardStack(prev => prev.slice(0, -1));
    }
  };

  // ── Road ──────────────────────────────────────────────────────────────────

  const previewPath = async (nodeId) => {
    // Show summary of chosen path before enrollment
    setLoading(true);
    try {
      const res = await api.getFullRoad(nodeId);
      setRoadData(res.data);
      setEnrolledNodeId(nodeId);
      setActiveStation(0);
      setViewMode('confirm');
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const openRoad = async (nodeId) => {
    // Open an already-enrolled path directly in road view
    setLoading(true);
    try {
      const res = await api.getFullRoad(nodeId);
      setRoadData(res.data);
      setEnrolledNodeId(nodeId);
      setActiveStation(0);
      setViewMode('road');
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const enrollAndStart = async () => {
    // Confirm enrollment and open road view
    setLoading(true);
    try {
      await api.enrollInPath(enrolledNodeId);
      setViewMode('road');
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const refreshRoad = useCallback(async () => {
    if (!enrolledNodeId) return;
    try {
      const res = await api.getFullRoad(enrolledNodeId);
      setRoadData(res.data);
    } catch (e) { console.error(e); }
  }, [enrolledNodeId]);

  const toggleStep = async (stepId, isCompleted) => {
    try {
      if (isCompleted) {
        await api.unmarkStepComplete(stepId);
      } else {
        await api.markStepComplete(stepId);
      }
      await refreshRoad();
    } catch (e) { console.error(e); }
  };

  // ── Loading ───────────────────────────────────────────────────────────────

  if (loading && viewMode === 'home') {
    return <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>;
  }

  // ── HOME ──────────────────────────────────────────────────────────────────
  if (viewMode === 'home') {
    const fields = wizardStack[0]?.choices || [];
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--gray-50)' }}>
        <div style={{ padding: '32px 40px 24px', background: 'white', borderBottom: '1px solid var(--gray-200)' }}>
          <h2 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--gray-900)', margin: 0 }}>Learning Hub</h2>
          <p style={{ color: 'var(--gray-500)', marginTop: '6px' }}>
            Choose your path step by step — each choice shapes your personalized road.
          </p>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '40px' }}>
          {/* My active paths */}
          {myPaths.length > 0 && (
            <div style={{ marginBottom: '48px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--gray-700)', marginBottom: '20px' }}>
                Continue Your Journey
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '18px' }}>
                {myPaths.map(path => {
                  const pct  = path.completion.percentage;
                  const crumbs = path.breadcrumb || [];
                  const leaf = crumbs[crumbs.length - 1];
                  return (
                    <div
                      key={path.path_id}
                      onClick={() => openRoad(path.node_id)}
                      style={{ background: 'white', padding: '20px', borderRadius: '14px', border: '1px solid var(--gray-200)', cursor: 'pointer', transition: 'all 0.2s', boxShadow: 'var(--shadow-sm)' }}
                      onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--blue-400)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                      onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--gray-200)'; e.currentTarget.style.transform = 'translateY(0)'; }}
                    >
                      <div style={{ fontSize: '12px', color: 'var(--gray-400)', marginBottom: '5px' }}>
                        {crumbs.slice(0, -1).map(n => n.label).join(' › ')}
                      </div>
                      <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--gray-900)', marginBottom: '14px' }}>
                        {leaf?.label || path.node_label}
                      </div>
                      <div style={{ height: '6px', background: 'var(--gray-100)', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', background: pct === 100 ? '#16a34a' : 'var(--blue-600)', width: `${pct}%`, transition: 'width 0.3s' }} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', fontSize: '12px', fontWeight: 600 }}>
                        <span style={{ color: 'var(--gray-500)' }}>{path.completion.completed}/{path.completion.total} steps</span>
                        <span style={{ color: pct === 100 ? '#16a34a' : 'var(--blue-600)' }}>{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ height: '1px', background: 'var(--gray-200)', margin: '40px 0' }} />
            </div>
          )}

          {/* Fields */}
          <h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--gray-700)', marginBottom: '20px' }}>
            Start a New Journey
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '22px' }}>
            {fields.map(field => (
              <button
                key={field.id}
                onClick={() => {
                  setViewMode('wizard');
                  setWizardStack([{ node: null, choices: fields }]);
                  handleChoiceClick(field);
                }}
                style={{ padding: '32px 24px', background: 'white', border: '2px solid var(--gray-200)', borderRadius: '18px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', transition: 'all 0.2s', boxShadow: 'var(--shadow-sm)' }}
                onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--blue-600)'; e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}
                onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--gray-200)'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
              >
                <div style={{ fontSize: '40px' }}>{field.icon || '📚'}</div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--gray-900)' }}>{field.label}</div>
                  {field.description && (
                    <div style={{ fontSize: '13px', color: 'var(--gray-500)', marginTop: '6px', lineHeight: 1.5 }}>{field.description}</div>
                  )}
                </div>
                {field.difficulty && (
                  <span style={{ fontSize: '11px', padding: '3px 10px', borderRadius: '20px', fontWeight: 700, background: DIFF_COLORS[field.difficulty]?.bg || '#f1f5f9', color: DIFF_COLORS[field.difficulty]?.text || '#64748b' }}>
                    {field.difficulty}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── WIZARD ────────────────────────────────────────────────────────────────
  if (viewMode === 'wizard') {
    const current    = wizardStack[wizardStack.length - 1];
    const breadcrumb = wizardStack.filter(s => s.node).map(s => s.node.label);
    const levelName  = current?.choices?.[0]?.level_name || 'Option';

    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--gray-200)', background: 'white' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button
              onClick={goBackInWizard}
              style={{ background: 'none', border: '1px solid var(--gray-200)', borderRadius: '8px', padding: '8px', cursor: 'pointer', color: 'var(--gray-500)', lineHeight: 1, flexShrink: 0 }}
            >
              <IconArrowLeft />
            </button>
            <div style={{ flex: 1, minWidth: 0 }}>
              {breadcrumb.length > 0 && (
                <div style={{ fontSize: '13px', color: 'var(--gray-400)', marginBottom: '4px' }}>
                  {breadcrumb.join(' › ')}
                </div>
              )}
              <h2 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--gray-900)', margin: 0 }}>
                {breadcrumb.length === 0 ? 'Choose Your Field' : `Choose Your ${levelName}`}
              </h2>
            </div>
            {/* Progress dots */}
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
              {wizardStack.map((_, i) => (
                <div key={i} style={{ height: '8px', borderRadius: '4px', background: i < wizardStack.length - 1 ? 'var(--blue-600)' : 'var(--gray-300)', width: i < wizardStack.length - 1 ? '22px' : '8px', transition: 'all 0.3s' }} />
              ))}
            </div>
          </div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--gray-50)', padding: '40px' }}>
          {loading ? (
            <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
          ) : (
            <div style={{ maxWidth: '900px', margin: '0 auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '20px' }}>
                {current?.choices?.map(node => (
                  <button
                    key={node.id}
                    onClick={() => handleChoiceClick(node)}
                    style={{ padding: '28px 18px', background: 'white', border: '2px solid var(--gray-200)', borderRadius: '16px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', transition: 'all 0.2s', boxShadow: 'var(--shadow-sm)', position: 'relative' }}
                    onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--blue-600)'; e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}
                    onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--gray-200)'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                  >
                    {node.is_leaf && (
                      <span style={{ position: 'absolute', top: '10px', right: '10px', fontSize: '10px', background: '#eff6ff', color: 'var(--blue-600)', padding: '2px 8px', borderRadius: '20px', fontWeight: 700 }}>
                        ENROLL
                      </span>
                    )}
                    <div style={{ fontSize: '34px' }}>{node.icon || '⚙️'}</div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--gray-900)' }}>{node.label}</div>
                      {node.description && (
                        <div style={{ fontSize: '12px', color: 'var(--gray-500)', marginTop: '6px', lineHeight: 1.5 }}>{node.description}</div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
              {(!current?.choices || current.choices.length === 0) && (
                <div style={{ textAlign: 'center', padding: '60px', color: 'var(--gray-400)' }}>
                  No options available at this level yet.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── CONFIRM VIEW ─────────────────────────────────────────────────────────
  if (viewMode === 'confirm' && roadData) {
    const { stations } = roadData;

    if (stations.length === 0) {
      return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 32px', textAlign: 'center' }}>
          <div style={{ fontSize: '64px', marginBottom: '20px' }}>🚧</div>
          <h2 style={{ fontSize: '26px', fontWeight: 800, color: '#1e40af', marginBottom: '10px' }}>Coming Soon</h2>
          <p style={{ color: '#3b82f6', fontSize: '15px', maxWidth: '380px', lineHeight: 1.7, margin: '0 0 32px' }}>
            The admin hasn't built the roadmap for this path yet. Check back soon!
          </p>
          <button
            onClick={() => { setViewMode('home'); setWizardStack([]); loadHome(); }}
            style={{ padding: '12px 28px', borderRadius: '10px', border: '1px solid var(--gray-200)', background: 'white', color: 'var(--gray-600)', cursor: 'pointer', fontWeight: 600, fontSize: '14px', fontFamily: 'inherit' }}
          >
            ← Back to Learning Hub
          </button>
        </div>
      );
    }

    const totalSteps = stations.reduce((s, st) => s + st.completion.total, 0);

    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'white' }}>
        {/* Header */}
        <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--gray-200)', background: 'white' }}>
          <h2 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--gray-900)', margin: 0, marginBottom: '8px' }}>
            Your Learning Path
          </h2>
          <p style={{ color: 'var(--gray-500)', marginTop: '6px', fontSize: '14px' }}>
            Review the full path you've chosen before starting your learning journey
          </p>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '40px' }}>
          <div style={{ maxWidth: '700px', margin: '0 auto' }}>
            {/* Visual road summary */}
            <div style={{ marginBottom: '36px' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '16px' }}>
                Your Road (Stations)
              </div>
              <div style={{ position: 'relative' }}>
                {/* Connecting line */}
                {stations.length > 1 && (
                  <div style={{ position: 'absolute', left: '18px', top: '22px', bottom: '22px', width: '2px', background: 'var(--blue-200)', zIndex: 0 }} />
                )}
                {stations.map((st, idx) => (
                  <div key={st.node.id} style={{ display: 'flex', gap: '12px', marginBottom: '16px', position: 'relative', zIndex: 1 }}>
                    <div style={{
                      width: '40px', height: '40px', borderRadius: '50%', flexShrink: 0,
                      background: 'var(--blue-600)', border: '3px solid var(--blue-600)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: 'white', fontWeight: 800, fontSize: '14px',
                      boxShadow: '0 0 0 4px rgba(37,99,235,0.12)',
                    }}>
                      {idx + 1}
                    </div>
                    <div style={{ flex: 1, padding: '10px 14px', background: 'var(--blue-50)', borderRadius: '10px', border: '1px solid var(--blue-200)', marginTop: '2px' }}>
                      <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--blue-900)' }}>
                        {st.node.label}
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--blue-600)', marginTop: '2px' }}>
                        {st.node.level_name} • {st.completion.total} steps
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Stats */}
            <div style={{ background: 'var(--gray-50)', borderRadius: '14px', border: '1px solid var(--gray-200)', padding: '20px', marginBottom: '28px', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px', textAlign: 'center' }}>
              <div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--blue-600)' }}>{stations.length}</div>
                <div style={{ fontSize: '12px', color: 'var(--gray-500)', marginTop: '4px' }}>Stations</div>
              </div>
              <div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--blue-600)' }}>{totalSteps}</div>
                <div style={{ fontSize: '12px', color: 'var(--gray-500)', marginTop: '4px' }}>Total Steps</div>
              </div>
              <div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--blue-600)' }}>0%</div>
                <div style={{ fontSize: '12px', color: 'var(--gray-500)', marginTop: '4px' }}>Complete</div>
              </div>
            </div>

            {/* Details */}
            <div style={{ marginBottom: '28px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--gray-900)', marginBottom: '12px' }}>
                What You'll Learn
              </h3>
              <div style={{ background: 'white', border: '1px solid var(--gray-200)', borderRadius: '12px', padding: '16px' }}>
                {stations.map((st, idx) => (
                  <div key={st.node.id} style={{ paddingBottom: idx < stations.length - 1 ? '16px' : 0, marginBottom: idx < stations.length - 1 ? '16px' : 0, borderBottom: idx < stations.length - 1 ? '1px solid var(--gray-100)' : 'none' }}>
                    <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--gray-900)', marginBottom: '6px' }}>
                      {st.node.label}
                    </div>
                    {st.node.description && (
                      <div style={{ fontSize: '13px', color: 'var(--gray-500)', lineHeight: 1.6 }}>
                        {st.node.description}
                      </div>
                    )}
                    <div style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '6px' }}>
                      {st.completion.total} steps to complete
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'space-between' }}>
              <button
                onClick={goBackInWizard}
                style={{ padding: '12px 28px', borderRadius: '10px', border: '1px solid var(--gray-200)', background: 'white', color: 'var(--gray-600)', cursor: 'pointer', fontWeight: 600, fontSize: '14px', fontFamily: 'inherit' }}
              >
                ← Back
              </button>
              <button
                onClick={enrollAndStart}
                disabled={loading}
                style={{ padding: '12px 32px', borderRadius: '10px', border: 'none', background: 'var(--blue-600)', color: 'white', cursor: loading ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: '14px', fontFamily: 'inherit', opacity: loading ? 0.7 : 1 }}
              >
                {loading ? 'Starting...' : '🚀 Start Learning'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── ROAD VIEW ─────────────────────────────────────────────────────────────
  if (viewMode === 'road' && roadData) {
    const { stations } = roadData;

    if (stations.length === 0) {
      return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 32px', textAlign: 'center' }}>
          <div style={{ fontSize: '64px', marginBottom: '20px' }}>🚧</div>
          <h2 style={{ fontSize: '26px', fontWeight: 800, color: '#1e40af', marginBottom: '10px' }}>Coming Soon</h2>
          <p style={{ color: '#3b82f6', fontSize: '15px', maxWidth: '380px', lineHeight: 1.7, margin: '0 0 32px' }}>
            The admin hasn't built the roadmap for this path yet. Check back soon!
          </p>
          <button
            onClick={() => { setViewMode('home'); loadHome(); }}
            style={{ padding: '12px 28px', borderRadius: '10px', border: '1px solid var(--gray-200)', background: 'white', color: 'var(--gray-600)', cursor: 'pointer', fontWeight: 600, fontSize: '14px', fontFamily: 'inherit' }}
          >
            ← Back to Learning Hub
          </button>
        </div>
      );
    }

    const station = stations[activeStation];

    const totalSteps     = stations.reduce((s, st) => s + st.completion.total, 0);
    const totalCompleted = stations.reduce((s, st) => s + st.completion.completed, 0);
    const overallPct     = totalSteps > 0 ? Math.round(totalCompleted / totalSteps * 100) : 0;

    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'white' }}>
        {/* Header */}
        <div style={{ padding: '14px 24px', borderBottom: '1px solid var(--gray-200)', display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
          <button
            onClick={() => { setViewMode('home'); loadHome(); }}
            style={{ background: 'none', border: '1px solid var(--gray-200)', borderRadius: '8px', padding: '8px', cursor: 'pointer', color: 'var(--gray-500)', lineHeight: 1, flexShrink: 0 }}
          >
            <IconArrowLeft />
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '12px', color: 'var(--gray-400)', marginBottom: '1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {stations.map(s => s.node.label).join(' › ')}
            </div>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--gray-900)', margin: 0 }}>
              Your Learning Road
            </h2>
          </div>
          {/* Overall progress */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--gray-600)' }}>{totalCompleted}/{totalSteps}</span>
            <div style={{ width: '90px', height: '7px', background: 'var(--gray-100)', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ height: '100%', background: overallPct === 100 ? '#16a34a' : 'var(--blue-600)', width: `${overallPct}%`, transition: 'width 0.4s' }} />
            </div>
            <span style={{ fontSize: '13px', fontWeight: 700, color: overallPct === 100 ? '#16a34a' : 'var(--blue-600)' }}>{overallPct}%</span>
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* Left: Railroad sidebar */}
          <div style={{ width: '250px', flexShrink: 0, borderRight: '1px solid var(--gray-200)', background: 'var(--gray-50)', overflowY: 'auto', padding: '20px 14px' }}>
            <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '14px' }}>
              Your Road
            </div>
            <div style={{ position: 'relative' }}>
              {/* Connecting line */}
              {stations.length > 1 && (
                <div style={{ position: 'absolute', left: '18px', top: '20px', bottom: '20px', width: '2px', background: 'var(--gray-200)', zIndex: 0 }} />
              )}
              {stations.map((st, idx) => {
                const isActive = idx === activeStation;
                const isDone   = st.completion.total > 0 && st.completion.completed === st.completion.total;
                return (
                  <div
                    key={st.node.id}
                    onClick={() => setActiveStation(idx)}
                    style={{ display: 'flex', gap: '10px', marginBottom: '14px', position: 'relative', cursor: 'pointer', zIndex: 1 }}
                  >
                    <div style={{
                      width: '38px', height: '38px', borderRadius: '50%', flexShrink: 0,
                      background: isDone ? '#16a34a' : isActive ? 'var(--blue-600)' : 'white',
                      border: `3px solid ${isDone ? '#16a34a' : isActive ? 'var(--blue-600)' : 'var(--gray-300)'}`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: (isDone || isActive) ? 'white' : 'var(--gray-400)',
                      fontWeight: 800, fontSize: '13px',
                      boxShadow: isActive ? '0 0 0 4px rgba(37,99,235,0.12)' : 'none',
                      transition: 'all 0.2s',
                    }}>
                      {isDone ? '✓' : idx + 1}
                    </div>
                    <div style={{
                      flex: 1, padding: '7px 10px', borderRadius: '10px', marginTop: '2px',
                      background: isActive ? 'var(--blue-50)' : 'white',
                      border: `1px solid ${isActive ? 'var(--blue-300)' : 'var(--gray-200)'}`,
                      transition: 'all 0.2s',
                    }}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: isActive ? 'var(--blue-900)' : 'var(--gray-800)', lineHeight: 1.3 }}>
                        {st.node.label}
                      </div>
                      <div style={{ fontSize: '11px', color: isDone ? '#16a34a' : st.completion.total === 0 ? '#93c5fd' : 'var(--gray-400)', marginTop: '2px' }}>
                        {st.completion.total > 0
                          ? `${st.completion.completed}/${st.completion.total} steps${isDone ? ' ✓' : ''}`
                          : '🚧 Coming soon'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Steps panel */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '30px 40px' }}>
            {loading ? (
              <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
            ) : station ? (
              <div style={{ maxWidth: '700px', margin: '0 auto' }}>
                {/* Station header */}
                <div style={{ marginBottom: '24px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--blue-600)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                    Station {activeStation + 1} of {stations.length} · {station.node.level_name}
                  </div>
                  <h2 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--gray-900)', margin: 0 }}>
                    {station.node.label}
                  </h2>
                  {station.node.description && (
                    <p style={{ color: 'var(--gray-500)', marginTop: '8px', lineHeight: 1.6 }}>
                      {station.node.description}
                    </p>
                  )}
                  {station.completion.total > 0 && (
                    <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ flex: 1, height: '6px', background: 'var(--gray-100)', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', background: station.completion.percentage === 100 ? '#16a34a' : 'var(--blue-600)', width: `${station.completion.percentage}%`, transition: 'width 0.3s' }} />
                      </div>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--gray-500)', whiteSpace: 'nowrap' }}>
                        {station.completion.completed}/{station.completion.total}
                      </span>
                    </div>
                  )}
                </div>

                {/* Steps */}
                {station.steps.length === 0 ? (
                  <div style={{ padding: '48px 32px', textAlign: 'center', background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)', borderRadius: '16px', border: '1px dashed #93c5fd' }}>
                    <div style={{ fontSize: '48px', marginBottom: '14px' }}>🚧</div>
                    <div style={{ fontSize: '20px', fontWeight: 800, color: '#1e40af', marginBottom: '8px' }}>Coming Soon</div>
                    <p style={{ color: '#3b82f6', fontSize: '14px', margin: 0, lineHeight: 1.6 }}>
                      The roadmap for <strong>{station.node.label}</strong> is being prepared.<br />Check back soon!
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {station.steps.map(step => (
                      <StepCard key={step.id} step={step} onToggle={toggleStep} />
                    ))}
                  </div>
                )}

                {/* Prev / Next */}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '36px', paddingTop: '20px', borderTop: '1px solid var(--gray-200)' }}>
                  <button
                    onClick={() => setActiveStation(i => Math.max(0, i - 1))}
                    disabled={activeStation === 0}
                    style={{ padding: '10px 22px', borderRadius: '10px', border: '1px solid var(--gray-200)', background: 'white', color: 'var(--gray-600)', cursor: activeStation === 0 ? 'not-allowed' : 'pointer', fontWeight: 600, opacity: activeStation === 0 ? 0.4 : 1, fontFamily: 'inherit' }}
                  >
                    ← Previous
                  </button>
                  <button
                    onClick={() => setActiveStation(i => Math.min(stations.length - 1, i + 1))}
                    disabled={activeStation === stations.length - 1}
                    style={{ padding: '10px 22px', borderRadius: '10px', border: 'none', background: 'var(--blue-600)', color: 'white', cursor: activeStation === stations.length - 1 ? 'not-allowed' : 'pointer', fontWeight: 600, opacity: activeStation === stations.length - 1 ? 0.4 : 1, fontFamily: 'inherit' }}
                  >
                    Next →
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

// ── Step Card ─────────────────────────────────────────────────────────────────

function StepCard({ step, onToggle }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div style={{
      background: 'white', borderRadius: '14px',
      border: `2px solid ${step.is_completed ? '#bbf7d0' : 'var(--gray-200)'}`,
      overflow: 'hidden', transition: 'border-color 0.2s',
    }}>
      <div style={{ padding: '16px 18px', display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
        {/* Toggle button */}
        <button
          onClick={() => onToggle(step.id, step.is_completed)}
          style={{
            width: '32px', height: '32px', borderRadius: '50%', flexShrink: 0,
            background: step.is_completed ? '#16a34a' : 'white',
            border: `2px solid ${step.is_completed ? '#16a34a' : 'var(--gray-300)'}`,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: step.is_completed ? 'white' : 'var(--gray-400)',
            fontWeight: 800, fontSize: '14px', transition: 'all 0.2s', fontFamily: 'inherit',
          }}
          title={step.is_completed ? 'Mark incomplete' : 'Mark complete'}
        >
          {step.is_completed ? '✓' : step.order}
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: '15px', fontWeight: 700,
            color: step.is_completed ? 'var(--gray-400)' : 'var(--gray-900)',
            textDecoration: step.is_completed ? 'line-through' : 'none',
          }}>
            {step.title}
          </div>
          {step.description && (
            <div style={{ fontSize: '13px', color: 'var(--gray-500)', marginTop: '4px', lineHeight: 1.6 }}>
              {step.description}
            </div>
          )}
          {step.why_it_matters && (
            <div style={{ fontSize: '12px', color: '#92400e', marginTop: '8px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '8px 12px' }}>
              💡 {step.why_it_matters}
            </div>
          )}
        </div>

        {step.resources?.length > 0 && (
          <button
            onClick={() => setExpanded(v => !v)}
            style={{ background: expanded ? '#eff6ff' : 'var(--gray-50)', border: '1px solid var(--gray-200)', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: 'var(--blue-600)', flexShrink: 0, fontFamily: 'inherit', whiteSpace: 'nowrap' }}
          >
            {expanded ? '▲ Hide' : `📎 ${step.resources.length}`}
          </button>
        )}
      </div>

      {expanded && step.resources?.length > 0 && (
        <div style={{ borderTop: '1px solid var(--gray-100)', background: 'var(--gray-50)', padding: '10px 18px 14px 64px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            {step.resources.map(res => (
              <a
                key={res.id}
                href={res.url}
                target="_blank"
                rel="noreferrer"
                style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', background: 'white', borderRadius: '10px', border: '1px solid var(--gray-200)', textDecoration: 'none', transition: 'all 0.15s' }}
                onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--blue-300)'; e.currentTarget.style.transform = 'translateX(3px)'; }}
                onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--gray-200)'; e.currentTarget.style.transform = 'translateX(0)'; }}
              >
                <span style={{ fontSize: '18px', flexShrink: 0 }}>{TYPE_ICON[res.type] || '🔗'}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--gray-900)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{res.title}</div>
                  <div style={{ fontSize: '11px', color: 'var(--gray-400)' }}>{res.type}{res.platform && ` • ${res.platform}`}</div>
                </div>
                <span style={{ fontSize: '12px', color: 'var(--blue-600)', fontWeight: 700, flexShrink: 0 }}>Open ↗</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
