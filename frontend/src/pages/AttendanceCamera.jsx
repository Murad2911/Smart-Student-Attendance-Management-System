// ===================================================
// Attendance Camera — /attendance-camera
// • react-webcam live feed
// • Auto-capture every 3 seconds when active
// • Sends JPEG to /attendance/check
// • Recognition results overlay + session log
// ===================================================

import { useState, useRef, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { checkAttendance, manualAttendance } from '../services/api.js';
import Toast from '../components/Toast.jsx';

const CAPTURE_INTERVAL = 3000;

function b64toFile(dataUrl, filename) {
  const [header, b64] = dataUrl.split(',');
  const mime = header.match(/:(.*?);/)[1];
  const byteStr = atob(b64);
  const arr = new Uint8Array(byteStr.length);
  for (let i = 0; i < byteStr.length; i++) arr[i] = byteStr.charCodeAt(i);
  return new File([arr], filename, { type: mime });
}

export default function AttendanceCamera() {
  const webcamRef   = useRef(null);
  const intervalRef = useRef(null);
  const [active, setActive]         = useState(false);
  const [processing, setProcessing] = useState(false);
  const [banners, setBanners]       = useState([]);
  const [log, setLog]               = useState([]);
  const [stats, setStats]           = useState({ recognized: 0, unrecognized: 0, already: 0 });
  const [cameraReady, setCameraReady] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });
  const [manualUniversityId, setManualUniversityId] = useState('');
  const [manualLoading, setManualLoading] = useState(false);

  const showToast  = (message, type = 'info') => setToast({ show: true, message, type });
  const closeToast = useCallback(() => setToast(t => ({ ...t, show: false })), []);

  const capture = useCallback(async () => {
    if (!webcamRef.current || processing) return;
    const screenshot = webcamRef.current.getScreenshot();
    if (!screenshot) return;
    setProcessing(true);
    try {
      const file = b64toFile(screenshot, `capture_${Date.now()}.jpg`);
      const res  = await checkAttendance(file);
      const { recognized = [], unrecognized_count = 0, faces_detected = 0 } = res.data;
      const now  = new Date().toLocaleTimeString();
      const newBanners = [];
      const newLogs    = [];

      recognized.forEach(s => {
        const type = s.already_recorded ? 'already' : 'present';
        newBanners.push({ id: Date.now() + Math.random(), type, name: s.name, uid: s.university_id });
        newLogs.push({ id: Date.now() + Math.random(), type, name: s.name, uid: s.university_id, time: now });
      });

      setStats(prev => ({
        recognized:   prev.recognized   + recognized.filter(s => !s.already_recorded).length,
        already:      prev.already      + recognized.filter(s => s.already_recorded).length,
        unrecognized: prev.unrecognized + unrecognized_count,
      }));

      if (unrecognized_count > 0)
        newBanners.push({ id: Date.now() + 1, type: 'absent', name: `${unrecognized_count} face(s) not recognized` });
      if (faces_detected === 0)
        newBanners.push({ id: Date.now() + 2, type: 'absent', name: 'No face detected in frame' });

      setBanners(newBanners);
      if (newLogs.length) setLog(prev => [...newLogs.reverse(), ...prev].slice(0, 50));
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Connection error', 'danger');
    } finally {
      setProcessing(false);
    }
  }, [processing]);

  useEffect(() => {
    if (active) {
      intervalRef.current = setInterval(capture, CAPTURE_INTERVAL);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [active, capture]);

  const toggleActive = () => {
    if (!active) { setStats({ recognized: 0, unrecognized: 0, already: 0 }); setLog([]); }
    setActive(a => {
      const next = !a;
      if (!next) {
        setBanners([]);
      }
      return next;
    });
  };

  const bannerStyle = { present: 'present', absent: 'absent', already: 'already' };
  const bannerIcon  = { present: 'bi-check-circle-fill', absent: 'bi-x-circle-fill', already: 'bi-clock-fill' };
  const bannerText  = { present: '✅ Present', absent: '❌ Not Recognized', already: '⏳ Already Recorded' };

  const submitManualAttendance = async () => {
    if (!manualUniversityId.trim()) {
      showToast('Enter a university ID for manual attendance.', 'warning');
      return;
    }

    setManualLoading(true);
    try {
      const res = await manualAttendance(manualUniversityId.trim());
      const now = new Date().toLocaleTimeString();
      const type = res.data.already_recorded ? 'already' : 'present';
      setLog(prev => [
        { id: Date.now() + Math.random(), type, name: `Manual record (${manualUniversityId.trim()})`, uid: manualUniversityId.trim(), time: now },
        ...prev
      ].slice(0, 50));
      if (!res.data.already_recorded) {
        setStats(prev => ({ ...prev, recognized: prev.recognized + 1 }));
      } else {
        setStats(prev => ({ ...prev, already: prev.already + 1 }));
      }
      showToast(res.data.message || 'Manual attendance recorded.', 'success');
      setManualUniversityId('');
    } catch (err) {
      showToast(err.response?.data?.message || 'Manual attendance failed.', 'danger');
    } finally {
      setManualLoading(false);
    }
  };

  return (
    <div className="page-content">
      <div className="toast-container-custom">
        <Toast show={toast.show} message={toast.message} type={toast.type} onClose={closeToast} />
      </div>

      <div className="hero-bar" style={{ background: 'linear-gradient(135deg,#0f172a 0%,#1e3a8a 50%,#0891b2 100%)' }}>
        <h1>
          <i className="bi bi-camera-video-fill me-2" />Attendance Camera
          {active && <span className="ms-3" style={{ fontSize: '.8rem', verticalAlign: 'middle' }}><span className="live-dot me-1" />LIVE</span>}
        </h1>
        <p>AI face recognition — auto-captures every {CAPTURE_INTERVAL / 1000}s when active</p>
      </div>

      <div className="row g-4">
        {/* Camera */}
        <div className="col-lg-8">
          <div className="section-card">
            <div className="section-card-header">
              <i className="bi bi-camera2" style={{ color: 'var(--primary)', fontSize: '1.1rem' }} />
              <h5>Live Camera Feed</h5>
              {processing && (
                <span style={{ marginLeft: 'auto', fontSize: '.8rem', color: 'var(--primary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span className="spinner-border spinner-border-sm spinner-primary me-1" />Analysing…
                </span>
              )}
            </div>
            <div style={{ padding: '1.25rem' }}>
              <div className="webcam-wrapper mb-3">
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  screenshotQuality={0.92}
                  videoConstraints={{ width: 1280, height: 720, facingMode: 'user' }}
                  onUserMedia={() => setCameraReady(true)}
                  onUserMediaError={() => showToast('Camera access denied or unavailable.', 'danger')}
                  style={{ width: '100%', borderRadius: 12 }}
                />
                {banners.length > 0 && (
                  <div className="webcam-overlay">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '.5rem' }}>
                      {banners.map(b => (
                        <div key={b.id} className={`recognition-banner ${bannerStyle[b.type]}`}>
                          <i className={`bi ${bannerIcon[b.type]}`} />
                          {b.type !== 'absent' ? `${bannerText[b.type]} — ${b.name}` : b.name}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  id="toggle-attendance-btn"
                  onClick={toggleActive}
                  disabled={!cameraReady}
                  className="btn-primary-custom"
                  style={{
                    background: active ? 'linear-gradient(135deg,#dc2626,#ef4444)' : 'linear-gradient(135deg,var(--success),#22c55e)',
                    minWidth: 190, justifyContent: 'center',
                  }}
                >
                  <i className={`bi ${active ? 'bi-stop-circle-fill' : 'bi-play-circle-fill'}`} />
                  {active ? 'Stop Attendance' : 'Start Attendance'}
                </button>
                <div style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Manual University ID"
                    value={manualUniversityId}
                    onChange={(e) => setManualUniversityId(e.target.value)}
                    style={{ minWidth: 210 }}
                  />
                  <button
                    type="button"
                    onClick={submitManualAttendance}
                    className="btn-primary-custom"
                    disabled={manualLoading}
                    style={{ background: 'linear-gradient(135deg,#b45309,#d97706)' }}
                  >
                    {manualLoading ? 'Saving...' : 'Manual Attendance'}
                  </button>
                </div>
                {!cameraReady && (
                  <span style={{ fontSize: '.85rem', color: 'var(--neutral-400)' }}>
                    <span className="spinner-border spinner-border-sm me-1" style={{ color: 'var(--neutral-300)' }} />Waiting for camera…
                  </span>
                )}
                {active && (
                  <span style={{ fontSize: '.83rem', color: 'var(--neutral-500)' }}>
                    <i className="bi bi-arrow-repeat me-1" style={{ color: 'var(--primary)' }} />
                    Capturing every {CAPTURE_INTERVAL / 1000}s
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Stats + Log */}
        <div className="col-lg-4">
          <div className="section-card mb-4">
            <div className="section-card-header">
              <i className="bi bi-graph-up" style={{ color: 'var(--primary)', fontSize: '1.1rem' }} /><h5>Session Stats</h5>
            </div>
            <div className="section-card-body">
              {[
                { label: 'Recognized & Recorded', value: stats.recognized,   color: 'var(--success)', icon: 'bi-check-circle' },
                { label: 'Already Recorded',       value: stats.already,      color: 'var(--warning)', icon: 'bi-clock' },
                { label: 'Not Recognized',         value: stats.unrecognized, color: 'var(--danger)',  icon: 'bi-x-circle' },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '.75rem', padding: '.6rem 0', borderBottom: '1px solid var(--neutral-100)' }}>
                  <i className={`bi ${item.icon}`} style={{ color: item.color, fontSize: '1.1rem', width: 20 }} />
                  <span style={{ flex: 1, fontSize: '.87rem', color: 'var(--neutral-600)' }}>{item.label}</span>
                  <span style={{ fontWeight: 700, fontSize: '1.1rem', color: item.color }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="section-card">
            <div className="section-card-header">
              <i className="bi bi-list-check" style={{ color: 'var(--primary)', fontSize: '1.1rem' }} /><h5>Recognition Log</h5>
              {log.length > 0 && (
                <button onClick={() => setLog([])} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--neutral-400)', fontSize: '.82rem' }}>
                  Clear
                </button>
              )}
            </div>
            <div className="section-card-body" style={{ padding: '1rem' }}>
              <div className="recognition-log">
                {log.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--neutral-300)' }}>
                    <i className="bi bi-camera" style={{ fontSize: '2rem', display: 'block', marginBottom: '.5rem' }} />
                    <p style={{ margin: 0, fontSize: '.83rem' }}>Start attendance to begin logging</p>
                  </div>
                ) : log.map(entry => (
                  <div key={entry.id} className="log-item"
                    style={{ background: entry.type === 'present' ? 'var(--success-light)' : entry.type === 'already' ? 'var(--warning-light)' : 'var(--danger-light)' }}>
                    <i className={`bi ${bannerIcon[entry.type]}`}
                      style={{ color: entry.type === 'present' ? 'var(--success)' : entry.type === 'already' ? 'var(--warning)' : 'var(--danger)', flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '.83rem', color: 'var(--neutral-800)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{entry.name}</div>
                      <div style={{ fontSize: '.73rem', color: 'var(--neutral-400)' }}>{entry.uid}</div>
                    </div>
                    <span style={{ fontSize: '.72rem', color: 'var(--neutral-400)', flexShrink: 0, fontFamily: 'monospace' }}>{entry.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
