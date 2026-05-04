import React, { useState, useEffect, useCallback } from 'react';
import * as api from '../api/studentApi';
import { IconArrowLeft, IconBook, IconCheckCircle, IconCode, IconMonitor } from './Icons';

const DIFF_COLORS = {
  Beginner:     { bg: '#dcfce3', text: '#16a34a' },
  Intermediate: { bg: '#fef9c3', text: '#ca8a04' },
  Advanced:     { bg: '#fee2e2', text: '#dc2626' },
};

const TYPE_ICONS = {
  Video:         'Video',
  Article:       'Article',
  Course:        'Course',
  Documentation: 'Docs',
};

export default function LearningHubView() {
  // Navigation state
  const [viewMode, setViewMode]       = useState('home');   // 'home' | 'wizard' | 'roadmap'
  const [wizardStack, setWizardStack] = useState([]);       // [{node, choices, autoNodes}]
  const [myPaths, setMyPaths]         = useState([]);
  const [loading, setLoading]         = useState(true);

  // Roadmap state (after selecting a leaf node)
  const [activeNode, setActiveNode]     = useState(null);
  const [roadmapPath, setRoadmapPath]   = useState([]);     // full path array
  const [nodeData, setNodeData]         = useState(null);   // current node resources + progress

  useEffect(() => {
    loadHome();
  }, []);

  const loadHome = async () => {
    setLoading(true);
    try {
      const [fieldsRes, pathsRes] = await Promise.all([
        api.getLearningFields(),
        api.getMyPaths(),
      ]);
      setWizardStack([{ node: null, choices: fieldsRes.data, autoNodes: [] }]);
      setMyPaths(pathsRes.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // ── Wizard navigation ─────────────────────────────────────────────────────

  const handleChoiceClick = useCallback(async (node) => {
    setLoading(true);
    try {
      if (node.is_leaf) {
        // Leaf selected — enroll and open roadmap
        await api.enrollInPath(node.id);
        openRoadmap(node);
        return;
      }

      const res = await api.getLearningChildren(node.id);
      const { children, auto_injected } = res.data;

      // Push this node onto the stack
      setWizardStack(prev => [
        ...prev,
        { node, choices: children, autoNodes: auto_injected }
      ]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  const goBack = () => {
    if (wizardStack.length <= 1) {
      setViewMode('home');
    } else {
      setWizardStack(prev => prev.slice(0, -1));
    }
  };

  // ── Roadmap view ──────────────────────────────────────────────────────────

  const openRoadmap = async (node) => {
    setLoading(true);
    try {
      const res = await api.getNodeResources(node.id);
      setActiveNode(node);
      setNodeData(res.data);
      setRoadmapPath(res.data.full_path || []);
      setViewMode('roadmap');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const selectRoadmapNode = async (pathNode) => {
    setLoading(true);
    try {
      const res = await api.getNodeResources(pathNode.id);
      setActiveNode(pathNode);
      setNodeData(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleNodeComplete = async () => {
    if (!nodeData) return;
    try {
      if (nodeData.is_completed) {
        await api.unmarkNodeComplete(activeNode.id);
      } else {
        await api.markNodeComplete(activeNode.id);
      }
      // Refresh
      const res = await api.getNodeResources(activeNode.id);
      setNodeData(res.data);
      // Refresh my paths in background
      api.getMyPaths().then(r => setMyPaths(r.data)).catch(() => {});
    } catch (e) {
      console.error(e);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading && viewMode === 'home') {
    return <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>;
  }

  // ── HOME ─────────────────────────────────────────────────────────────────
  if (viewMode === 'home') {
    const { choices: fields } = wizardStack[0] || { choices: [] };
    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'var(--gray-50)' }}>
        {/* Header */}
        <div style={{ padding: '32px 40px 24px', background: 'white', borderBottom: '1px solid var(--gray-200)' }}>
          <h2 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--gray-900)', margin: 0 }}>Learning Hub</h2>
          <p style={{ color: 'var(--gray-500)', marginTop: '6px' }}>
            Build your personalized roadmap — step by step, decision by decision.
          </p>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '40px' }}>
          {/* My Paths */}
          {myPaths.length > 0 && (
            <div style={{ marginBottom: '48px' }}>
<h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--gray-700)', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
  <span>Continue Your Journeys</span>
</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
                {myPaths.map(path => {
                  const leafNode = path.full_path[path.full_path.length - 1];
                  const pct = path.completion.percentage;
                  return (
                    <div
                      key={path.path_id}
                      onClick={() => openRoadmap({ id: path.node_id, label: leafNode.label, is_leaf: true })}
                      style={{ background: 'white', padding: '20px', borderRadius: '14px', border: '1px solid var(--gray-200)', cursor: 'pointer', transition: 'all 0.2s', boxShadow: 'var(--shadow-sm)' }}
                      onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--blue-400)'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                      onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--gray-200)'; e.currentTarget.style.transform = 'translateY(0)'; }}
                    >
                      <div style={{ fontSize: '13px', color: 'var(--gray-400)', marginBottom: '4px' }}>
                        {path.full_path.slice(0, -1).map(p => p.label).join(' › ')}
                      </div>
                      <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--gray-900)', marginBottom: '14px' }}>{leafNode.label}</div>
                      <div style={{ height: '6px', background: 'var(--gray-100)', borderRadius: '3px', overflow: 'hidden' }}>
                        <div style={{ height: '100%', background: pct === 100 ? 'var(--success)' : 'var(--blue-600)', width: `${pct}%`, transition: 'width 0.3s' }} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', fontSize: '12px', fontWeight: 600 }}>
                        <span style={{ color: 'var(--gray-500)' }}>{path.completion.completed} / {path.completion.total} nodes</span>
                        <span style={{ color: pct === 100 ? 'var(--success)' : 'var(--blue-600)' }}>{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ height: '1px', background: 'var(--gray-200)', margin: '40px 0' }} />
            </div>
          )}

          {/* Browse Fields */}
<h3 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--gray-700)', marginBottom: '20px' }}>
  Start a New Journey
</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '24px' }}>
            {fields.map(field => (
              <button
                key={field.id}
                onClick={() => { setViewMode('wizard'); handleChoiceClick(field); }}
                style={{ padding: '32px 24px', background: 'white', border: '2px solid var(--gray-200)', borderRadius: '18px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', transition: 'all 0.2s', boxShadow: 'var(--shadow-sm)' }}
                onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--blue-600)'; e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}
                onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--gray-200)'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
              >
                <div style={{ fontSize: '40px' }}>{field.icon || ''}</div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--gray-900)' }}>{field.label}</div>
                  {field.description && <div style={{ fontSize: '13px', color: 'var(--gray-500)', marginTop: '6px' }}>{field.description}</div>}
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
    const current = wizardStack[wizardStack.length - 1];
    const breadcrumb = wizardStack.slice(1).map(s => s.node?.label).filter(Boolean);

    return (
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--gray-200)', background: 'white' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button onClick={goBack} className="btn-ghost-sm" style={{ margin: 0, padding: '8px', color: 'var(--gray-500)' }}>
              <IconArrowLeft />
            </button>
            <div style={{ flex: 1 }}>
              {breadcrumb.length > 0 && (
                <div style={{ fontSize: '13px', color: 'var(--gray-400)', marginBottom: '4px' }}>
                  {breadcrumb.join(' › ')}
                </div>
              )}
              <h2 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--gray-900)', margin: 0 }}>
                {current?.node ? `Choose your ${current.choices[0]?.level_name || 'option'}` : 'Choose Your Field'}
              </h2>
              <p style={{ color: 'var(--gray-500)', fontSize: '14px', marginTop: '4px' }}>
                Each choice shapes your personalized roadmap ↓
              </p>
            </div>
            {/* Progress steps */}
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              {wizardStack.map((_, i) => (
                <div key={i} style={{ width: i < wizardStack.length - 1 ? '24px' : '8px', height: '8px', borderRadius: '4px', background: i < wizardStack.length - 1 ? 'var(--blue-600)' : 'var(--gray-300)', transition: 'all 0.3s' }} />
              ))}
            </div>
          </div>

          {/* Auto-injected nodes banner */}
          {current?.autoNodes?.length > 0 && (
            <div style={{ marginTop: '16px', padding: '12px 16px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '18px' }}>⚡</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13px', color: '#92400e' }}>Auto-included fundamentals</div>
                <div style={{ fontSize: '12px', color: '#b45309' }}>
                  {current.autoNodes.map(n => n.label).join(', ')} — mandatory foundations are added to your path automatically.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Choices */}
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--gray-50)', padding: '40px' }}>
          {loading ? (
            <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
          ) : (
            <div style={{ maxWidth: '900px', margin: '0 auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '20px' }}>
                {current?.choices?.map(node => (
                  <button
                    key={node.id}
                    onClick={() => handleChoiceClick(node)}
                    style={{ padding: '28px 20px', background: 'white', border: '2px solid var(--gray-200)', borderRadius: '16px', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', transition: 'all 0.2s', boxShadow: 'var(--shadow-sm)', position: 'relative' }}
                    onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--blue-600)'; e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = 'var(--shadow-md)'; }}
                    onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--gray-200)'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                  >
                    {node.is_leaf && (
                      <div style={{ position: 'absolute', top: '12px', right: '12px', fontSize: '10px', background: 'var(--blue-50)', color: 'var(--blue-600)', padding: '2px 8px', borderRadius: '20px', fontWeight: 700 }}>START</div>
                    )}
                    <div style={{ fontSize: '32px' }}>{node.icon || ''}</div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--gray-900)' }}>{node.label}</div>
                      <div style={{ fontSize: '12px', color: 'var(--gray-400)', marginTop: '4px' }}>{node.level_name}</div>
                      {node.description && (
                        <div style={{ fontSize: '12px', color: 'var(--gray-500)', marginTop: '8px', lineHeight: 1.5 }}>{node.description}</div>
                      )}
                    </div>
                    {node.difficulty && (
                      <span style={{ fontSize: '11px', padding: '3px 10px', borderRadius: '20px', fontWeight: 700, background: DIFF_COLORS[node.difficulty]?.bg || '#f1f5f9', color: DIFF_COLORS[node.difficulty]?.text || '#64748b' }}>
                        {node.difficulty}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              {current?.choices?.length === 0 && (
<div style={{ textAlign: 'center', padding: '60px', color: 'var(--gray-400)' }}>
  <p>No further choices available. This is the end of this path.</p>
</div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── ROADMAP VIEW ──────────────────────────────────────────────────────────
  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: 'white' }}>
      {/* Header */}
      <div style={{ padding: '20px 32px', borderBottom: '1px solid var(--gray-200)', background: 'white' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button onClick={() => { setViewMode('home'); loadHome(); }} className="btn-ghost-sm" style={{ margin: 0, padding: '8px', color: 'var(--gray-500)' }}>
            <IconArrowLeft />
          </button>
          <div>
            <div style={{ fontSize: '13px', color: 'var(--gray-400)', marginBottom: '2px' }}>
              {roadmapPath.slice(0, -1).map(n => n.label).join(' › ')}
            </div>
            <h2 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--gray-900)', margin: 0 }}>
              {activeNode?.label} Roadmap
            </h2>
          </div>
        </div>
      </div>

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Left: Path Sidebar */}
        <div style={{ width: '320px', borderRight: '1px solid var(--gray-200)', overflowY: 'auto', background: 'var(--gray-50)', padding: '24px 20px' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--gray-400)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '16px' }}>Your Roadmap</div>
          <div style={{ position: 'relative' }}>
            <div style={{ position: 'absolute', left: '18px', top: '0', bottom: '0', width: '3px', background: 'var(--gray-200)', borderRadius: '2px' }} />
            {roadmapPath.map((pathNode, idx) => {
              const isActive = activeNode?.id === pathNode.id;
              return (
                <div
                  key={pathNode.id}
                  onClick={() => selectRoadmapNode(pathNode)}
                  style={{ display: 'flex', gap: '16px', marginBottom: '20px', position: 'relative', cursor: 'pointer', transition: 'all 0.2s' }}
                >
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: isActive ? 'var(--blue-600)' : 'white', border: `3px solid ${isActive ? 'var(--blue-600)' : 'var(--gray-300)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, color: isActive ? 'white' : 'var(--gray-500)', fontWeight: 800, fontSize: '14px', flexShrink: 0, boxShadow: isActive ? '0 0 0 4px rgba(37,99,235,0.12)' : 'none' }}>
                    {idx + 1}
                  </div>
                  <div style={{ flex: 1, padding: '10px 14px', background: isActive ? 'var(--blue-50)' : 'white', borderRadius: '10px', border: isActive ? '1.5px solid var(--blue-300)' : '1px solid var(--gray-200)', marginTop: '2px' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: isActive ? 'var(--blue-900)' : 'var(--gray-800)' }}>{pathNode.label}</div>
                    <div style={{ fontSize: '11px', color: 'var(--gray-400)', marginTop: '2px' }}>{pathNode.level_name}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Resources Panel */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '36px 48px' }}>
          {loading ? (
            <div className="loading-wrap"><div className="loading-dots"><span/><span/><span/></div></div>
          ) : nodeData ? (
            <div style={{ maxWidth: '800px', margin: '0 auto' }}>
              {/* Node header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '28px' }}>
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--blue-600)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '6px' }}>
                    {nodeData.node?.level_name}
                  </div>
                  <h2 style={{ fontSize: '30px', fontWeight: 800, color: 'var(--gray-900)', margin: 0 }}>{nodeData.node?.label}</h2>
                  {nodeData.node?.description && (
                    <p style={{ color: 'var(--gray-500)', marginTop: '8px', lineHeight: 1.6 }}>{nodeData.node.description}</p>
                  )}
                </div>
                <button
                  onClick={handleToggleNodeComplete}
                  className={nodeData.is_completed ? 'btn-ghost' : 'btn-primary'}
                  style={{ width: 'auto', margin: 0, display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}
                >
                  <IconCheckCircle size={18} />
                  {nodeData.is_completed ? 'Mark Incomplete' : 'Mark as Done'}
                </button>
              </div>

              {nodeData.node?.difficulty && (
                <div style={{ display: 'flex', gap: '10px', marginBottom: '28px' }}>
                  <span style={{ fontSize: '12px', padding: '4px 12px', borderRadius: '20px', fontWeight: 700, background: DIFF_COLORS[nodeData.node.difficulty]?.bg, color: DIFF_COLORS[nodeData.node.difficulty]?.text }}>
                    {nodeData.node.difficulty}
                  </span>
                </div>
              )}

              {/* Resources grouped by difficulty */}
<h3 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--gray-900)', marginBottom: '20px' }}>
  Learning Resources
</h3>

              {nodeData.resources?.length > 0 ? (
                ['Beginner', 'Intermediate', 'Advanced'].map(diff => {
                  const group = nodeData.resources.filter(r => r.difficulty === diff);
                  if (group.length === 0) return null;
                  return (
                    <div key={diff} style={{ marginBottom: '32px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                        <div style={{ height: '1px', flex: 1, background: 'var(--gray-200)' }} />
                        <span style={{ fontSize: '12px', fontWeight: 700, padding: '4px 12px', borderRadius: '20px', background: DIFF_COLORS[diff]?.bg, color: DIFF_COLORS[diff]?.text }}>
                          {diff}
                        </span>
                        <div style={{ height: '1px', flex: 1, background: 'var(--gray-200)' }} />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {group.map(res => (
                          <a key={res.id} href={res.url} target="_blank" rel="noreferrer"
                            style={{ display: 'flex', alignItems: 'center', padding: '16px 20px', background: 'white', borderRadius: '12px', border: '1px solid var(--gray-200)', textDecoration: 'none', transition: 'all 0.2s', boxShadow: 'var(--shadow-sm)' }}
                            onMouseOver={e => { e.currentTarget.style.borderColor = 'var(--blue-300)'; e.currentTarget.style.transform = 'translateX(4px)'; }}
                            onMouseOut={e => { e.currentTarget.style.borderColor = 'var(--gray-200)'; e.currentTarget.style.transform = 'translateX(0)'; }}
                          >
                            <div style={{ width: '44px', height: '44px', borderRadius: '10px', background: 'var(--gray-100)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', marginRight: '16px', flexShrink: 0 }}>
                              {TYPE_ICONS[res.type] || ''}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--gray-900)', marginBottom: '2px' }}>{res.title}</div>
                              <div style={{ fontSize: '12px', color: 'var(--gray-500)' }}>
                                {res.type} {res.platform && `• ${res.platform}`}
                              </div>
                            </div>
                            <div style={{ color: 'var(--blue-600)', fontSize: '14px', fontWeight: 700 }}>Open →</div>
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div style={{ padding: '40px', textAlign: 'center', background: 'var(--gray-50)', borderRadius: '14px', border: '1px dashed var(--gray-300)' }}>
                  <div style={{ fontSize: '36px', marginBottom: '12px' }}></div>
                  <p style={{ color: 'var(--gray-500)' }}>No resources added to this node yet.</p>
                </div>
              )}
            </div>
          ) : (
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', color: 'var(--gray-400)' }}>
              <IconBook size={48} style={{ marginBottom: '16px', opacity: 0.4 }} />
              <p>Select a node from your roadmap to view resources.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
