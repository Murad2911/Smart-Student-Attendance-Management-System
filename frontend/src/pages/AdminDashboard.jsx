// ===================================================
// Admin Dashboard — /admin
// • Stats cards (total students, present, absent, rate)
// • Student enrollment form with drag-and-drop image upload
// • Top students leaderboard
// ===================================================

import { useState, useEffect, useRef, useCallback } from 'react';
import { getStats, registerStudent, registerUser } from '../services/api.js';
import Toast from '../components/Toast.jsx';

// ---- Stat Card Component ----
function StatCard({ icon, label, value, accent, iconBg, loading }) {
  return (
    <div className="stat-card" style={{ '--card-accent': accent }}>
      <div className="stat-icon" style={{ background: iconBg }}>
        <i className={`bi ${icon}`} style={{ color: accent }} />
      </div>
      {loading ? (
        <div className="placeholder-glow">
          <span className="placeholder col-4 rounded" style={{ height: 32, display: 'block', marginBottom: 4 }} />
          <span className="placeholder col-7 rounded" style={{ height: 12, display: 'block' }} />
        </div>
      ) : (
        <>
          <div className="stat-value">{value ?? '—'}</div>
          <div className="stat-label">{label}</div>
        </>
      )}
    </div>
  );
}

// ---- Main Component ----
export default function AdminDashboard() {
  // -- Stats state --
  const [stats, setStats]           = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);

  // -- Form state --
  const [form, setForm]         = useState({ name: '', university_id: '', level: '' });
  const [professorForm, setProfessorForm] = useState({ username: '', password: '', name: '' });
  const [imageFile, setImageFile]   = useState(null);
  const [preview, setPreview]       = useState(null);
  const [dragOver, setDragOver]     = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [creatingProfessor, setCreatingProfessor] = useState(false);
  const [activeTab, setActiveTab] = useState('students');
  const fileInputRef                = useRef(null);

  // -- Toast state --
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  const showToast = (message, type = 'info') =>
    setToast({ show: true, message, type });

  const closeToast = useCallback(() =>
    setToast(t => ({ ...t, show: false })), []);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const res = await getStats();
      setStats(res.data.stats);
    } catch {
      // silently fail stats — don't block the form
    } finally {
      setStatsLoading(false);
    }
  }, []);

  // -- Fetch stats on mount --
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchStats();
  }, [fetchStats]);

  // -- Image handling --
  const handleImage = (file) => {
    if (!file) return;
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) handleImage(file);
  };

  const clearImage = () => {
    setImageFile(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // -- Form submit --
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.university_id || !form.level) {
      showToast('Please fill in all fields.', 'warning');
      return;
    }
    if (!imageFile) {
      showToast('Please upload a face image for the student.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('name',          form.name.trim());
      fd.append('university_id', form.university_id.trim());
      fd.append('level',         form.level);
      fd.append('image',         imageFile);

      const res = await registerStudent(fd);
      if (res.data.success) {
        showToast(
          `✅ Student "${res.data.data?.name}" registered successfully! (ID: ${res.data.data?.university_id})`,
          'success'
        );
        setForm({ name: '', university_id: '', level: '' });
        clearImage();
        fetchStats(); // refresh stats
      } else {
        showToast(res.data.message || 'Registration failed.', 'danger');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Network error — is the Flask server running?';
      showToast(msg, 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProfessorSubmit = async (e) => {
    e.preventDefault();
    if (!professorForm.username || !professorForm.password || !professorForm.name) {
      showToast('Please fill in all professor fields.', 'warning');
      return;
    }

    setCreatingProfessor(true);
    try {
      const res = await registerUser({
        username: professorForm.username.trim(),
        password: professorForm.password,
        name: professorForm.name.trim(),
        role: 'professor'
      });
      if (res.data.success) {
        showToast(`✅ Professor "${res.data.data?.name}" created successfully.`, 'success');
        setProfessorForm({ username: '', password: '', name: '' });
      } else {
        showToast(res.data.message || 'Failed to create professor account.', 'danger');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Network error — is the Flask server running?';
      showToast(msg, 'danger');
    } finally {
      setCreatingProfessor(false);
    }
  };

  const rate = stats?.attendance_rate_today ?? 0;

  return (
    <div className="page-content">
      {/* Toast */}
      <div className="toast-container-custom">
        <Toast
          show={toast.show}
          message={toast.message}
          type={toast.type}
          onClose={closeToast}
        />
      </div>

      {/* Hero Bar */}
      <div className="hero-bar">
        <h1><i className="bi bi-speedometer2 me-2" />Admin Dashboard</h1>
        <p>Manage student enrollment and monitor system statistics</p>
      </div>

      {/* Stats Cards */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-md-3">
          <StatCard
            icon="bi-people-fill"
            label="Total Students"
            value={stats?.total_students}
            accent="var(--primary)"
            iconBg="rgba(26,86,219,.1)"
            loading={statsLoading}
          />
        </div>
        <div className="col-6 col-md-3">
          <StatCard
            icon="bi-person-check-fill"
            label="Present Today"
            value={stats?.present_today}
            accent="var(--success)"
            iconBg="rgba(22,163,74,.1)"
            loading={statsLoading}
          />
        </div>
        <div className="col-6 col-md-3">
          <StatCard
            icon="bi-person-x-fill"
            label="Absent Today"
            value={stats?.absent_today}
            accent="var(--danger)"
            iconBg="rgba(220,38,38,.1)"
            loading={statsLoading}
          />
        </div>
        <div className="col-6 col-md-3">
          <StatCard
            icon="bi-bar-chart-fill"
            label="Attendance Rate"
            value={stats ? `${rate}%` : null}
            accent="var(--warning)"
            iconBg="rgba(217,119,6,.1)"
            loading={statsLoading}
          />
        </div>
      </div>

      {/* Admin Tabs */}
      <div className="d-flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setActiveTab('students')}
          className={`btn ${activeTab === 'students' ? 'btn-primary' : 'btn-outline-primary'}`}
        >
          <i className="bi bi-people me-1" /> Student Management
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={`btn ${activeTab === 'users' ? 'btn-primary' : 'btn-outline-primary'}`}
        >
          <i className="bi bi-person-badge me-1" /> User Management
        </button>
      </div>

      {/* Main Content */}
      <div className="row g-4">
        {/* Left panel */}
        <div className="col-lg-7">
          {activeTab === 'students' ? (
            <div className="section-card">
              <div className="section-card-header">
                <i className="bi bi-person-plus-fill" style={{ color: 'var(--primary)', fontSize: '1.1rem' }} />
                <h5>Register New Student</h5>
              </div>
              <div className="section-card-body">
                <form onSubmit={handleSubmit} id="student-registration-form" noValidate>
                  <div className="row g-3">
                  {/* Name */}
                  <div className="col-12">
                    <label className="form-label" htmlFor="student-name">Full Name</label>
                    <div className="input-group">
                      <span className="input-group-text" style={{ border: '1.5px solid var(--neutral-200)', borderRight: 0, background: 'var(--neutral-50)', borderRadius: '8px 0 0 8px' }}>
                        <i className="bi bi-person" style={{ color: 'var(--neutral-400)' }} />
                      </span>
                      <input
                        id="student-name"
                        type="text"
                        className="form-control"
                        placeholder="e.g. Ahmed Al-Rashidi"
                        value={form.name}
                        onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                        style={{ borderLeft: 0, borderRadius: '0 8px 8px 0' }}
                        required
                      />
                    </div>
                  </div>

                  {/* University ID */}
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="university-id">University ID</label>
                    <div className="input-group">
                      <span className="input-group-text" style={{ border: '1.5px solid var(--neutral-200)', borderRight: 0, background: 'var(--neutral-50)', borderRadius: '8px 0 0 8px' }}>
                        <i className="bi bi-card-text" style={{ color: 'var(--neutral-400)' }} />
                      </span>
                      <input
                        id="university-id"
                        type="text"
                        className="form-control"
                        placeholder="e.g. 20210001"
                        value={form.university_id}
                        onChange={e => setForm(f => ({ ...f, university_id: e.target.value }))}
                        style={{ borderLeft: 0, borderRadius: '0 8px 8px 0' }}
                        required
                      />
                    </div>
                  </div>

                  {/* Level */}
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="student-level">Academic Level</label>
                    <select
                      id="student-level"
                      className="form-select"
                      value={form.level}
                      onChange={e => setForm(f => ({ ...f, level: e.target.value }))}
                      required
                    >
                      <option value="">Select level…</option>
                      <option value="Level 1">Level 1 — First Year</option>
                      <option value="Level 2">Level 2 — Second Year</option>
                      <option value="Level 3">Level 3 — Third Year</option>
                      <option value="Level 4">Level 4 — Fourth Year</option>
                      <option value="Level 5">Level 5 — Fifth Year</option>
                    </select>
                  </div>

                  {/* Image Drop Zone */}
                  <div className="col-12">
                    <label className="form-label">Student Face Image</label>
                    {preview ? (
                      <div className="text-center py-2">
                        <img src={preview} alt="Preview" className="image-preview" />
                        <p style={{ fontSize: '.83rem', color: 'var(--neutral-500)', margin: '0 0 .5rem' }}>
                          <i className="bi bi-image me-1" />{imageFile.name}
                        </p>
                        <button
                          type="button"
                          onClick={clearImage}
                          style={{ background: 'none', border: '1px solid var(--danger)', color: 'var(--danger)', borderRadius: 6, padding: '.3rem .75rem', fontSize: '.82rem', cursor: 'pointer' }}
                        >
                          <i className="bi bi-trash me-1" />Remove
                        </button>
                      </div>
                    ) : (
                      <div
                        className={`drop-zone${dragOver ? ' drag-over' : ''}`}
                        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <div className="drop-icon">📷</div>
                        <p style={{ margin: 0, fontWeight: 500, color: 'var(--neutral-600)', fontSize: '.9rem' }}>
                          Drag & drop a photo here
                        </p>
                        <p style={{ margin: '.25rem 0 0', fontSize: '.8rem', color: 'var(--neutral-400)' }}>
                          or click to browse — PNG, JPG, WEBP
                        </p>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={e => handleImage(e.target.files[0])}
                          style={{ display: 'none' }}
                          id="face-image-input"
                        />
                      </div>
                    )}
                  </div>

                  {/* Submit */}
                  <div className="col-12">
                    <button
                      type="submit"
                      id="register-student-btn"
                      className="btn-primary-custom w-100"
                      disabled={submitting}
                      style={{ justifyContent: 'center', padding: '.8rem' }}
                    >
                      {submitting ? (
                        <>
                          <span className="spinner-border spinner-border-sm spinner-primary" role="status" aria-hidden="true" />
                          Registering…
                        </>
                      ) : (
                        <>
                          <i className="bi bi-person-plus-fill" />
                          Register Student
                        </>
                      )}
                    </button>
                  </div>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <div className="section-card">
              <div className="section-card-header">
                <i className="bi bi-person-badge-fill" style={{ color: 'var(--primary)', fontSize: '1.1rem' }} />
                <h5>Register New Professor</h5>
              </div>
              <div className="section-card-body">
                <form onSubmit={handleProfessorSubmit} id="professor-registration-form" noValidate>
                  <div className="row g-3">
                    <div className="col-12">
                      <label className="form-label" htmlFor="professor-name">Full Name</label>
                      <input
                        id="professor-name"
                        type="text"
                        className="form-control"
                        placeholder="e.g. Dr. Sara Ahmed"
                        value={professorForm.name}
                        onChange={e => setProfessorForm(f => ({ ...f, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" htmlFor="professor-username">Username</label>
                      <input
                        id="professor-username"
                        type="text"
                        className="form-control"
                        placeholder="e.g. s.ahmed"
                        value={professorForm.username}
                        onChange={e => setProfessorForm(f => ({ ...f, username: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" htmlFor="professor-password">Password</label>
                      <input
                        id="professor-password"
                        type="password"
                        className="form-control"
                        placeholder="Create password"
                        value={professorForm.password}
                        onChange={e => setProfessorForm(f => ({ ...f, password: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-12">
                      <button
                        type="submit"
                        className="btn-primary-custom w-100"
                        disabled={creatingProfessor}
                        style={{ justifyContent: 'center', padding: '.8rem' }}
                      >
                        {creatingProfessor ? (
                          <>
                            <span className="spinner-border spinner-border-sm spinner-primary" role="status" aria-hidden="true" />
                            Creating Professor...
                          </>
                        ) : (
                          <>
                            <i className="bi bi-person-plus-fill" />
                            Create Professor Account
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar — Top Students + Quick Info */}
        <div className="col-lg-5">
          {/* Attendance Rate Ring */}
          <div className="section-card mb-4">
            <div className="section-card-header">
              <i className="bi bi-activity" style={{ color: 'var(--success)', fontSize: '1.1rem' }} />
              <h5>Today's Attendance</h5>
              <button
                onClick={fetchStats}
                disabled={statsLoading}
                style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)', fontSize: '.85rem', fontWeight: 500 }}
                title="Refresh stats"
              >
                <i className={`bi bi-arrow-clockwise${statsLoading ? ' spin' : ''}`} />
              </button>
            </div>
            <div className="section-card-body text-center">
              {statsLoading ? (
                <div className="placeholder-glow">
                  <span className="placeholder col-8 rounded" style={{ height: 20, display: 'block', margin: '0 auto .5rem' }} />
                  <span className="placeholder col-5 rounded" style={{ height: 48, display: 'block', margin: '0 auto' }} />
                </div>
              ) : (
                <>
                  {/* Simple progress arc */}
                  <div style={{ position: 'relative', width: 140, height: 140, margin: '0 auto 1rem' }}>
                    <svg viewBox="0 0 140 140" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                      <circle cx="70" cy="70" r="58" fill="none" stroke="var(--neutral-100)" strokeWidth="14" />
                      <circle
                        cx="70" cy="70" r="58"
                        fill="none"
                        stroke={rate >= 75 ? 'var(--success)' : rate >= 50 ? 'var(--warning)' : 'var(--danger)'}
                        strokeWidth="14"
                        strokeDasharray={`${(rate / 100) * 364.4} 364.4`}
                        strokeLinecap="round"
                        style={{ transition: 'stroke-dasharray .8s ease' }}
                      />
                    </svg>
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--neutral-900)', lineHeight: 1 }}>{rate}%</span>
                      <span style={{ fontSize: '.72rem', color: 'var(--neutral-400)', fontWeight: 500, marginTop: 2 }}>Present</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '1.5rem', fontSize: '.85rem' }}>
                    <span><span style={{ color: 'var(--success)', fontWeight: 700 }}>{stats?.present_today ?? 0}</span> Present</span>
                    <span style={{ color: 'var(--neutral-300)' }}>|</span>
                    <span><span style={{ color: 'var(--danger)', fontWeight: 700 }}>{stats?.absent_today ?? 0}</span> Absent</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Top Students */}
          <div className="section-card">
            <div className="section-card-header">
              <i className="bi bi-trophy-fill" style={{ color: 'var(--warning)', fontSize: '1.1rem' }} />
              <h5>Top Students by Attendance</h5>
            </div>
            <div className="section-card-body" style={{ padding: '1rem' }}>
              {statsLoading ? (
                <div className="placeholder-glow d-flex flex-column gap-2">
                  {[1,2,3].map(i => (
                    <span key={i} className="placeholder rounded" style={{ height: 44, display: 'block' }} />
                  ))}
                </div>
              ) : stats?.top_students_by_attendance?.length ? (
                <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {stats.top_students_by_attendance.map((s, idx) => (
                    <li key={s.university_id} style={{
                      display: 'flex', alignItems: 'center', gap: '.75rem',
                      padding: '.6rem .75rem', borderRadius: 8, marginBottom: '.35rem',
                      background: idx === 0 ? 'rgba(217,119,6,.07)' : 'var(--neutral-50)',
                      border: `1px solid ${idx === 0 ? 'rgba(217,119,6,.2)' : 'var(--neutral-100)'}`,
                    }}>
                      <span style={{
                        width: 26, height: 26, borderRadius: '50%', display: 'flex', alignItems: 'center',
                        justifyContent: 'center', fontSize: '.78rem', fontWeight: 700, flexShrink: 0,
                        background: idx === 0 ? 'var(--warning)' : idx === 1 ? 'var(--neutral-300)' : 'var(--neutral-200)',
                        color: idx < 2 ? '#fff' : 'var(--neutral-600)',
                      }}>
                        {idx + 1}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '.87rem', color: 'var(--neutral-800)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {s.name}
                        </div>
                        <div style={{ fontSize: '.75rem', color: 'var(--neutral-400)' }}>{s.university_id}</div>
                      </div>
                      <span className="badge-success" style={{ flexShrink: 0 }}>
                        {s.days_present} days
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--neutral-400)' }}>
                  <i className="bi bi-people" style={{ fontSize: '2rem', display: 'block', marginBottom: '.5rem' }} />
                  <p style={{ margin: 0, fontSize: '.85rem' }}>No attendance data yet</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
