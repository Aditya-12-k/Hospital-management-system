import React, { useState, useEffect, useCallback } from 'react';
import { getReportDataAPI, getDashboardStatsAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, TableSkeleton } from '../../components/common/Skeleton';
import { FiFileText, FiDownload, FiPrinter, FiTrendingUp, FiUsers, FiCalendar, FiDollarSign, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import './Reports.css';

const ReportsPage = () => {
  const { addToast } = useToast();
  const [type, setType] = useState('appointments');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [statsLoading, setStatsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasGenerated, setHasGenerated] = useState(false);

  const fetchStats = useCallback(async () => {
    try { const r = await getDashboardStatsAPI(); setStats(r.data.stats); }
    catch { /* silent */ }
    finally { setStatsLoading(false); }
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  const generate = useCallback(async (showToast = true) => {
    setLoading(true);
    try {
      const p = { type, page, limit: 50 };
      if (startDate) p.startDate = startDate;
      if (endDate) p.endDate = endDate;
      const r = await getReportDataAPI(p);
      setData(r.data.data || r.data);
      setTotal(r.data.total || (r.data.data || r.data).length);
      setTotalPages(r.data.pages || 1);
      setHasGenerated(true);
      if (showToast) addToast(`Report generated: ${(r.data.data || r.data).length} records`, 'success');
    } catch { addToast('Failed to generate report', 'error'); }
    finally { setLoading(false); }
  }, [type, page, startDate, endDate, addToast]);

  // Auto-refetch when page changes (only after initial generate)
  useEffect(() => {
    if (hasGenerated) generate(false);
  }, [page]);

  const downloadCSV = () => {
    if (!data.length) { addToast('No data to export', 'warning'); return; }
    let csv = '';
    if (type === 'appointments') {
      csv = 'Patient,Doctor,Date,Time,Status,Reason,Bill\n';
      data.forEach(r => { csv += `"${r.patientId?.userId?.name || ''}","${r.doctorId?.userId?.name || ''}","${new Date(r.date).toLocaleDateString()}","${r.time}","${r.status}","${r.reason || ''}","${r.billGenerated ? 'Yes' : 'No'}"\n`; });
    } else if (type === 'billing' || type === 'revenue') {
      csv = 'Invoice,Patient,Doctor,Amount,Final,Status,Date\n';
      data.forEach(r => { csv += `"${r.invoiceNumber || ''}","${r.patientId?.userId?.name || ''}","${r.doctorId?.userId?.name || ''}","${r.amount}","${r.finalAmount || r.amount}","${r.status}","${new Date(r.createdAt).toLocaleDateString()}"\n`; });
    } else if (type === 'patients') {
      csv = 'Name,Email,Age,Gender,Phone,Blood Group,Address\n';
      data.forEach(r => { csv += `"${r.userId?.name || ''}","${r.userId?.email || ''}","${r.age}","${r.gender}","${r.phone}","${r.bloodGroup || ''}","${r.address || ''}"\n`; });
    } else if (type === 'doctors') {
      csv = 'Name,Email,Specialization,Experience,Fees,Phone,Patients\n';
      data.forEach(r => { csv += `"${r.userId?.name || ''}","${r.userId?.email || ''}","${r.specialization}","${r.experience}","${r.fees}","${r.phone}","${r.totalPatients || 0}"\n`; });
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `HMS_${type}_report_${new Date().toISOString().split('T')[0]}.csv`;
    a.click(); URL.revokeObjectURL(url);
    addToast('CSV downloaded', 'success');
  };

  const renderTable = () => {
    if (data.length === 0) return <p className="text-muted center">No data found. Click "Generate" to load report.</p>;

    if (type === 'appointments') return (
      <table className="data-table"><thead><tr><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Status</th><th>Bill</th></tr></thead>
        <tbody>{data.map((r, i) => <tr key={i}><td>{r.patientId?.userId?.name || '—'}</td><td>{r.doctorId?.userId?.name || '—'}</td><td>{new Date(r.date).toLocaleDateString()}</td><td>{r.time}</td><td><span className={`status-badge status-${r.status}`}>{r.status}</span></td><td>{r.billGenerated ? '✅' : '—'}</td></tr>)}</tbody></table>
    );
    if (type === 'billing' || type === 'revenue') return (
      <table className="data-table"><thead><tr><th>Invoice</th><th>Patient</th><th>Doctor</th><th>Amount</th><th>Final</th><th>Status</th><th>Date</th></tr></thead>
        <tbody>{data.map((r, i) => <tr key={i}><td><code>{r.invoiceNumber?.slice(0, 18)}</code></td><td>{r.patientId?.userId?.name || '—'}</td><td>{r.doctorId?.userId?.name || '—'}</td><td>₹{r.amount}</td><td>₹{r.finalAmount || r.amount}</td><td><span className={`status-badge status-${r.status}`}>{r.status}</span></td><td>{new Date(r.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table>
    );
    if (type === 'patients') return (
      <table className="data-table"><thead><tr><th>Name</th><th>Email</th><th>Age</th><th>Gender</th><th>Phone</th><th>Blood</th></tr></thead>
        <tbody>{data.map((r, i) => <tr key={i}><td>{r.userId?.name || '—'}</td><td>{r.userId?.email || '—'}</td><td>{r.age}</td><td>{r.gender}</td><td>{r.phone}</td><td>{r.bloodGroup || '—'}</td></tr>)}</tbody></table>
    );
    if (type === 'doctors') return (
      <table className="data-table"><thead><tr><th>Name</th><th>Specialization</th><th>Experience</th><th>Fees</th><th>Phone</th><th>Patients</th></tr></thead>
        <tbody>{data.map((r, i) => <tr key={i}><td>{r.userId?.name || '—'}</td><td>{r.specialization}</td><td>{r.experience} yrs</td><td>₹{r.fees}</td><td>{r.phone}</td><td>{r.totalPatients || 0}</td></tr>)}</tbody></table>
    );
    return null;
  };

  return (
    <div className="reports-page">
      <div className="page-title"><h1><FiFileText /> Reports</h1><p>Generate and export hospital reports</p></div>

      {/* Quick Stats */}
      {statsLoading ? <CardSkeleton count={4} /> : stats && (
        <div className="report-stats">
          <div className="rp-stat"><FiUsers className="rp-icon" /><div><p className="rp-val">{stats.totalPatients}</p><p className="rp-label">Patients</p></div></div>
          <div className="rp-stat"><FiCalendar className="rp-icon" /><div><p className="rp-val">{stats.totalAppointments}</p><p className="rp-label">Appointments</p></div></div>
          <div className="rp-stat"><FiDollarSign className="rp-icon" /><div><p className="rp-val">₹{(stats.totalRevenue || 0).toLocaleString()}</p><p className="rp-label">Revenue (Paid)</p></div></div>
          <div className="rp-stat"><FiTrendingUp className="rp-icon" /><div><p className="rp-val">₹{(stats.pendingRevenueAmount || 0).toLocaleString()}</p><p className="rp-label">Pending</p></div></div>
        </div>
      )}

      {/* Controls */}
      <div className="report-controls">
        <div className="ctrl-group">
          <label>Report Type</label>
          <select value={type} onChange={e => { setType(e.target.value); setData([]); setPage(1); }}>
            <option value="appointments">Appointments</option>
            <option value="billing">Billing (All)</option>
            <option value="revenue">Revenue (Paid Only)</option>
            <option value="patients">Patients</option>
            <option value="doctors">Doctors</option>
          </select>
        </div>
        <div className="ctrl-group"><label>Start Date</label><input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} /></div>
        <div className="ctrl-group"><label>End Date</label><input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} /></div>
        <div className="ctrl-actions">
          <button className="btn btn-primary" onClick={generate} disabled={loading}>{loading ? 'Generating...' : '📊 Generate'}</button>
          <button className="btn btn-success" onClick={downloadCSV} disabled={!data.length}><FiDownload /> Export CSV</button>
          <button className="btn btn-secondary" onClick={() => window.print()} disabled={!data.length}><FiPrinter /> Print</button>
        </div>
      </div>

      {/* Report Result */}
      <div className="report-result" id="report-print">
        <div className="report-result-head">
          <h3>{type.charAt(0).toUpperCase() + type.slice(1)} Report</h3>
          <span>{data.length > 0 ? `${total} records` : 'No data'}</span>
        </div>
        {loading ? <TableSkeleton rows={6} cols={6} /> : (
          <div className="table-wrapper">{renderTable()}</div>
        )}

        {totalPages > 1 && (
          <div className="pagination">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}><FiChevronLeft /></button>
            <span>Page {page} of {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}><FiChevronRight /></button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportsPage;