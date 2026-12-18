import React, { useState, useEffect, useCallback } from 'react';
import { getDashboardStatsAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { CardSkeleton, TableSkeleton } from '../../components/common/Skeleton';
import {
  FiUsers, FiUserPlus, FiCalendar, FiDollarSign,
  FiTrendingUp, FiClock, FiCheckCircle, FiAlertTriangle,
  FiActivity, FiBarChart2
} from 'react-icons/fi';
import './Admin.css';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [recentBills, setRecentBills] = useState([]);
  const [specDist, setSpecDist] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  const fetchData = useCallback(async () => {
    try {
      const res = await getDashboardStatsAPI();
      setStats(res.data.stats);
      setRecent(res.data.recentAppointments || []);
      setRecentBills(res.data.recentBills || []);
      setSpecDist(res.data.specDistribution || []);
    } catch (err) {
      addToast('Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <div className="admin-dashboard">
        <h1><img src={require('../../assets/logo.svg').default} alt="Logo" style={{ width: '32px', height: '32px', marginRight: '10px', verticalAlign: 'middle' }} /> Dashboard</h1>
        <CardSkeleton count={6} />
        <div style={{ marginTop: 24 }}><TableSkeleton rows={5} cols={6} /></div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="admin-dashboard">
        <div className="page-title"><h1><img src={require('../../assets/logo.svg').default} alt="Logo" style={{ width: '32px', height: '32px', marginRight: '10px', verticalAlign: 'middle' }} /> Dashboard</h1></div>
        <div className="empty-state"><h3>Unable to load data</h3><p>Please try refreshing the page</p></div>
      </div>
    );
  }

  const cards = [
    { label: 'Total Patients', value: stats.totalPatients, icon: <FiUsers size={24} />, color: '#3182ce', bg: 'var(--stat-blue)' },
    { label: 'Total Doctors', value: stats.totalDoctors, icon: <FiUserPlus size={24} />, color: '#38a169', bg: 'var(--stat-green)' },
    { label: 'Appointments', value: stats.totalAppointments, icon: <FiCalendar size={24} />, color: '#d69e2e', bg: 'var(--stat-yellow)' },
    { label: "Today's Visits", value: stats.todayAppointments, icon: <FiClock size={24} />, color: '#805ad5', bg: 'var(--stat-purple)' },
    { label: 'Revenue (Paid)', value: `₹${(stats.totalRevenue || 0).toLocaleString()}`, icon: <FiTrendingUp size={24} />, color: '#38a169', bg: 'var(--stat-green)' },
    { label: 'Pending Revenue', value: `₹${(stats.pendingRevenueAmount || 0).toLocaleString()}`, icon: <FiDollarSign size={24} />, color: '#e53e3e', bg: 'var(--stat-red)' }
  ];

  const aptStatus = [
    { label: 'Pending', value: stats.pendingAppointments, color: '#ecc94b', icon: <FiClock /> },
    { label: 'Approved', value: stats.approvedAppointments, color: '#4299e1', icon: <FiCheckCircle /> },
    { label: 'Completed', value: stats.completedAppointments, color: '#48bb78', icon: <FiCheckCircle /> },
    { label: 'Cancelled', value: stats.cancelledAppointments, color: '#fc8181', icon: <FiAlertTriangle /> }
  ];

  const maxApt = Math.max(...aptStatus.map(a => a.value), 1);

  return (
    <div className="admin-dashboard">
      <div className="page-title">
        <h1><img src={require('../../assets/logo.svg').default} alt="Logo" style={{ width: '32px', height: '32px', marginRight: '10px', verticalAlign: 'middle' }} /> Dashboard</h1>
        <p>Welcome back! Here's what's happening today.</p>
      </div>

      <div className="stats-grid">
        {cards.map((c, i) => (
          <div className="stat-card" key={i}>
            <div className="stat-icon-box" style={{ background: c.bg, color: c.color }}>
              {c.icon}
            </div>
            <div className="stat-data">
              <p className="stat-value">{c.value}</p>
              <p className="stat-label">{c.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="dashboard-row">
        <div className="dash-card">
          <h3><FiBarChart2 /> Appointment Status</h3>
          <div className="bar-chart">
            {aptStatus.map((a, i) => (
              <div className="bar-row" key={i}>
                <div className="bar-info">
                  <span className="bar-icon" style={{ color: a.color }}>{a.icon}</span>
                  <span className="bar-label">{a.label}</span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${(a.value / maxApt) * 100}%`, background: a.color }} />
                </div>
                <span className="bar-val">{a.value}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="dash-card">
          <h3><FiDollarSign /> Revenue Overview</h3>
          <div className="revenue-grid">
            <div className="rev-item">
              <p className="rev-label">Total Billed</p>
              <p className="rev-value">₹{(stats.totalBilledAmount || 0).toLocaleString()}</p>
            </div>
            <div className="rev-item">
              <p className="rev-label">Collected (Paid)</p>
              <p className="rev-value rev-green">₹{(stats.totalRevenue || 0).toLocaleString()}</p>
            </div>
            <div className="rev-item">
              <p className="rev-label">Pending</p>
              <p className="rev-value rev-orange">₹{(stats.pendingRevenueAmount || 0).toLocaleString()}</p>
            </div>
            <div className="rev-item">
              <p className="rev-label">Paid / Pending Bills</p>
              <p className="rev-value">{stats.paidBills} / {stats.pendingBills}</p>
            </div>
          </div>

          {specDist.length > 0 && (
            <>
              <h4 className="sub-heading">Doctor Specializations</h4>
              <div className="spec-tags">
                {specDist.map((s, i) => (
                  <span key={i} className="spec-tag">{s._id} ({s.count})</span>
                ))}
              </div>
            </>
          )}

          <div className="alerts-box">
            <h4><FiAlertTriangle /> Alerts</h4>
            {stats.pendingAppointments > 0 && (
              <div className="alert-item alert-warn">
                <FiClock /> {stats.pendingAppointments} appointment(s) need approval
              </div>
            )}
            {stats.pendingBills > 0 && (
              <div className="alert-item alert-warn">
                <FiDollarSign /> {stats.pendingBills} bill(s) pending payment (₹{(stats.pendingRevenueAmount || 0).toLocaleString()})
              </div>
            )}
            {stats.pendingAppointments === 0 && stats.pendingBills === 0 && (
              <div className="alert-item alert-ok">
                <FiCheckCircle /> All caught up! No pending items.
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="dash-card full-width">
        <h3><FiCalendar /> Recent Appointments</h3>
        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Patient</th>
                <th>Doctor</th>
                <th>Date</th>
                <th>Time</th>
                <th>Status</th>
                <th>Bill</th>
              </tr>
            </thead>
            <tbody>
              {recent.map(a => (
                <tr key={a._id}>
                  <td>{a.patientId?.userId?.name || '—'}</td>
                  <td>{a.doctorId?.userId?.name || '—'}</td>
                  <td>{new Date(a.date).toLocaleDateString()}</td>
                  <td>{a.time}</td>
                  <td><span className={`status-badge status-${a.status}`}>{a.status}</span></td>
                  <td>{a.billGenerated ? '✅ Yes' : '—'}</td>
                </tr>
              ))}
              {recent.length === 0 && (
                <tr><td colSpan="6" className="no-data">No recent appointments</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {recentBills.length > 0 && (
        <div className="dash-card full-width">
          <h3><FiDollarSign /> Recent Bills</h3>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Patient</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {recentBills.map(b => (
                  <tr key={b._id}>
                    <td><code>{b.invoiceNumber?.slice(0, 20)}</code></td>
                    <td>{b.patientId?.userId?.name || '—'}</td>
                    <td className="amount-cell">₹{(b.finalAmount || b.amount || 0).toLocaleString()}</td>
                    <td><span className={`status-badge status-${b.status}`}>{b.status}</span></td>
                    <td>{new Date(b.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;