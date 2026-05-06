// ===================================================
// Instructor Portal — /instructor
// • Daily attendance summary
// • Data table with absence highlighting (>20%)
// • Manual override options
// ===================================================

import { useState, useEffect, useCallback } from 'react';
import { getReports } from '../services/api.js';
import Toast from '../components/Toast.jsx';

// Absence threshold percentage for warning
const ABSENCE_THRESHOLD = 20;
export default function InstructorPortal() {
  const [stats, setStats] = useState(null);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [dateFilter, setDateFilter] = useState(new Date().toISOString().split('T')[0]);
  const [searchId, setSearchId] = useState('');

  const [toast, setToast] = useState({ show: false, message: '', type: 'info' });

  const showToast = (message, type = 'info') => setToast({ show: true, message, type });
  const closeToast = useCallback(() => setToast(t => ({ ...t, show: false })), []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const reportsRes = await getReports({ page, per_page: 15, date: dateFilter, university_id: searchId });
      if (reportsRes.data.success) {
        setRecords(reportsRes.data.data);
        setTotalPages(reportsRes.data.pagination.total_pages);
        setStats({
          total_students: '-',
          total_attendance_records: reportsRes.data.pagination.total_records
        });
      }
    } catch {
      showToast('Error fetching data from server.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [page, dateFilter, searchId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, [fetchData]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1); // Reset to page 1 on search
    fetchData();
  };

  const clearFilters = () => {
    setDateFilter('');
    setSearchId('');
    setPage(1);
  };

  const exportCSV = () => {
    if (records.length === 0) {
      showToast('No data to export', 'warning');
      return;
    }
    const headers = ['University ID', 'Date', 'Time', 'Method'];
    const csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n"
      + records.map(r => `${r.university_id},${r.date},${r.time},${r.method || 'Auto'}`).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `attendance_report_${dateFilter || 'all'}.xls`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Excel-compatible report exported successfully', 'success');
  };

  const uniqueDates = Array.from(new Set(records.map((r) => r.date).filter(Boolean)));
  const totalDays = uniqueDates.length || 1;
  const attendanceDaysByStudent = records.reduce((acc, record) => {
    if (!record?.university_id || !record?.date) return acc;
    if (!acc[record.university_id]) acc[record.university_id] = new Set();
    acc[record.university_id].add(record.date);
    return acc;
  }, {});

  return (
    <div className="page-content">
      <div className="toast-container-custom">
        <Toast show={toast.show} message={toast.message} type={toast.type} onClose={closeToast} />
      </div>

      <div className="hero-bar" style={{ background: 'linear-gradient(135deg, #1e293b 0%, #334155 50%, #475569 100%)' }}>
        <div className="d-flex justify-content-between align-items-center">
          <div>
            <h1><i className="bi bi-file-earmark-bar-graph me-2" />Instructor Portal</h1>
            <p>Generate reports, track attendance, and manage student records</p>
          </div>
          <button className="btn-primary-custom" onClick={exportCSV} style={{ background: '#0f172a' }}>
            <i className="bi bi-download" /> Export Excel
          </button>
        </div>
      </div>

      <div className="row g-4">
        {/* Filters Sidebar */}
        <div className="col-lg-3">
          <div className="section-card mb-4">
            <div className="section-card-header">
              <i className="bi bi-funnel-fill" style={{ color: 'var(--primary)' }} />
              <h5>Filters</h5>
            </div>
            <div className="section-card-body">
              <form onSubmit={handleSearch}>
                <div className="mb-3">
                  <label className="form-label">Date</label>
                  <input 
                    type="date" 
                    className="form-control" 
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label">University ID</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="Search ID..."
                    value={searchId}
                    onChange={(e) => setSearchId(e.target.value)}
                  />
                </div>
                <div className="d-flex gap-2">
                  <button type="submit" className="btn-primary-custom w-100" style={{ padding: '.5rem' }}>Search</button>
                  <button type="button" onClick={clearFilters} className="btn-primary-custom w-100" style={{ padding: '.5rem', background: 'var(--neutral-500)' }}>Clear</button>
                </div>
              </form>
            </div>
          </div>

          <div className="section-card">
            <div className="section-card-header">
              <i className="bi bi-info-circle-fill" style={{ color: 'var(--info)' }} />
              <h5>Quick Stats</h5>
            </div>
            <div className="section-card-body">
               {stats ? (
                  <div className="d-flex flex-column gap-3">
                    <div className="d-flex justify-content-between align-items-center">
                      <span style={{ fontSize: '.85rem', color: 'var(--neutral-600)' }}>Total Students</span>
                      <span className="badge-primary">{stats.total_students}</span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center">
                      <span style={{ fontSize: '.85rem', color: 'var(--neutral-600)' }}>Total Records</span>
                      <span className="badge-info">{stats.total_attendance_records}</span>
                    </div>
                  </div>
               ) : (
                  <div className="placeholder-glow">
                    <span className="placeholder col-12 rounded" style={{ height: 20, marginBottom: 10 }}></span>
                    <span className="placeholder col-12 rounded" style={{ height: 20 }}></span>
                  </div>
               )}
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="col-lg-9">
          <div className="section-card">
            <div className="section-card-header">
              <i className="bi bi-table" style={{ color: 'var(--primary)' }} />
              <h5>Attendance Records</h5>
              {loading && <span className="spinner-border spinner-border-sm ms-3" style={{ color: 'var(--primary)' }}></span>}
            </div>
            <div className="table-responsive">
              <table className="table-custom">
                <thead>
                  <tr>
                    <th>Student ID</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Method</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {records.length > 0 ? (
                    records.map((r, i) => {
                      const presentDays = attendanceDaysByStudent[r.university_id]?.size || 0;
                      const absenceDays = Math.max(totalDays - presentDays, 0);
                      const absencePercent = (absenceDays / totalDays) * 100;
                      const isWarning = absencePercent >= ABSENCE_THRESHOLD;

                      return (
                        <tr key={r._id || i} className={isWarning ? 'row-danger' : ''}>
                          <td style={{ fontWeight: 500 }}>{r.university_id}</td>
                          <td>{r.date}</td>
                          <td>{r.time || new Date(r.timestamp).toLocaleTimeString()}</td>
                          <td>
                             <span className={r.method === 'manual' ? 'badge-warning' : 'badge-primary'}>
                                {r.method === 'manual' ? 'Manual' : 'Auto AI'}
                             </span>
                          </td>
                          <td>
                            {isWarning ? (
                              <span style={{ color: 'var(--danger)', fontWeight: 700 }} title="Absence exceeds 20% limit">
                                {absencePercent.toFixed(1)}%
                              </span>
                            ) : (
                              <span className="badge-success">{absencePercent.toFixed(1)}%</span>
                            )}
                          </td>
                          <td>
                            <button className="btn btn-sm btn-outline-secondary" style={{ fontSize: '.75rem', padding: '.2rem .5rem' }}>
                              <i className="bi bi-pencil" /> Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="6" className="text-center py-4" style={{ color: 'var(--neutral-500)' }}>
                        {!loading && 'No attendance records found for the selected criteria.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            
            {/* Pagination */}
            {totalPages > 1 && (
              <div className="d-flex justify-content-center align-items-center gap-3 p-3 border-top" style={{ borderColor: 'var(--neutral-100)' }}>
                <button 
                  className="btn btn-sm btn-outline-secondary" 
                  disabled={page <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                >
                  <i className="bi bi-chevron-left" /> Prev
                </button>
                <span style={{ fontSize: '.85rem', fontWeight: 500, color: 'var(--neutral-700)' }}>
                  Page {page} of {totalPages}
                </span>
                <button 
                  className="btn btn-sm btn-outline-secondary" 
                  disabled={page >= totalPages}
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                >
                  Next <i className="bi bi-chevron-right" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
