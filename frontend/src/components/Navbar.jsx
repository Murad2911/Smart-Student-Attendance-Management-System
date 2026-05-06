// ===================================================
// Navbar — Top navigation with Professional Blue theme
// Uses react-router NavLink for active-state highlighting
// ===================================================

import { NavLink } from 'react-router-dom';
import { useState } from 'react';
import { clearSession, getCurrentUser } from '../services/auth.js';

const NAV_LINKS_BY_ROLE = {
  admin: [
    { to: '/admin/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
    { to: '/admin/students', label: 'Student Management', icon: 'bi-people' },
    { to: '/admin/reports', label: 'All Reports', icon: 'bi-file-earmark-bar-graph' },
  ],
  professor: [
    { to: '/professor/attendance', label: 'Attendance Session', icon: 'bi-camera-video' },
    { to: '/professor/reports', label: 'Excel Reports', icon: 'bi-file-earmark-spreadsheet' },
  ],
};

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const user = getCurrentUser();
  const navLinks = NAV_LINKS_BY_ROLE[user?.role] || [];

  const handleLogout = () => {
    clearSession();
    window.location.href = '/login';
  };

  return (
    <nav
      id="main-navbar"
      style={{
        background: 'linear-gradient(90deg, #0f172a 0%, #1e3a8a 60%, #1a56db 100%)',
        boxShadow: '0 2px 12px rgba(0,0,0,.25)',
        position: 'sticky',
        top: 0,
        zIndex: 1000,
      }}
    >
      <div style={{ maxWidth: 1400, margin: '0 auto', padding: '0 1.5rem', display: 'flex', alignItems: 'center', height: 62 }}>
        {/* Brand */}
        <NavLink to="/" className="navbar-brand-custom" style={{ marginRight: 'auto', textDecoration: 'none' }}>
          <span style={{ fontSize: '1.4rem' }}>🎓</span>
          <span>Smart Attendance</span>
        </NavLink>

        {/* Desktop Links */}
        <div className="d-none d-md-flex" style={{ gap: '.25rem' }}>
          {navLinks.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              id={`nav-${to.replace('/', '').replace('-', '_')}`}
              className={({ isActive }) => `nav-link-custom${isActive ? ' active' : ''}`}
            >
              <i className={`bi ${icon}`} />
              {label}
            </NavLink>
          ))}
          <button type="button" onClick={handleLogout} className="nav-link-custom nav-btn-clean">
            <i className="bi bi-box-arrow-right" />
            Logout
          </button>
        </div>

        {/* Mobile Toggle */}
        <button
          className="d-md-none"
          onClick={() => setOpen(o => !o)}
          style={{ background: 'none', border: 'none', color: '#fff', fontSize: '1.5rem', cursor: 'pointer', padding: '.25rem' }}
          aria-label="Toggle navigation"
        >
          <i className={`bi ${open ? 'bi-x-lg' : 'bi-list'}`} />
        </button>
      </div>

      {/* Mobile Dropdown */}
      {open && (
        <div
          style={{
            background: '#1e293b',
            borderTop: '1px solid rgba(255,255,255,.08)',
            padding: '.5rem 1.5rem 1rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '.25rem',
          }}
        >
          {navLinks.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className={({ isActive }) => `nav-link-custom${isActive ? ' active' : ''}`}
            >
              <i className={`bi ${icon}`} />
              {label}
            </NavLink>
          ))}
          <button type="button" onClick={handleLogout} className="nav-link-custom nav-btn-clean">
            <i className="bi bi-box-arrow-right" />
            Logout
          </button>
        </div>
      )}
    </nav>
  );
}
