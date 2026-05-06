import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminApi } from '../api/adminApi';
import { IconBuilding, IconUser, IconBook, IconCpu, IconLogOut, IconX, IconBriefcase } from '../components/Icons';

export default function AdminDashboard() {
  const { logout } = useAuth();
  const [activeTab, setActiveTab] = useState('learning');

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#f8fafc', fontFamily: 'Inter, sans-serif' }}>
      {/* Sidebar */}
      <div style={{ width: '240px', backgroundColor: '#ffffff', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ padding: '24px', borderBottom: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: 0 }}>Admin Portal</h2>
          <p style={{ fontSize: '12px', color: '#64748b', marginTop: '4px', margin: '4px 0 0' }}>UniConnect Management</p>
        </div>
        <nav style={{ padding: '12px', flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <SidebarItem icon={<IconBook />}       label="Learning Paths"      active={activeTab === 'learning'}   onClick={() => setActiveTab('learning')} />
          <SidebarItem icon={<IconBriefcase />} label="Platform Jobs"        active={activeTab === 'jobs'}       onClick={() => setActiveTab('jobs')} />
          <SidebarItem icon={<IconBuilding />}  label="Companies"            active={activeTab === 'companies'}  onClick={() => setActiveTab('companies')} />
          <SidebarItem icon={<IconUser />}      label="Students"             active={activeTab === 'students'}   onClick={() => setActiveTab('students')} />
          <SidebarItem icon={<IconCpu />}       label="Skills Library"       active={activeTab === 'skills'}     onClick={() => setActiveTab('skills')} />
          <SidebarItem icon={<IconCpu />}       label="Scraper Jobs"         active={activeTab === 'scraper'}    onClick={() => setActiveTab('scraper')} />
        </nav>
        <div style={{ padding: '16px' }}>
          <button onClick={logout} style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid #e2e8f0', background: '#fff', color: '#64748b', cursor: 'pointer', fontWeight: 500, fontSize: '14px' }}>
            <IconLogOut size={16} /> Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, padding: '28px', overflowY: 'auto', minWidth: 0 }}>
        {activeTab === 'learning'   && <LearningPathTab />}
        {activeTab === 'jobs'       && <PlatformJobsTab />}
        {activeTab === 'skills'     && <SkillsLibraryTab />}
        {activeTab === 'companies'  && <CompaniesTab />}
        {activeTab === 'students'   && <StudentsTab />}
        {activeTab === 'scraper'    && <ScraperTab />}
      </div>
    </div>
  );
}

function SidebarItem({ icon, label, active, onClick }) {
  return (
    <div onClick={onClick} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', borderRadius: '8px', cursor: 'pointer', background: active ? '#eff6ff' : 'transparent', color: active ? '#2563eb' : '#64748b', fontWeight: active ? 600 : 500, fontSize: '14px', transition: 'all 0.15s' }}>
      {icon}<span>{label}</span>
    </div>
  );
}

// =============================================================================
// Learning Path Tab — Drill-down tree: supports arbitrary depth
// Left panel: navigate + add nodes at any level
// Right panel: manage steps for whichever node is selected
// =============================================================================
const LEVEL_SUGGESTIONS = ['Field', 'Language', 'Framework', 'Database Type', 'Database', 'Option'];
const TYPE_ICON = { Video: '📹', Article: '📄', Course: '🎓', Documentation: '📚' };

function LearningPathTab() {
  const [allNodes, setAllNodes]   = useState([]);
  // navStack: breadcrumb of nodes the admin has navigated into [{id, label}]
  const [navStack, setNavStack]   = useState([]);
  // which node's steps are shown in the right panel (null = none)
  const [editNodeId, setEditNodeId] = useState(null);
  const [steps, setSteps]           = useState([]);
  const [resourcesByStep, setResourcesByStep] = useState({});
  const [expandedStepId, setExpandedStepId]   = useState(null);
  const [loadingSteps, setLoadingSteps]       = useState(false);

  // Add-child form
  const [showAddForm, setShowAddForm] = useState(false);
  const [addLabel, setAddLabel]       = useState('');
  const [addLevel, setAddLevel]       = useState('');
  const [addIcon, setAddIcon]         = useState('');
  const [addIsLeaf, setAddIsLeaf]     = useState(false);
  const [addDesc, setAddDesc]         = useState('');

  // Add-step form
  const [showStepForm, setShowStepForm] = useState(false);
  const [stepTitle, setStepTitle]       = useState('');
  const [stepDesc, setStepDesc]         = useState('');
  const [stepWhy, setStepWhy]           = useState('');

  // Resource forms keyed by step id
  const [resForms, setResForms] = useState({});

  // ── Derived ──────────────────────────────────────────────────────────────────
  const currentParentId = navStack.length > 0 ? navStack[navStack.length - 1].id : null;
  const currentChildren = allNodes.filter(n =>
    currentParentId === null ? !n.parent_id : n.parent_id === currentParentId
  );
  const depth = navStack.length; // 0 = root
  const suggestedLevel = LEVEL_SUGGESTIONS[depth] || 'Option';

  // ── Data loading ─────────────────────────────────────────────────────────────
  useEffect(() => { loadNodes(); }, []);

  const loadNodes = async () => {
    try {
      const r = await adminApi.getNodes();
      setAllNodes(r.data);
    } catch (e) { console.error(e); }
  };

  const loadSteps = async (nodeId) => {
    setLoadingSteps(true);
    try {
      const r = await adminApi.getStepsForNode(nodeId);
      setSteps(r.data);
    } catch (e) { setSteps([]); }
    finally { setLoadingSteps(false); }
  };

  const loadResources = async (stepId) => {
    try {
      const r = await adminApi.getResourcesForStep(stepId);
      setResourcesByStep(prev => ({ ...prev, [stepId]: r.data }));
    } catch (e) { console.error(e); }
  };

  // ── Navigation ────────────────────────────────────────────────────────────────
  const drillInto = (node) => {
    setNavStack(prev => [...prev, { id: node.id, label: node.label }]);
    setEditNodeId(null);
    setSteps([]);
    setExpandedStepId(null);
    setShowAddForm(false);
    setShowStepForm(false);
  };

  const goBack = () => {
    setNavStack(prev => prev.slice(0, -1));
    setEditNodeId(null);
    setSteps([]);
    setExpandedStepId(null);
    setShowAddForm(false);
    setShowStepForm(false);
  };

  const navigateTo = (idx) => {
    setNavStack(prev => prev.slice(0, idx + 1));
    setEditNodeId(null);
    setSteps([]);
  };

  const selectForEdit = (node) => {
    if (editNodeId === node.id) {
      setEditNodeId(null);
      setSteps([]);
    } else {
      setEditNodeId(node.id);
      setSteps([]);
      setExpandedStepId(null);
      setShowStepForm(false);
      loadSteps(node.id);
    }
  };

  // ── Add node ──────────────────────────────────────────────────────────────────
  const addNode = async (e) => {
    e.preventDefault();
    if (!addLabel.trim()) return;
    try {
      await adminApi.createNode({
        label:       addLabel.trim(),
        level_name:  (addLevel.trim() || suggestedLevel),
        parent_id:   currentParentId,
        is_leaf:     addIsLeaf,
        node_type:   'choice',
        description: addDesc.trim(),
        difficulty:  'Beginner',
        icon:        addIcon.trim(),
      });
      setAddLabel(''); setAddLevel(''); setAddIcon(''); setAddIsLeaf(false); setAddDesc('');
      setShowAddForm(false);
      await loadNodes();
    } catch (e) { alert(e.response?.data?.detail || 'Failed to create option'); }
  };

  // ── Delete node ───────────────────────────────────────────────────────────────
  const deleteNode = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this option and everything inside it (all children, steps, resources)?')) return;
    try {
      await adminApi.deleteNode(id);
      if (editNodeId === id) { setEditNodeId(null); setSteps([]); }
      await loadNodes();
    } catch (e) { alert(e.response?.data?.detail || 'Failed to delete'); }
  };

  // ── Steps ─────────────────────────────────────────────────────────────────────
  const addStep = async (e) => {
    e.preventDefault();
    if (!stepTitle.trim() || !editNodeId) return;
    try {
      await adminApi.createStep({
        node_id:        editNodeId,
        order:          steps.length + 1,
        title:          stepTitle.trim(),
        description:    stepDesc.trim(),
        why_it_matters: stepWhy.trim() || null,
        skill_id:       null,
      });
      setStepTitle(''); setStepDesc(''); setStepWhy('');
      setShowStepForm(false);
      await loadSteps(editNodeId);
    } catch (e) { alert(e.response?.data?.detail || 'Failed to create step'); }
  };

  const deleteStep = async (id) => {
    if (!window.confirm('Delete this step and its resources?')) return;
    try {
      await adminApi.deleteStep(id);
      await loadSteps(editNodeId);
    } catch (e) { alert('Failed to delete step'); }
  };

  const toggleExpandStep = (stepId) => {
    if (expandedStepId === stepId) {
      setExpandedStepId(null);
    } else {
      setExpandedStepId(stepId);
      if (!resourcesByStep[stepId]) loadResources(stepId);
    }
  };

  // ── Resources ─────────────────────────────────────────────────────────────────
  const addResource = async (stepId, e) => {
    e.preventDefault();
    const f = resForms[stepId] || {};
    if (!f.title || !f.url) return;
    try {
      await adminApi.createResource({ step_id: stepId, title: f.title, url: f.url, type: f.type || 'Video', platform: f.platform || '' });
      setResForms(prev => ({ ...prev, [stepId]: { title: '', url: '', type: 'Video', platform: '' } }));
      await loadResources(stepId);
    } catch (e) { alert('Failed to add resource'); }
  };

  const deleteResource = async (stepId, resId) => {
    try {
      await adminApi.deleteResource(resId);
      await loadResources(stepId);
    } catch (e) { alert('Failed to delete resource'); }
  };

  const setResField = (stepId, field, val) => {
    setResForms(prev => ({ ...prev, [stepId]: { ...(prev[stepId] || {}), [field]: val } }));
  };

  // ── Render ────────────────────────────────────────────────────────────────────
  const editNode = editNodeId ? allNodes.find(n => n.id === editNodeId) : null;

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: '18px' }}>
        <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', margin: 0 }}>Learning Path Builder</h2>
        <p style={{ color: '#64748b', fontSize: '13px', marginTop: '4px' }}>
          Navigate the tree to add options at any level. Students drill down step by step.
        </p>
      </div>

      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '14px', flexWrap: 'wrap' }}>
        <button
          onClick={() => { setNavStack([]); setEditNodeId(null); setSteps([]); }}
          style={{ ...bS, background: navStack.length === 0 ? '#eff6ff' : '#f8fafc', color: navStack.length === 0 ? '#2563eb' : '#64748b', fontSize: '12px', padding: '5px 12px', border: '1px solid #e2e8f0' }}
        >
          🏠 Root
        </button>
        {navStack.map((n, i) => (
          <React.Fragment key={n.id}>
            <span style={{ color: '#cbd5e1', fontSize: '14px' }}>›</span>
            <button
              onClick={() => navigateTo(i)}
              style={{ ...bS, background: i === navStack.length - 1 ? '#eff6ff' : '#f8fafc', color: i === navStack.length - 1 ? '#2563eb' : '#64748b', fontSize: '12px', padding: '5px 12px', border: '1px solid #e2e8f0' }}
            >
              {n.label}
            </button>
          </React.Fragment>
        ))}
        {navStack.length > 0 && (
          <button onClick={goBack} style={{ ...bS, background: 'none', color: '#94a3b8', fontSize: '12px', padding: '5px 10px', border: 'none' }}>
            ← Back
          </button>
        )}
      </div>

      {/* Two-panel layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', alignItems: 'start' }}>

        {/* ── Left: Tree Navigator ── */}
        <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          {/* Panel header */}
          <div style={{ padding: '12px 16px', borderBottom: '1px solid #f1f5f9', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#6366f1', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {navStack.length === 0 ? 'Fields' : `Inside "${navStack[navStack.length - 1].label}"`}
              </div>
              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '1px' }}>
                Student sees these as choices — pick one to go deeper
              </div>
            </div>
            <button
              onClick={() => { setShowAddForm(v => !v); setAddLabel(''); setAddLevel(''); setAddIcon(''); setAddIsLeaf(false); setAddDesc(''); }}
              style={{ ...bS, background: showAddForm ? '#fee2e2' : '#6366f1', color: showAddForm ? '#ef4444' : '#fff', fontSize: '12px', padding: '6px 14px' }}
            >
              {showAddForm ? 'Cancel' : '+ Add Option'}
            </button>
          </div>

          {/* Add option form */}
          {showAddForm && (
            <form onSubmit={addNode} style={{ padding: '14px 16px', borderBottom: '2px dashed #e2e8f0', background: '#faf5ff' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#6366f1', textTransform: 'uppercase', marginBottom: '10px' }}>
                New Option (level: {suggestedLevel})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <input
                  placeholder={`Name (e.g. ${depth === 0 ? 'Backend Development' : depth === 1 ? 'Python' : depth === 2 ? 'Django' : 'PostgreSQL'})`}
                  value={addLabel} onChange={e => setAddLabel(e.target.value)}
                  style={{ ...iS, fontSize: '13px' }} required
                />
                <div style={{ display: 'flex', gap: '7px' }}>
                  <input
                    placeholder={`Level name (default: ${suggestedLevel})`}
                    value={addLevel} onChange={e => setAddLevel(e.target.value)}
                    style={{ ...iS, flex: 2, fontSize: '12px' }}
                  />
                  <input
                    placeholder="Icon (emoji)"
                    value={addIcon} onChange={e => setAddIcon(e.target.value)}
                    style={{ ...iS, flex: 1, fontSize: '12px' }}
                  />
                </div>
                <textarea
                  placeholder="Description (optional)"
                  value={addDesc} onChange={e => setAddDesc(e.target.value)}
                  style={{ ...iS, height: '48px', resize: 'vertical', fontSize: '12px' }}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#374151', cursor: 'pointer' }}>
                  <input type="checkbox" checked={addIsLeaf} onChange={e => setAddIsLeaf(e.target.checked)} />
                  Students can enroll here (leaf / final destination)
                </label>
                <button type="submit" style={{ ...bS, background: '#6366f1', color: '#fff', fontSize: '13px', alignSelf: 'flex-start', padding: '8px 20px' }}>
                  Save Option
                </button>
              </div>
            </form>
          )}

          {/* Children list */}
          <div style={{ overflowY: 'auto', maxHeight: '500px' }}>
            {currentChildren.length === 0 && !showAddForm && (
              <EmptyHint text={`No options here yet. Click "+ Add Option" to create the first one.`} />
            )}
            {currentChildren.map(node => {
              const childCount = allNodes.filter(n => n.parent_id === node.id).length;
              const isSelected = editNodeId === node.id;
              return (
                <div
                  key={node.id}
                  style={{ borderBottom: '1px solid #f8fafc', background: isSelected ? '#f0f9ff' : '#fff', borderLeft: `3px solid ${isSelected ? '#6366f1' : 'transparent'}`, transition: 'all 0.12s' }}
                >
                  <div style={{ padding: '11px 14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {/* Icon + Label */}
                    <div
                      onClick={() => selectForEdit(node)}
                      style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {node.icon && <span style={{ fontSize: '16px' }}>{node.icon}</span>}
                        <span style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>{node.label}</span>
                        {node.is_leaf && (
                          <span style={{ fontSize: '10px', fontWeight: 700, background: '#dcfce7', color: '#16a34a', padding: '1px 6px', borderRadius: '10px' }}>LEAF</span>
                        )}
                      </div>
                      <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '1px' }}>
                        {node.level_name} · {childCount} children
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                      <button
                        onClick={() => drillInto(node)}
                        title="Navigate inside"
                        style={{ ...bS, background: '#f1f5f9', color: '#475569', fontSize: '12px', padding: '5px 10px', border: '1px solid #e2e8f0' }}
                      >
                        Enter →
                      </button>
                      <button
                        onClick={e => deleteNode(node.id, e)}
                        style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: '4px', lineHeight: 1 }}
                        title="Delete"
                      >
                        <IconX size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Right: Steps editor ── */}
        <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden', opacity: editNodeId ? 1 : 0.5, pointerEvents: editNodeId ? 'auto' : 'none' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid #f1f5f9', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                Steps for: {editNode?.label || '—'}
              </div>
              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '1px' }}>
                {editNodeId ? 'Click node on left to switch' : 'Click any node on the left to manage its steps'}
              </div>
            </div>
            {editNodeId && (
              <button
                onClick={() => { setShowStepForm(v => !v); setStepTitle(''); setStepDesc(''); setStepWhy(''); }}
                style={{ ...bS, background: showStepForm ? '#fee2e2' : '#10b981', color: showStepForm ? '#ef4444' : '#fff', fontSize: '12px', padding: '6px 14px' }}
              >
                {showStepForm ? 'Cancel' : '+ Add Step'}
              </button>
            )}
          </div>

          {/* Add step form */}
          {showStepForm && (
            <form onSubmit={addStep} style={{ padding: '14px 16px', borderBottom: '2px dashed #e2e8f0', background: '#f0fdf4' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#16a34a', marginBottom: '10px', textTransform: 'uppercase' }}>New Step</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                <input placeholder="Step title" value={stepTitle} onChange={e => setStepTitle(e.target.value)} style={{ ...iS, fontSize: '13px' }} required />
                <textarea placeholder="What will students learn?" value={stepDesc} onChange={e => setStepDesc(e.target.value)} style={{ ...iS, height: '60px', resize: 'vertical', fontSize: '13px' }} required />
                <textarea placeholder="Why it matters (optional)" value={stepWhy} onChange={e => setStepWhy(e.target.value)} style={{ ...iS, height: '42px', resize: 'vertical', fontSize: '13px' }} />
                <button type="submit" style={{ ...bS, background: '#10b981', color: '#fff', fontSize: '13px', alignSelf: 'flex-start', padding: '8px 20px' }}>Save Step</button>
              </div>
            </form>
          )}

          {/* Steps list */}
          <div style={{ overflowY: 'auto', maxHeight: '560px' }}>
            {loadingSteps && <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>Loading…</div>}
            {!loadingSteps && steps.length === 0 && editNodeId && !showStepForm && (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: '#94a3b8' }}>
                <div style={{ fontSize: '30px', marginBottom: '8px' }}>📋</div>
                <div style={{ fontSize: '13px', fontWeight: 600 }}>No steps yet</div>
                <div style={{ fontSize: '12px', marginTop: '4px' }}>Click "+ Add Step" to build this station's roadmap.</div>
              </div>
            )}
            {steps.map(step => (
              <div key={step.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <div style={{ padding: '12px 14px', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: '#0f172a', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700, flexShrink: 0, marginTop: '2px' }}>
                    {step.order}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '13px', color: '#1e293b' }}>{step.title}</div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px', lineHeight: 1.5 }}>{step.description}</div>
                    {step.why_it_matters && (
                      <div style={{ fontSize: '11px', color: '#a16207', marginTop: '4px', background: '#fef9c3', borderRadius: '6px', padding: '3px 7px', display: 'inline-block' }}>
                        💡 {step.why_it_matters}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '5px', flexShrink: 0, alignItems: 'center' }}>
                    <button
                      onClick={() => toggleExpandStep(step.id)}
                      style={{ ...bS, background: expandedStepId === step.id ? '#eff6ff' : '#f8fafc', color: '#3b82f6', fontSize: '11px', padding: '4px 9px', border: '1px solid #e0f2fe' }}
                    >
                      {expandedStepId === step.id ? '▲' : `📎${resourcesByStep[step.id] ? ` ${resourcesByStep[step.id].length}` : ''}`}
                    </button>
                    <button onClick={() => deleteStep(step.id)} style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: '3px', lineHeight: 1 }}>
                      <IconX size={12} />
                    </button>
                  </div>
                </div>

                {/* Resources panel */}
                {expandedStepId === step.id && (
                  <div style={{ background: '#f8fafc', borderTop: '1px solid #f1f5f9', padding: '10px 14px 14px 48px' }}>
                    {(resourcesByStep[step.id] || []).length === 0 && (
                      <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '10px' }}>No resources yet.</div>
                    )}
                    {(resourcesByStep[step.id] || []).map(r => (
                      <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '7px', padding: '7px 9px', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '5px' }}>
                        <span style={{ fontSize: '14px', flexShrink: 0 }}>{TYPE_ICON[r.type] || '🔗'}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '12px', color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.title}</div>
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>{r.type}{r.platform ? ` • ${r.platform}` : ''}</div>
                        </div>
                        <a href={r.url} target="_blank" rel="noreferrer" style={{ fontSize: '11px', color: '#3b82f6', fontWeight: 600, textDecoration: 'none', flexShrink: 0 }}>↗</a>
                        <button onClick={() => deleteResource(step.id, r.id)} style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: '2px', flexShrink: 0 }}>
                          <IconX size={11} />
                        </button>
                      </div>
                    ))}
                    <form onSubmit={e => addResource(step.id, e)} style={{ marginTop: '8px', padding: '10px 12px', background: '#fff', borderRadius: '8px', border: '1px dashed #cbd5e1' }}>
                      <div style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '7px' }}>Add Resource</div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <input placeholder="Title" value={resForms[step.id]?.title || ''} onChange={e => setResField(step.id, 'title', e.target.value)} style={{ ...iS, fontSize: '12px' }} required />
                        <input type="url" placeholder="https://…" value={resForms[step.id]?.url || ''} onChange={e => setResField(step.id, 'url', e.target.value)} style={{ ...iS, fontSize: '12px' }} required />
                        <div style={{ display: 'flex', gap: '5px' }}>
                          <select value={resForms[step.id]?.type || 'Video'} onChange={e => setResField(step.id, 'type', e.target.value)} style={{ ...iS, flex: 1, fontSize: '12px' }}>
                            <option>Video</option><option>Article</option><option>Course</option><option>Documentation</option>
                          </select>
                          <input placeholder="Platform" value={resForms[step.id]?.platform || ''} onChange={e => setResField(step.id, 'platform', e.target.value)} style={{ ...iS, flex: 1, fontSize: '12px' }} />
                        </div>
                        <button type="submit" style={{ ...bS, background: '#3b82f6', color: '#fff', fontSize: '12px', padding: '6px 14px', alignSelf: 'flex-start' }}>Add</button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Small reusable components ──────────────────────────────────────────────────

function Column({ title, subtitle, color, dimmed = false, children }) {
  return (
    <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden', opacity: dimmed ? 0.4 : 1, pointerEvents: dimmed ? 'none' : 'auto', transition: 'opacity 0.2s' }}>
      <div style={{ padding: '12px 14px', borderBottom: '1px solid #f1f5f9', background: '#f8fafc' }}>
        <div style={{ fontSize: '11px', fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{title}</div>
        <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>{subtitle}</div>
      </div>
      {children}
    </div>
  );
}

function RowItem({ label, sublabel, selected, activeColor, onClick, onDelete, showArrow }) {
  return (
    <div
      onClick={onClick}
      style={{ padding: '11px 14px', cursor: 'pointer', borderBottom: '1px solid #f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: selected ? `${activeColor}10` : '#fff', borderLeft: `3px solid ${selected ? activeColor : 'transparent'}`, transition: 'all 0.12s' }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: '13px', color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</div>
        {sublabel && <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '1px' }}>{sublabel}</div>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
        {showArrow && selected && <span style={{ color: activeColor, fontSize: '14px', fontWeight: 700 }}>›</span>}
        <button onClick={onDelete} style={{ background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer', padding: '3px', lineHeight: 1 }}>
          <IconX size={12} />
        </button>
      </div>
    </div>
  );
}

function EmptyHint({ text }) {
  return <div style={{ padding: '20px 14px', textAlign: 'center', fontSize: '12px', color: '#94a3b8' }}>{text}</div>;
}

// =============================================================================
// Companies Tab
// =============================================================================
function CompaniesTab() {
  const [companies, setCompanies] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [fieldFilter, setFieldFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCompany, setNewCompany] = useState({ company_name: '', field_of_work: '', location: '', contact_email: '', is_approved: false });

  const LIMIT = 10;

  useEffect(() => { fetchCompanies(); }, [page, search, fieldFilter, statusFilter]);

  const fetchCompanies = async () => {
    setLoading(true);
    try {
      const [resp, countResp] = await Promise.all([
        adminApi.getAllCompanies(page, LIMIT, search || null, fieldFilter || null, statusFilter),
        adminApi.getCompaniesCount(search || null, fieldFilter || null, statusFilter)
      ]);
      setCompanies(resp.data);
      setTotal(countResp.data.count);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleEditStart = (company) => {
    setEditingId(company.id);
    setEditData({ ...company });
  };

  const handleEditSave = async () => {
    try {
      await adminApi.updateCompany(editingId, { is_approved: editData.is_approved, company_name: editData.company_name, field_of_work: editData.field_of_work, location: editData.location, contact_email: editData.contact_email });
      setEditingId(null);
      await fetchCompanies();
    } catch (e) { alert(e.response?.data?.detail || 'Failed to update'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this company?')) return;
    try {
      await adminApi.deleteCompany(id);
      await fetchCompanies();
    } catch (e) { alert('Failed to delete'); }
  };

  const handleAddCompany = async () => {
    if (!newCompany.company_name.trim()) { alert('Company name required'); return; }
    try {
      await adminApi.createCompany(newCompany);
      setNewCompany({ company_name: '', field_of_work: '', location: '', contact_email: '', is_approved: false });
      setShowAddForm(false);
      setPage(1);
      await fetchCompanies();
    } catch (e) { alert(e.response?.data?.detail || 'Failed to create'); }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div>
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', margin: 0 }}>Companies Management</h2>
        <button onClick={() => setShowAddForm(!showAddForm)} style={{ ...bS, background: showAddForm ? '#fee2e2' : '#2563eb', color: showAddForm ? '#ef4444' : '#fff', padding: '10px 18px' }}>
          {showAddForm ? 'Cancel' : '+ Add Company'}
        </button>
      </div>

      {showAddForm && (
        <div style={{ background: '#f0f9ff', padding: '20px', borderRadius: '12px', border: '1px solid #bfdbfe', marginBottom: '24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={lS}>Company Name *</label>
              <input placeholder="Enter company name" value={newCompany.company_name} onChange={e => setNewCompany({...newCompany, company_name: e.target.value})} style={iS} />
            </div>
            <div>
              <label style={lS}>Field of Work</label>
              <input placeholder="e.g. Technology, Finance" value={newCompany.field_of_work} onChange={e => setNewCompany({...newCompany, field_of_work: e.target.value})} style={iS} />
            </div>
            <div>
              <label style={lS}>Location</label>
              <input placeholder="e.g. San Francisco, CA" value={newCompany.location} onChange={e => setNewCompany({...newCompany, location: e.target.value})} style={iS} />
            </div>
            <div>
              <label style={lS}>Email</label>
              <input type="email" placeholder="contact@company.com" value={newCompany.contact_email} onChange={e => setNewCompany({...newCompany, contact_email: e.target.value})} style={iS} />
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', marginBottom: '14px', cursor: 'pointer' }}>
            <input type="checkbox" checked={newCompany.is_approved} onChange={e => setNewCompany({...newCompany, is_approved: e.target.checked})} />
            Approve immediately
          </label>
          <button onClick={handleAddCompany} style={{ ...bS, background: '#2563eb', color: '#fff', padding: '10px 20px' }}>Create Company</button>
        </div>
      )}

      <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '16px', marginBottom: '24px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
          <div>
            <label style={lS}>Search by name</label>
            <input placeholder="Filter companies..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} style={iS} />
          </div>
          <div>
            <label style={lS}>Field of work</label>
            <input placeholder="Filter by field..." value={fieldFilter} onChange={e => { setFieldFilter(e.target.value); setPage(1); }} style={iS} />
          </div>
          <div>
            <label style={lS}>Status</label>
            <select value={statusFilter === null ? '' : statusFilter} onChange={e => { setStatusFilter(e.target.value === '' ? null : e.target.value === 'true'); setPage(1); }} style={iS}>
              <option value="">All</option>
              <option value="true">Approved</option>
              <option value="false">Pending</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '14px', padding: '40px' }}>Loading...</div>
      ) : (
        <>
          <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            {companies.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No companies found</div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700, fontSize: '13px', color: '#475569' }}>Company</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700, fontSize: '13px', color: '#475569' }}>Field</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700, fontSize: '13px', color: '#475569' }}>Location</th>
                    <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700, fontSize: '13px', color: '#475569' }}>Status</th>
                    <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700, fontSize: '13px', color: '#475569' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {companies.map(c => (
                    <tr key={c.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '14px 16px' }}>
                        {editingId === c.id ? (
                          <input value={editData.company_name} onChange={e => setEditData({...editData, company_name: e.target.value})} style={{...iS, fontSize: '13px', padding: '6px 8px'}} />
                        ) : (
                          <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>{c.company_name}</div>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', color: '#64748b', fontSize: '14px' }}>
                        {editingId === c.id ? (
                          <input value={editData.field_of_work} onChange={e => setEditData({...editData, field_of_work: e.target.value})} style={{...iS, fontSize: '13px', padding: '6px 8px'}} />
                        ) : (
                          c.field_of_work || '—'
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', color: '#64748b', fontSize: '14px' }}>
                        {editingId === c.id ? (
                          <input value={editData.location} onChange={e => setEditData({...editData, location: e.target.value})} style={{...iS, fontSize: '13px', padding: '6px 8px'}} />
                        ) : (
                          c.location || '—'
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                        {editingId === c.id ? (
                          <select value={editData.is_approved ? 'approved' : 'pending'} onChange={e => setEditData({...editData, is_approved: e.target.value === 'approved'})} style={{...iS, fontSize: '13px', padding: '6px 8px'}}>
                            <option value="pending">Pending</option>
                            <option value="approved">Approved</option>
                          </select>
                        ) : (
                          <span style={{ display: 'inline-block', fontSize: '12px', fontWeight: 700, background: c.is_approved ? '#dcfce7' : '#fee2e2', color: c.is_approved ? '#16a34a' : '#dc2626', padding: '4px 10px', borderRadius: '6px' }}>
                            {c.is_approved ? '✓ Approved' : 'Pending'}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                        {editingId === c.id ? (
                          <>
                            <button onClick={handleEditSave} style={{ ...bS, background: '#10b981', color: '#fff', fontSize: '12px', padding: '6px 12px', marginRight: '6px' }}>Save</button>
                            <button onClick={() => setEditingId(null)} style={{ ...bS, background: '#e2e8f0', color: '#64748b', fontSize: '12px', padding: '6px 12px' }}>Cancel</button>
                          </>
                        ) : (
                          <>
                            <button onClick={() => handleEditStart(c)} style={{ ...bS, background: '#e0f2fe', color: '#0284c7', fontSize: '12px', padding: '6px 12px', marginRight: '6px' }}>Edit</button>
                            <button onClick={() => handleDelete(c.id)} style={{ ...bS, background: '#fee2e2', color: '#dc2626', fontSize: '12px', padding: '6px 12px' }}>Delete</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748b', fontSize: '14px' }}>
            <div>Showing {companies.length > 0 ? (page - 1) * LIMIT + 1 : 0} to {Math.min(page * LIMIT, total)} of {total}</div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} style={{ ...bS, background: page === 1 ? '#f1f5f9' : '#fff', color: '#64748b', border: '1px solid #e2e8f0', cursor: page === 1 ? 'not-allowed' : 'pointer' }}>← Prev</button>
              <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                  <button key={p} onClick={() => setPage(p)} style={{ ...bS, background: p === page ? '#2563eb' : '#f8fafc', color: p === page ? '#fff' : '#64748b', border: p === page ? 'none' : '1px solid #e2e8f0', width: '32px', height: '32px', padding: 0 }}>
                    {p}
                  </button>
                ))}
              </div>
              <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} style={{ ...bS, background: page === totalPages ? '#f1f5f9' : '#fff', color: '#64748b', border: '1px solid #e2e8f0', cursor: page === totalPages ? 'not-allowed' : 'pointer' }}>Next →</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// =============================================================================
// Students Tab
// =============================================================================
function StudentsTab() {
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [fieldFilter, setFieldFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});

  const LIMIT = 10;

  useEffect(() => { fetchStudents(); }, [page, search, fieldFilter]);

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const [resp, countResp] = await Promise.all([
        adminApi.getAllStudents(page, LIMIT, search || null, fieldFilter || null),
        adminApi.getStudentsCount(search || null, fieldFilter || null)
      ]);
      setStudents(resp.data);
      setTotal(countResp.data.count);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleEditStart = (student) => {
    setEditingId(student.id);
    setEditData({ ...student });
  };

  const handleEditSave = async () => {
    try {
      await adminApi.updateStudent(editingId, { full_name: editData.full_name, field_of_study: editData.field_of_study, graduation_year: editData.graduation_year, contact_email: editData.contact_email });
      setEditingId(null);
      await fetchStudents();
    } catch (e) { alert(e.response?.data?.detail || 'Failed to update'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this student?')) return;
    try {
      await adminApi.deleteStudent(id);
      await fetchStudents();
    } catch (e) { alert('Failed to delete'); }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div>
      <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginBottom: '24px' }}>Students Management</h2>

      <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '16px', marginBottom: '24px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div>
            <label style={lS}>Search by name</label>
            <input placeholder="Filter students..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} style={iS} />
          </div>
          <div>
            <label style={lS}>Field of study</label>
            <input placeholder="Filter by field..." value={fieldFilter} onChange={e => { setFieldFilter(e.target.value); setPage(1); }} style={iS} />
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', color: '#94a3b8', fontSize: '14px', padding: '40px' }}>Loading...</div>
      ) : (
        <>
          <div style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            {students.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No students found</div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700, fontSize: '13px', color: '#475569' }}>Name</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700, fontSize: '13px', color: '#475569' }}>Field of Study</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700, fontSize: '13px', color: '#475569' }}>Graduation Year</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700, fontSize: '13px', color: '#475569' }}>Email</th>
                    <th style={{ padding: '12px 16px', textAlign: 'center', fontWeight: 700, fontSize: '13px', color: '#475569' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map(s => (
                    <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '14px 16px' }}>
                        {editingId === s.id ? (
                          <input value={editData.full_name || ''} onChange={e => setEditData({...editData, full_name: e.target.value})} style={{...iS, fontSize: '13px', padding: '6px 8px'}} />
                        ) : (
                          <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>{s.full_name}</div>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {editingId === s.id ? (
                          <input value={editData.field_of_study || ''} onChange={e => setEditData({...editData, field_of_study: e.target.value})} style={{...iS, fontSize: '13px', padding: '6px 8px'}} />
                        ) : (
                          <span style={{ color: '#64748b', fontSize: '14px' }}>{s.field_of_study || '—'}</span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {editingId === s.id ? (
                          <input type="number" value={editData.graduation_year || ''} onChange={e => setEditData({...editData, graduation_year: e.target.value ? parseInt(e.target.value) : null})} style={{...iS, fontSize: '13px', padding: '6px 8px'}} />
                        ) : (
                          <span style={{ color: '#64748b', fontSize: '14px' }}>{s.graduation_year ? `Class of ${s.graduation_year}` : '—'}</span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {editingId === s.id ? (
                          <input type="email" value={editData.contact_email || ''} onChange={e => setEditData({...editData, contact_email: e.target.value})} style={{...iS, fontSize: '13px', padding: '6px 8px'}} />
                        ) : (
                          <span style={{ color: '#64748b', fontSize: '14px' }}>{s.contact_email || '—'}</span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                        {editingId === s.id ? (
                          <>
                            <button onClick={handleEditSave} style={{ ...bS, background: '#10b981', color: '#fff', fontSize: '12px', padding: '6px 12px', marginRight: '6px' }}>Save</button>
                            <button onClick={() => setEditingId(null)} style={{ ...bS, background: '#e2e8f0', color: '#64748b', fontSize: '12px', padding: '6px 12px' }}>Cancel</button>
                          </>
                        ) : (
                          <>
                            <button onClick={() => handleEditStart(s)} style={{ ...bS, background: '#e0f2fe', color: '#0284c7', fontSize: '12px', padding: '6px 12px', marginRight: '6px' }}>Edit</button>
                            <button onClick={() => handleDelete(s.id)} style={{ ...bS, background: '#fee2e2', color: '#dc2626', fontSize: '12px', padding: '6px 12px' }}>Delete</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#64748b', fontSize: '14px' }}>
            <div>Showing {students.length > 0 ? (page - 1) * LIMIT + 1 : 0} to {Math.min(page * LIMIT, total)} of {total}</div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} style={{ ...bS, background: page === 1 ? '#f1f5f9' : '#fff', color: '#64748b', border: '1px solid #e2e8f0', cursor: page === 1 ? 'not-allowed' : 'pointer' }}>← Prev</button>
              <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                  <button key={p} onClick={() => setPage(p)} style={{ ...bS, background: p === page ? '#2563eb' : '#f8fafc', color: p === page ? '#fff' : '#64748b', border: p === page ? 'none' : '1px solid #e2e8f0', width: '32px', height: '32px', padding: 0 }}>
                    {p}
                  </button>
                ))}
              </div>
              <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} style={{ ...bS, background: page === totalPages ? '#f1f5f9' : '#fff', color: '#64748b', border: '1px solid #e2e8f0', cursor: page === totalPages ? 'not-allowed' : 'pointer' }}>Next →</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// =============================================================================
// Platform Jobs Tab
// =============================================================================
const FIELD_OPTIONS = [
  'software','frontend','backend','fullstack','cybersecurity','networking',
  'data_science','ai','mobile','devops','finance','marketing','design','management','other'
];

const EMPTY_JOB = {
  title: '', company_name: '', company_email: '', type: 'job', field: '',
  description: '', salary_min: '', salary_max: '', currency: 'USD',
  period: 'month', application_url: '', is_open: true
};

function PlatformJobsTab() {
  const [jobs, setJobs]         = useState([]);
  const [page, setPage]         = useState(1);
  const [hasMore, setHasMore]   = useState(true);
  const [loading, setLoading]   = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm]         = useState({ ...EMPTY_JOB });
  const [submitting, setSubmitting] = useState(false);

  const LIMIT = 10;

  useEffect(() => { fetchJobs(1); }, []);

  const fetchJobs = async (p) => {
    setLoading(true);
    try {
      const r = await adminApi.getAllPlatformOpportunities(p, LIMIT);
      if (p === 1) {
        setJobs(r.data);
      } else {
        setJobs(prev => [...prev, ...r.data]);
      }
      setHasMore(r.data.length === LIMIT);
      setPage(p);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.company_name.trim()) {
      alert('Title and company name are required.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        salary_min: form.salary_min !== '' ? parseInt(form.salary_min) : null,
        salary_max: form.salary_max !== '' ? parseInt(form.salary_max) : null,
        field:      form.field || null,
        company_email: form.company_email || null,
        application_url: form.application_url || null,
      };
      await adminApi.postPlatformOpportunity(payload);
      setForm({ ...EMPTY_JOB });
      setShowForm(false);
      await fetchJobs(1);
    } catch (e) { alert(e.response?.data?.detail || 'Failed to post opportunity'); }
    finally { setSubmitting(false); }
  };

  const handleToggle = async (job) => {
    try {
      const updated = await adminApi.togglePlatformOpportunityStatus(job.id, !job.is_open);
      setJobs(prev => prev.map(j => j.id === job.id ? updated.data : j));
    } catch (e) { alert('Failed to update status'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this opportunity?')) return;
    try {
      await adminApi.deletePlatformOpportunity(id);
      setJobs(prev => prev.filter(j => j.id !== id));
    } catch (e) { alert('Failed to delete'); }
  };

  const f = (field, val) => setForm(prev => ({ ...prev, [field]: val }));

  return (
    <div>
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', margin: 0 }}>Platform Jobs</h2>
          <p style={{ color: '#64748b', fontSize: '13px', marginTop: '4px', margin: '4px 0 0' }}>
            Post jobs and internships directly from the admin panel — visible to all students.
          </p>
        </div>
        <button
          onClick={() => { setShowForm(v => !v); setForm({ ...EMPTY_JOB }); }}
          style={{ ...bS, background: showForm ? '#fee2e2' : '#2563eb', color: showForm ? '#ef4444' : '#fff', padding: '10px 18px' }}
        >
          {showForm ? 'Cancel' : '+ Post Opportunity'}
        </button>
      </div>

      {/* ── Post form ── */}
      {showForm && (
        <form onSubmit={handleSubmit} style={{ background: '#f0f9ff', padding: '24px', borderRadius: '12px', border: '1px solid #bfdbfe', marginBottom: '28px' }}>
          <div style={{ fontSize: '14px', fontWeight: 700, color: '#1d4ed8', marginBottom: '18px' }}>New Opportunity</div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={lS}>Job Title *</label>
              <input placeholder="e.g. Backend Engineer Intern" value={form.title} onChange={e => f('title', e.target.value)} style={iS} required />
            </div>
            <div>
              <label style={lS}>Company Name *</label>
              <input placeholder="e.g. TechCorp" value={form.company_name} onChange={e => f('company_name', e.target.value)} style={iS} required />
            </div>
            <div>
              <label style={lS}>Company Email</label>
              <input type="email" placeholder="hr@company.com" value={form.company_email} onChange={e => f('company_email', e.target.value)} style={iS} />
            </div>
            <div>
              <label style={lS}>Type</label>
              <select value={form.type} onChange={e => f('type', e.target.value)} style={iS}>
                <option value="job">Job</option>
                <option value="internship">Internship</option>
              </select>
            </div>
            <div>
              <label style={lS}>Field</label>
              <select value={form.field} onChange={e => f('field', e.target.value)} style={iS}>
                <option value="">— Any field —</option>
                {FIELD_OPTIONS.map(o => <option key={o} value={o}>{o.replace('_', ' ')}</option>)}
              </select>
            </div>
            <div>
              <label style={lS}>Application URL</label>
              <input type="url" placeholder="https://company.com/apply" value={form.application_url} onChange={e => f('application_url', e.target.value)} style={iS} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '14px', marginBottom: '14px' }}>
            <div>
              <label style={lS}>Min Salary</label>
              <input type="number" placeholder="e.g. 3000" value={form.salary_min} onChange={e => f('salary_min', e.target.value)} style={iS} min={0} />
            </div>
            <div>
              <label style={lS}>Max Salary</label>
              <input type="number" placeholder="e.g. 6000" value={form.salary_max} onChange={e => f('salary_max', e.target.value)} style={iS} min={0} />
            </div>
            <div>
              <label style={lS}>Currency</label>
              <select value={form.currency} onChange={e => f('currency', e.target.value)} style={iS}>
                <option>USD</option><option>EUR</option><option>GBP</option><option>TND</option>
              </select>
            </div>
            <div>
              <label style={lS}>Period</label>
              <select value={form.period} onChange={e => f('period', e.target.value)} style={iS}>
                <option value="month">Per month</option>
                <option value="year">Per year</option>
                <option value="hour">Per hour</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom: '14px' }}>
            <label style={lS}>Description</label>
            <textarea
              placeholder="Describe the role, requirements, and responsibilities…"
              value={form.description}
              onChange={e => f('description', e.target.value)}
              style={{ ...iS, height: '100px', resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', cursor: 'pointer', color: '#374151' }}>
              <input type="checkbox" checked={form.is_open} onChange={e => f('is_open', e.target.checked)} />
              Open for applications
            </label>
            <button type="submit" disabled={submitting} style={{ ...bS, background: '#2563eb', color: '#fff', padding: '10px 24px', fontSize: '14px' }}>
              {submitting ? 'Posting…' : 'Post Opportunity'}
            </button>
          </div>
        </form>
      )}

      {/* ── Jobs list ── */}
      {loading && jobs.length === 0 ? (
        <div style={{ textAlign: 'center', color: '#94a3b8', padding: '60px', fontSize: '14px' }}>Loading…</div>
      ) : jobs.length === 0 ? (
        <div style={{ textAlign: 'center', color: '#94a3b8', padding: '60px' }}>
          <div style={{ fontSize: '40px', marginBottom: '12px' }}>💼</div>
          <div style={{ fontWeight: 600, fontSize: '15px' }}>No platform opportunities yet</div>
          <div style={{ fontSize: '13px', marginTop: '4px' }}>Click "+ Post Opportunity" to add the first one.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {jobs.map(job => (
            <div key={job.id} style={{ background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '18px 20px', display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
              {/* Left: info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '4px' }}>
                  <span style={{ fontWeight: 700, fontSize: '15px', color: '#0f172a' }}>{job.title}</span>
                  <span style={{ fontSize: '11px', fontWeight: 700, background: job.type === 'internship' ? '#fef9c3' : '#eff6ff', color: job.type === 'internship' ? '#a16207' : '#1d4ed8', padding: '2px 8px', borderRadius: '8px', textTransform: 'capitalize' }}>
                    {job.type}
                  </span>
                  <span style={{ fontSize: '11px', fontWeight: 700, background: job.is_open ? '#dcfce7' : '#fee2e2', color: job.is_open ? '#16a34a' : '#dc2626', padding: '2px 8px', borderRadius: '8px' }}>
                    {job.is_open ? 'Open' : 'Closed'}
                  </span>
                </div>
                <div style={{ fontSize: '13px', color: '#475569', marginBottom: '6px' }}>
                  {job.company_name}{job.company_email ? ` · ${job.company_email}` : ''}
                  {job.field ? ` · ${job.field.replace('_', ' ')}` : ''}
                </div>
                {(job.salary_min || job.salary_max) && (
                  <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '4px' }}>
                    💰 {job.salary_min ?? '—'} – {job.salary_max ?? '—'} {job.currency}/{job.period}
                  </div>
                )}
                {job.description && job.description !== 'No description' && (
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '6px', lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {job.description}
                  </div>
                )}
                {job.application_url && (
                  <a href={job.application_url} target="_blank" rel="noreferrer" style={{ fontSize: '12px', color: '#2563eb', marginTop: '6px', display: 'inline-block', textDecoration: 'none', fontWeight: 600 }}>
                    Apply link ↗
                  </a>
                )}
              </div>

              {/* Right: actions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flexShrink: 0 }}>
                <button
                  onClick={() => handleToggle(job)}
                  style={{ ...bS, background: job.is_open ? '#fee2e2' : '#dcfce7', color: job.is_open ? '#dc2626' : '#16a34a', fontSize: '12px', padding: '6px 12px' }}
                >
                  {job.is_open ? 'Close' : 'Reopen'}
                </button>
                <button
                  onClick={() => handleDelete(job.id)}
                  style={{ ...bS, background: '#f8fafc', color: '#94a3b8', border: '1px solid #e2e8f0', fontSize: '12px', padding: '6px 12px' }}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}

          {hasMore && (
            <button
              onClick={() => fetchJobs(page + 1)}
              disabled={loading}
              style={{ ...bS, background: '#f8fafc', color: '#64748b', border: '1px solid #e2e8f0', padding: '10px', fontSize: '13px', alignSelf: 'center', marginTop: '8px', minWidth: '140px' }}
            >
              {loading ? 'Loading…' : 'Load more'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// =============================================================================
// Skills Library Tab
// =============================================================================
function SkillsLibraryTab() {
  const [skills, setSkills] = useState([]);
  const [form, setForm]     = useState({ title: '', difficulty: 'Intermediate', estimated_hours: 10 });

  useEffect(() => { adminApi.getSkills().then(r => setSkills(r.data)).catch(console.error); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createSkill({ ...form, estimated_hours: parseInt(form.estimated_hours) });
      setForm({ title: '', difficulty: 'Intermediate', estimated_hours: 10 });
      adminApi.getSkills().then(r => setSkills(r.data));
    } catch (e) { alert('Failed to create skill'); }
  };

  return (
    <div>
      <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#0f172a', marginBottom: '24px' }}>Skills Library</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: '28px' }}>
        <div style={{ background: '#fff', padding: '22px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '18px' }}>Add Skill</h3>
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div><label style={lS}>Skill Title</label><input placeholder="e.g. Python Basics" value={form.title} onChange={e => setForm({...form, title: e.target.value})} style={iS} required /></div>
            <div><label style={lS}>Difficulty</label>
              <select value={form.difficulty} onChange={e => setForm({...form, difficulty: e.target.value})} style={iS}>
                <option>Easy</option><option>Intermediate</option><option>Hard</option>
              </select>
            </div>
            <div><label style={lS}>Estimated Hours</label><input type="number" value={form.estimated_hours} onChange={e => setForm({...form, estimated_hours: e.target.value})} style={iS} min={1} required /></div>
            <button type="submit" style={{ ...bS, background: '#2563eb', color: '#fff' }}>Create Skill</button>
          </form>
        </div>

        <div style={{ background: '#fff', padding: '22px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '18px' }}>Existing Skills</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            {skills.map(sk => (
              <div key={sk.id} style={{ padding: '14px', border: '1px solid #e2e8f0', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>{sk.title}</div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{sk.difficulty} • {sk.estimated_hours}h</div>
                </div>
                <button onClick={async () => { if(window.confirm('Delete?')) { await adminApi.deleteSkill(sk.id); adminApi.getSkills().then(r => setSkills(r.data)); }}} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px' }}>
                  <IconX size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Scraper Tab
// =============================================================================
function ScraperTab() {
  const [loading, setLoading] = useState(false);

  return (
    <div>
      <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#0f172a', marginBottom: '24px' }}>Job Scraper Control</h2>
      <div style={{ background: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', maxWidth: '480px' }}>
        <p style={{ color: '#64748b', marginBottom: '24px', lineHeight: 1.6, fontSize: '14px' }}>
          Manually trigger the web scraper to fetch new platform opportunities. This process runs in the background.
        </p>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={async () => { setLoading(true); try { await adminApi.triggerScrape(); alert('Scraper started!'); } catch { alert('Failed'); } finally { setLoading(false); } }}
            disabled={loading}
            style={{ ...bS, background: '#2563eb', color: '#fff', padding: '11px 22px', fontSize: '15px' }}
          >
            {loading ? 'Starting…' : 'Trigger Scraper'}
          </button>
          <button
            onClick={async () => { try { await adminApi.stopScrape(); alert('Stop signal sent.'); } catch { alert('Failed'); } }}
            style={{ ...bS, background: '#fee2e2', color: '#ef4444', padding: '11px 22px', fontSize: '15px' }}
          >
            Stop Task
          </button>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// Shared styles
// =============================================================================
const iS = {
  width: '100%', padding: '9px 11px', borderRadius: '8px', border: '1px solid #e2e8f0',
  fontSize: '14px', outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box'
};
const lS = { display: 'block', fontSize: '12px', fontWeight: 500, color: '#64748b', marginBottom: '5px' };
const bS = { padding: '8px 14px', borderRadius: '8px', border: 'none', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', transition: 'opacity 0.15s', fontSize: '13px' };
