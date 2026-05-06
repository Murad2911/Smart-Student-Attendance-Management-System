// ===================================================
// Toast — Reusable auto-dismissing notification
// Props: message, type (success|danger|warning|info), show, onClose
// ===================================================

import { useEffect } from 'react';

const ICONS = {
  success: '✅',
  danger:  '❌',
  warning: '⚠️',
  info:    'ℹ️',
};

export default function Toast({ message, type = 'info', show, onClose, duration = 4000 }) {
  useEffect(() => {
    if (!show) return;
    const t = setTimeout(onClose, duration);
    return () => clearTimeout(t);
  }, [show, onClose, duration]);

  if (!show) return null;

  return (
    <div className={`toast-custom ${type}`} role="alert" aria-live="polite">
      <span className="toast-icon">{ICONS[type] ?? 'ℹ️'}</span>
      <span className="toast-msg">{message}</span>
      <button className="toast-close" onClick={onClose} aria-label="Close">✕</button>
    </div>
  );
}
