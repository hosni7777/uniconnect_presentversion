import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { adminApi } from '../api/adminApi';
import { IconBuilding, IconUser, IconBook, IconCpu, IconLogOut, IconCheckCircle, IconX } from '../components/Icons';

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('learning');

  const handleLogout = () => {
    logout();
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: '#f8fafc', fontFamily: 'Inter, sans-serif' }}>
      {/* Sidebar */}
      <div style={{ width: '260px', backgroundColor: '#ffffff', borderRight: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '24px', borderBottom: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '20px', fontWeight: 'bold', color: '#0f172a', margin: 0 }}>Admin Portal</h2>
          <p style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>UniConnect Management</p>
        </div>
        
        <nav style={{ padding: '16px 12px', flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <SidebarItem icon={<IconBook />} label="Learning Path" active={activeTab === 'learning'} onClick={() => setActiveTab('learning')} />
          <SidebarItem icon={<IconBuilding />} label="Companies" active={activeTab === 'companies'} onClick={() => setActiveTab('companies')} />
          <SidebarItem icon={<IconUser />} label="Students" active={activeTab === 'students'} onClick={() => setActiveTab('students')} />
          <SidebarItem icon={<IconCpu />} label="Skills Library" active={activeTab === 'skills'} onClick={() => setActiveTab('skills')} />
          <SidebarItem icon={<IconCpu />} label="Scraper Jobs" active={activeTab === 'scraper'} onClick={() => setActiveTab('scraper')} />
        </nav>

        <div style={{ padding: '16px' }}>
          <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%', padding: '10px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', backgroundColor: '#fff', color: '#64748b', cursor: 'pointer', fontWeight: 500 }}>
            <IconLogOut size={18} /> Logout
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, padding: '32px', overflowY: 'auto' }}>
        {activeTab === 'learning' && <LearningPathTab />}
        {activeTab === 'skills' && <SkillsLibraryTab />}
        {activeTab === 'companies' && <CompaniesTab />}
        {activeTab === 'students' && <StudentsTab />}
        {activeTab === 'scraper' && <ScraperTab />}
      </div>
    </div>
  );
}

function SidebarItem({ icon, label, active, onClick }) {
  return (
    <div 
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', borderRadius: '8px', cursor: 'pointer',
        backgroundColor: active ? '#eff6ff' : 'transparent',
        color: active ? '#2563eb' : '#64748b',
        fontWeight: active ? 600 : 500,
        transition: 'all 0.2s'
      }}
    >
      {icon}
      <span>{label}</span>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Learning Path Tab
// -----------------------------------------------------------------------------
function LearningPathTab() {
  const [nodes, setNodes] = useState([]);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [nodeResources, setNodeResources] = useState([]);
  const [showGuide, setShowGuide] = useState(true);

  const [nodeForm, setNodeForm] = useState({
    label: '', level_name: '', parent_id: '', is_leaf: false,
    node_type: 'choice', description: '', difficulty: 'Beginner', icon: ''
  });
  const [resourceForm, setResourceForm] = useState({
    title: '', url: '', type: 'Article', platform: '', difficulty: 'Beginner'
  });

  useEffect(() => { fetchNodes(); }, []);

  useEffect(() => {
    if (selectedNodeId) fetchNodeResources(selectedNodeId);
    else setNodeResources([]);
  }, [selectedNodeId]);

  const fetchNodes = async () => {
    try { const r = await adminApi.getNodes(); setNodes(r.data); } catch (e) { console.error(e); }
  };
  const fetchNodeResources = async (id) => {
    try { const r = await adminApi.getNodeResources(id); setNodeResources(r.data); } catch (e) { console.error(e); }
  };

  const handleCreateNode = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createNode({ ...nodeForm, parent_id: nodeForm.parent_id ? parseInt(nodeForm.parent_id) : null });
      setNodeForm({ label: '', level_name: '', parent_id: '', is_leaf: false, node_type: 'choice', description: '', difficulty: 'Beginner', icon: '' });
      fetchNodes();
    } catch (e) { alert('Failed to create node'); }
  };

  const handleDeleteNode = async (id) => {
    if (!window.confirm('Delete this node and all its children and resources?')) return;
    try {
      await adminApi.deleteNode(id);
      if (selectedNodeId === id) setSelectedNodeId(null);
      fetchNodes();
    } catch (e) { alert(e.response?.data?.detail || 'Failed to delete'); }
  };

  const handleCreateResource = async (e) => {
    e.preventDefault();
    if (!selectedNodeId) return;
    try {
      await adminApi.createNodeResource({ ...resourceForm, node_id: selectedNodeId });
      setResourceForm({ title: '', url: '', type: 'Article', platform: '', difficulty: 'Beginner' });
      fetchNodeResources(selectedNodeId);
    } catch (e) { alert('Failed to add resource'); }
  };

  const handleDeleteResource = async (id) => {
    try { await adminApi.deleteNodeResource(id); fetchNodeResources(selectedNodeId); }
    catch (e) { alert('Failed'); }
  };

  const DIFF_BADGE = { Beginner: { bg: '#dcfce3', c: '#16a34a' }, Intermediate: { bg: '#fef9c3', c: '#ca8a04' }, Advanced: { bg: '#fee2e2', c: '#dc2626' } };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', margin: 0 }}>Learning Hub Architect</h2>
          <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>Build guided, decision-based learning roadmaps</p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button onClick={async () => {
            if (!window.confirm('Fix missing DB columns/tables?')) return;
            try { await adminApi.fixDb(); alert('Done!'); } catch(e) { alert(e.response?.data?.detail || e.message); }
          }} style={{...btnStyle, background: '#f59e0b', color: 'white'}}>Fix DB Schema</button>
          <button onClick={() => setShowGuide(!showGuide)} style={{...btnStyle, background: '#fff', border: '1px solid #e2e8f0'}}>{showGuide ? 'Hide Guide' : 'Show Guide'}</button>
          <button onClick={async () => {
            if (!window.confirm('Install default curriculum?')) return;
            try { await adminApi.installDefaults(); alert('Installed!'); fetchNodes(); } catch(e) { alert('Already exists or failed.'); }
          }} style={{...btnStyle, background: '#2563eb', color: 'white'}}>Install Defaults</button>
        </div>
      </div>

      {showGuide && (
        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '20px', marginBottom: '28px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <b style={{ color: '#1e40af' }}>How to Build a Guided Roadmap</b>
            <button onClick={() => setShowGuide(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}><IconX size={14}/></button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '16px', marginTop: '12px', fontSize: '13px', color: '#1e40af' }}>
            <div><strong>1. Root Nodes</strong><br/>Create a root node (no parent). This is a Field like "Backend" or "Frontend".</div>
            <div><strong>2. Choice Nodes</strong><br/>Add children with <em>node_type = choice</em>. Students pick one (e.g., Python, JavaScript).</div>
            <div><strong>3. Auto Nodes</strong><br/>Add children with <em>node_type = auto</em> for mandatory content (e.g., "HTTP/REST Basics") — injected automatically.</div>
            <div><strong>4. Resources</strong><br/>Click any node → add resources (Beginner → Intermediate → Advanced). These appear in the student roadmap.</div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        {/* Left: Node tree + form */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '16px', color: '#334155' }}>1. Add a Node</h3>
            <form onSubmit={handleCreateNode} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', gap: '10px' }}>
                <input placeholder="Label (e.g. Python)" value={nodeForm.label} onChange={e => setNodeForm({...nodeForm, label: e.target.value})} style={{...inputStyle, flex: 2}} required />
                <input placeholder="Icon (e.g. text or empty)" value={nodeForm.icon} onChange={e => setNodeForm({...nodeForm, icon: e.target.value})} style={{...inputStyle, flex: 1}} />
              </div>
              <input placeholder="Level Name (e.g. Language / Field)" value={nodeForm.level_name} onChange={e => setNodeForm({...nodeForm, level_name: e.target.value})} style={inputStyle} required />
              <textarea placeholder="Description (shown to students)" value={nodeForm.description} onChange={e => setNodeForm({...nodeForm, description: e.target.value})} style={{...inputStyle, height: '60px'}} />
              <div style={{ display: 'flex', gap: '10px' }}>
                <select value={nodeForm.parent_id} onChange={e => setNodeForm({...nodeForm, parent_id: e.target.value})} style={{...inputStyle, flex: 2}}>
                  <option value="">No Parent (Root)</option>
                  {nodes.filter(n => !n.is_leaf).map(n => <option key={n.id} value={n.id}>{n.icon || ''} {n.label}</option>)}
                </select>
                <select value={nodeForm.difficulty} onChange={e => setNodeForm({...nodeForm, difficulty: e.target.value})} style={{...inputStyle, flex: 1}}>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: '16px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={nodeForm.is_leaf} onChange={e => setNodeForm({...nodeForm, is_leaf: e.target.checked})} style={{ width: '15px', height: '15px' }} />
                  Leaf Node (end of path)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={nodeForm.node_type === 'auto'} onChange={e => setNodeForm({...nodeForm, node_type: e.target.checked ? 'auto' : 'choice'})} style={{ width: '15px', height: '15px' }} />
                  Auto-inject (mandatory)
                </label>
              </div>
              <button type="submit" style={{...btnStyle, background: '#0f172a', color: '#fff'}}>Create Node</button>
            </form>
          </div>

          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', maxHeight: '520px', overflowY: 'auto' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '12px' }}>Node Tree</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {nodes.map(n => {
                const diff = DIFF_BADGE[n.difficulty] || DIFF_BADGE.Beginner;
                return (
                  <div key={n.id} onClick={() => setSelectedNodeId(n.id)}
                    style={{ padding: '12px', border: '1px solid', borderRadius: '10px', cursor: 'pointer', background: selectedNodeId === n.id ? '#eff6ff' : '#fff', borderColor: selectedNodeId === n.id ? '#3b82f6' : '#e2e8f0', transition: 'all 0.15s', paddingLeft: n.parent_id ? '24px' : '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>{n.icon} {n.label}</div>
                        <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>{n.level_name} • ID:{n.id} {n.parent_id ? `• Parent:#${n.parent_id}` : ''}</div>
                      </div>
                      <button onClick={ev => { ev.stopPropagation(); handleDeleteNode(n.id); }} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '2px' }}><IconX size={13}/></button>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '10px', background: n.is_leaf ? '#dcfce3' : '#f1f5f9', color: n.is_leaf ? '#16a34a' : '#64748b', padding: '2px 7px', borderRadius: '4px', fontWeight: 700 }}>{n.is_leaf ? 'LEAF' : 'BRANCH'}</span>
                      <span style={{ fontSize: '10px', background: n.node_type === 'auto' ? '#fef9c3' : '#f0f9ff', color: n.node_type === 'auto' ? '#92400e' : '#0369a1', padding: '2px 7px', borderRadius: '4px', fontWeight: 700 }}>{n.node_type === 'auto' ? 'AUTO' : 'CHOICE'}</span>
                      <span style={{ fontSize: '10px', background: diff.bg, color: diff.c, padding: '2px 7px', borderRadius: '4px', fontWeight: 700 }}>{n.difficulty}</span>
                    </div>
                    {n.description && <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px', fontStyle: 'italic' }}>{n.description}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Resources for selected node */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', opacity: selectedNodeId ? 1 : 0.5, pointerEvents: selectedNodeId ? 'auto' : 'none' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '4px', color: '#334155' }}>2. Add Resource to Node</h3>
            {selectedNodeId && <p style={{ fontSize: '12px', color: '#3b82f6', marginBottom: '14px' }}>→ Node #{selectedNodeId}: {nodes.find(n => n.id === selectedNodeId)?.label}</p>}
            <form onSubmit={handleCreateResource} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <input placeholder="Resource Title (e.g. Python Crash Course)" value={resourceForm.title} onChange={e => setResourceForm({...resourceForm, title: e.target.value})} style={inputStyle} required />
              <input type="url" placeholder="https://..." value={resourceForm.url} onChange={e => setResourceForm({...resourceForm, url: e.target.value})} style={inputStyle} required />
              <div style={{ display: 'flex', gap: '10px' }}>
                <select value={resourceForm.type} onChange={e => setResourceForm({...resourceForm, type: e.target.value})} style={{...inputStyle, flex: 1}}>
                  <option value="Article">Article</option>
                  <option value="Video">Video</option>
                  <option value="Course">Course</option>
                  <option value="Documentation">Documentation</option>
                </select>
                <select value={resourceForm.difficulty} onChange={e => setResourceForm({...resourceForm, difficulty: e.target.value})} style={{...inputStyle, flex: 1}}>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <input placeholder="Platform (e.g. YouTube, freeCodeCamp)" value={resourceForm.platform} onChange={e => setResourceForm({...resourceForm, platform: e.target.value})} style={inputStyle} />
              <button type="submit" style={{...btnStyle, background: '#10b981', color: '#fff'}}>Attach Resource</button>
            </form>
          </div>

          <div style={{ background: '#fff', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', flex: 1, maxHeight: '520px', overflowY: 'auto' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', marginBottom: '12px' }}>
              {selectedNodeId ? `Resources for Node #${selectedNodeId}` : 'Select a node to view resources'}
            </div>
            {['Beginner', 'Intermediate', 'Advanced'].map(diff => {
              const group = nodeResources.filter(r => r.difficulty === diff);
              if (group.length === 0) return null;
              const dc = DIFF_BADGE[diff];
              return (
                <div key={diff} style={{ marginBottom: '20px' }}>
                  <div style={{ fontSize: '11px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', display: 'inline-block', background: dc.bg, color: dc.c, marginBottom: '10px' }}>{diff}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {group.map(r => (
                      <div key={r.id} style={{ padding: '10px 14px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '13px', color: '#1e293b' }}>{r.title}</div>
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>{r.type} {r.platform && `• ${r.platform}`}</div>
                          <a href={r.url} target="_blank" rel="noreferrer" style={{ fontSize: '11px', color: '#3b82f6', fontWeight: 600, textDecoration: 'none' }}>Open ↗</a>
                        </div>
                        <button onClick={() => handleDeleteResource(r.id)} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}><IconX size={14}/></button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {nodeResources.length === 0 && selectedNodeId && (
              <div style={{ textAlign: 'center', color: '#94a3b8', padding: '24px' }}>No resources yet. Add one above.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}


// -----------------------------------------------------------------------------
// Companies Tab
// -----------------------------------------------------------------------------
function CompaniesTab() {
  const [pending, setPending] = useState([]);
  const [all, setAll] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const p = await adminApi.getPendingCompanies();
      setPending(p.data);
      const a = await adminApi.getAllCompanies(1, 50);
      setAll(a.data);
    } catch (e) { console.error(e); }
  };

  const handleApprove = async (id) => {
    await adminApi.approveCompany(id);
    fetchData();
  };

  const handleReject = async (id) => {
    await adminApi.rejectCompany(id);
    fetchData();
  };

  return (
    <div>
      <h2 style={{ fontSize: '24px', fontWeight: 600, color: '#0f172a', marginBottom: '24px' }}>Company Approvals</h2>
      
      <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>Pending Approvals ({pending.length})</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '40px' }}>
        {pending.length === 0 ? <p style={{color: '#64748b'}}>No pending companies.</p> : null}
        {pending.map(c => (
          <div key={c.id} style={{ padding: '20px', background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '18px', fontWeight: 600 }}>{c.company_name}</div>
              <div style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>{c.field_of_work} • {c.location} • {c.contact_email}</div>
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <button onClick={() => handleReject(c.id)} style={{...btnStyle, background: '#fee2e2', color: '#ef4444'}}>Reject</button>
              <button onClick={() => handleApprove(c.id)} style={{...btnStyle, background: '#dcfce3', color: '#16a34a'}}>Approve</button>
            </div>
          </div>
        ))}
      </div>

      <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '16px' }}>All Companies</h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        {all.map(c => (
          <div key={c.id} style={{ padding: '16px', background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 600 }}>{c.company_name}</span>
              {c.is_approved ? <span style={{ color: '#16a34a', fontSize: '12px', fontWeight: 600 }}>Approved</span> : <span style={{ color: '#ef4444', fontSize: '12px', fontWeight: 600 }}>Pending</span>}
            </div>
            <div style={{ color: '#64748b', fontSize: '13px', marginTop: '4px' }}>{c.field_of_work}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Students Tab
// -----------------------------------------------------------------------------
function StudentsTab() {
  const [students, setStudents] = useState([]);

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const res = await adminApi.getAllStudents(1, 100);
        setStudents(res.data);
      } catch (e) { console.error(e); }
    };
    fetchStudents();
  }, []);

  return (
    <div>
      <h2 style={{ fontSize: '24px', fontWeight: 600, color: '#0f172a', marginBottom: '24px' }}>Students Directory</h2>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '16px' }}>
        {students.map(s => (
          <div key={s.id} style={{ padding: '20px', background: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '16px', fontWeight: 600 }}>{s.full_name}</div>
            <div style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>{s.field_of_study || 'N/A'} • Class of {s.graduation_year || 'N/A'}</div>
            <div style={{ color: '#64748b', fontSize: '13px', marginTop: '8px' }}>{s.contact_email}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Skills Library Tab
// -----------------------------------------------------------------------------
function SkillsLibraryTab() {
  const [skills, setSkills] = useState([]);
  const [form, setForm] = useState({ title: '', difficulty: 'Intermediate', estimated_hours: 10 });

  useEffect(() => {
    fetchSkills();
  }, []);

  const fetchSkills = async () => {
    try {
      const res = await adminApi.getSkills();
      setSkills(res.data);
    } catch (e) { console.error(e); }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await adminApi.createSkill({ ...form, estimated_hours: parseInt(form.estimated_hours) });
      setForm({ title: '', difficulty: 'Intermediate', estimated_hours: 10 });
      fetchSkills();
    } catch (e) { alert("Failed to create skill"); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this skill?")) return;
    try {
      await adminApi.deleteSkill(id);
      fetchSkills();
    } catch (e) { alert("Failed"); }
  };

  return (
    <div>
      <h2 style={{ fontSize: '24px', fontWeight: 600, color: '#0f172a', marginBottom: '24px' }}>Skills Library</h2>
      
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '32px' }}>
        {/* Form */}
        <div style={{ background: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '20px' }}>Add New Skill</h3>
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={labelStyle}>Skill Title</label>
              <input placeholder="e.g. Python Basics" value={form.title} onChange={e=>setForm({...form, title: e.target.value})} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Difficulty Level</label>
              <select value={form.difficulty} onChange={e=>setForm({...form, difficulty: e.target.value})} style={inputStyle}>
                <option value="Easy">Easy</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>Estimated Hours to Learn</label>
              <input type="number" value={form.estimated_hours} onChange={e=>setForm({...form, estimated_hours: e.target.value})} style={inputStyle} required />
            </div>
            <button type="submit" style={{...btnStyle, background: '#2563eb', color: '#fff'}}>Create Skill</button>
          </form>
        </div>

        {/* List */}
        <div style={{ background: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
          <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '20px' }}>Existing Skills</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            {skills.map(sk => (
              <div key={sk.id} style={{ padding: '16px', border: '1px solid #e2e8f0', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{sk.title}</div>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>{sk.difficulty} • {sk.estimated_hours} hours</div>
                </div>
                <IconX size={18} color="#ef4444" style={{cursor: 'pointer'}} onClick={() => handleDelete(sk.id)} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Scraper Tab
// -----------------------------------------------------------------------------
function ScraperTab() {
  const [loading, setLoading] = useState(false);

  const handleTrigger = async () => {
    setLoading(true);
    try {
      await adminApi.triggerScrape();
      alert("Scraper started successfully in background!");
    } catch (e) {
      alert("Failed to start scraper");
    } finally {
      setLoading(false);
    }
  };

  const handleStop = async () => {
    try {
      await adminApi.stopScrape();
      alert("Scraper stop signaled.");
    } catch (e) {
      alert("Failed to stop scraper");
    }
  };

  return (
    <div>
      <h2 style={{ fontSize: '24px', fontWeight: 600, color: '#0f172a', marginBottom: '24px' }}>Job Scraper Control</h2>
      <div style={{ background: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', maxWidth: '500px' }}>
        <p style={{ color: '#64748b', marginBottom: '24px', lineHeight: '1.5' }}>
          Manually trigger the web scraper to fetch new platform opportunities. This process runs in the background.
        </p>
        <div style={{ display: 'flex', gap: '16px' }}>
          <button onClick={handleTrigger} disabled={loading} style={{...btnStyle, background: '#2563eb', color: '#fff', padding: '12px 24px', fontSize: '16px'}}>
            {loading ? 'Starting...' : 'Trigger Scraper Now'}
          </button>
          <button onClick={handleStop} style={{...btnStyle, background: '#fee2e2', color: '#ef4444', padding: '12px 24px', fontSize: '16px'}}>
            Stop Running Task
          </button>
        </div>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Shared Styles
// -----------------------------------------------------------------------------
const inputStyle = {
  width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '14px',
  outline: 'none', transition: 'border-color 0.2s', fontFamily: 'inherit'
};

const labelStyle = {
  display: 'block', fontSize: '13px', fontWeight: 500, color: '#64748b', marginBottom: '6px'
};

const btnStyle = {
  padding: '10px 16px', borderRadius: '8px', border: 'none', background: '#f1f5f9', color: '#0f172a',
  fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s', fontFamily: 'inherit'
};
