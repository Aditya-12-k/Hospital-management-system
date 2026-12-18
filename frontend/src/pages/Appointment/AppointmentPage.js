import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  getAllAppointmentsAPI, createAppointmentAPI, updateAppointmentAPI,
  deleteAppointmentAPI, rescheduleAppointmentAPI, getAllDoctorsAPI,
  getAvailableSlotsAPI
} from '../../services/api';
import Modal from '../../components/common/Modal';
import { CardSkeleton } from '../../components/common/Skeleton';
import {
  FiPlus, FiCalendar, FiCheck, FiX, FiTrash2, FiClock,
  FiRefreshCw, FiChevronLeft, FiChevronRight
} from 'react-icons/fi';
import './Appointment.css';

const AppointmentPage = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [apts, setApts] = useState([]);
  const [allApts, setAllApts] = useState([]); // Separate state for calendar (unfiltered for current user)
  const [doctors, setDoctors] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [rescheduleApt, setRescheduleApt] = useState(null);
  const [availableSlots, setAvailableSlots] = useState([]);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [slotsLoading, setSlotsLoading] = useState(false);

  // Calendar state
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calYear, setCalYear] = useState(new Date().getFullYear());

  const [formData, setFormData] = useState({ doctorId: '', date: '', time: '', reason: '', notes: '' });
  const [rescheduleData, setRescheduleData] = useState({ date: '', time: '', doctorId: '' });

  // Fetch filtered appointments for the list
  const fetchApts = useCallback(async () => {
    setLoading(true);
    try {
      const p = { page, limit: 20 };
      if (filterStatus) p.status = filterStatus;
      if (filterDate) p.date = filterDate;
      const res = await getAllAppointmentsAPI(p);
      const list = res.data.appointments || res.data;
      setApts(Array.isArray(list) ? list : []);
      setTotal(res.data.total || list.length);
      setTotalPages(res.data.pages || 1);
    } catch {
      addToast('Failed to load appointments', 'error');
      setApts([]);
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterDate, page, addToast]);

  // Fetch ALL appointments (no filter) for calendar display
  const fetchAllAptsForCalendar = useCallback(async () => {
    try {
      const res = await getAllAppointmentsAPI({ limit: 500 });
      const list = res.data.appointments || res.data;
      setAllApts(Array.isArray(list) ? list : []);
    } catch {
      setAllApts([]);
    }
  }, []);

  const fetchDocs = useCallback(async () => {
    try {
      const res = await getAllDoctorsAPI({});
      const allDocs = res.data.doctors || res.data;
      setDoctors(Array.isArray(allDocs) ? allDocs.filter(d => d.isAvailable) : []);
    } catch {
      setDoctors([]);
    }
  }, []);

  useEffect(() => {
    fetchApts();
    fetchAllAptsForCalendar();
    fetchDocs();
  }, [fetchApts, fetchAllAptsForCalendar, fetchDocs]);

  const handleChange = e => setFormData({ ...formData, [e.target.name]: e.target.value });

  // Fetch available slots when doctor and date selected
  const fetchSlots = async (doctorId, date) => {
    if (!doctorId || !date) { setAvailableSlots([]); return; }
    setSlotsLoading(true);
    try {
      const res = await getAvailableSlotsAPI({ doctorId, date });
      setAvailableSlots(res.data.slots || []);
      if (res.data.slots?.length === 0 && res.data.message) {
        addToast(res.data.message, 'info');
      }
    } catch {
      setAvailableSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  };

  const handleDoctorChange = e => {
    const doctorId = e.target.value;
    setFormData({ ...formData, doctorId, time: '' });
    fetchSlots(doctorId, formData.date);
  };

  const handleDateChange = e => {
    const date = e.target.value;
    setFormData({ ...formData, date, time: '' });
    fetchSlots(formData.doctorId, date);
  };

  const handleBook = async e => {
    e.preventDefault();
    if (!formData.time) {
      addToast('Please select a time slot', 'warning');
      return;
    }
    try {
      await createAppointmentAPI(formData);
      addToast('Appointment booked successfully! 🎉', 'success');
      setShowModal(false);
      setFormData({ doctorId: '', date: '', time: '', reason: '', notes: '' });
      setAvailableSlots([]);
      fetchApts();
      fetchAllAptsForCalendar();
    } catch (err) {
      addToast(
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.message ||
        'Booking failed',
        'error'
      );
    }
  };

  const handleStatus = async (id, status) => {
    try {
      await updateAppointmentAPI(id, { status });
      const msg = status === 'completed'
        ? 'Completed — Bill auto-generated! 💰'
        : `Appointment ${status}`;
      addToast(msg, 'success');
      fetchApts();
      fetchAllAptsForCalendar();
    } catch (err) {
      addToast(err.response?.data?.message || 'Update failed', 'error');
    }
  };

  const openReschedule = apt => {
    setRescheduleApt(apt);
    setRescheduleData({
      date: '',
      time: '',
      doctorId: apt.doctorId?._id || apt.doctorId
    });
    setAvailableSlots([]);
    setShowRescheduleModal(true);
  };

  const handleReschedule = async e => {
    e.preventDefault();
    if (!rescheduleData.time) {
      addToast('Please select a time slot', 'warning');
      return;
    }
    try {
      await rescheduleAppointmentAPI(rescheduleApt._id, {
        date: rescheduleData.date,
        time: rescheduleData.time
      });
      addToast('Appointment rescheduled successfully', 'success');
      setShowRescheduleModal(false);
      setRescheduleApt(null);
      fetchApts();
      fetchAllAptsForCalendar();
    } catch (err) {
      addToast(err.response?.data?.message || 'Reschedule failed', 'error');
    }
  };

  const handleDelete = async id => {
    if (!window.confirm('Delete this appointment?')) return;
    try {
      await deleteAppointmentAPI(id);
      addToast('Appointment deleted', 'success');
      fetchApts();
      fetchAllAptsForCalendar();
    } catch (err) {
      addToast(err.response?.data?.message || 'Delete failed', 'error');
    }
  };

  // ========== CALENDAR LOGIC (FIXED) ==========
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const firstDayOfMonth = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  const calendarDays = [];
  for (let i = 0; i < firstDayOfMonth; i++) calendarDays.push(null);
  for (let i = 1; i <= daysInMonth; i++) calendarDays.push(i);

  const prevMonth = () => {
    if (calMonth === 0) { setCalMonth(11); setCalYear(calYear - 1); }
    else setCalMonth(calMonth - 1);
  };

  const nextMonth = () => {
    if (calMonth === 11) { setCalMonth(0); setCalYear(calYear + 1); }
    else setCalMonth(calMonth + 1);
  };

  const goToday = () => {
    setCalMonth(new Date().getMonth());
    setCalYear(new Date().getFullYear());
  };

  // FIX: Properly compare dates using local date strings
  const getAppointmentsForDay = (day) => {
    if (!day) return [];
    // Build local date string for this calendar cell
    const cellDate = new Date(calYear, calMonth, day);
    const cellStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    return allApts.filter(apt => {
      if (!apt.date) return false;
      // Parse the appointment date and extract local date string
      const aptDate = new Date(apt.date);
      const aptStr = `${aptDate.getFullYear()}-${String(aptDate.getMonth() + 1).padStart(2, '0')}-${String(aptDate.getDate()).padStart(2, '0')}`;
      return aptStr === cellStr;
    });
  };

  const isToday = (day) => {
    if (!day) return false;
    const now = new Date();
    return day === now.getDate() && calMonth === now.getMonth() && calYear === now.getFullYear();
  };

  // Count stats from filtered list
  const statusCounts = {
    total: allApts.length || total,
    pending: allApts.filter(a => a.status === 'pending').length,
    approved: allApts.filter(a => a.status === 'approved').length,
    completed: allApts.filter(a => a.status === 'completed').length,
    cancelled: allApts.filter(a => a.status === 'cancelled').length
  };

  return (
    <div className="appointment-page">
      <div className="page-header-bar">
        <h1><FiCalendar /> Appointments <span className="count-badge">{total}</span></h1>
        <div className="header-actions">
          <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }} className="filter-select">
            <option value="">All ({statusCounts.total})</option>
            <option value="pending">Pending ({statusCounts.pending})</option>
            <option value="approved">Approved ({statusCounts.approved})</option>
            <option value="completed">Completed ({statusCounts.completed})</option>
            <option value="cancelled">Cancelled ({statusCounts.cancelled})</option>
          </select>
          <input type="date" value={filterDate} onChange={e => { setFilterDate(e.target.value); setPage(1); }} className="filter-date" />
          {filterDate && (
            <button className="btn btn-secondary btn-sm" onClick={() => { setFilterDate(''); setPage(1); }}>
              Clear
            </button>
          )}
          {(user.role === 'patient' || user.role === 'admin') && (
            <button className="btn btn-success" onClick={() => { setShowModal(true); setAvailableSlots([]); }}>
              <FiPlus /> Book Appointment
            </button>
          )}
        </div>
      </div>

      {/* ====== FIXED CALENDAR ====== */}
      <div className="cal-card">
        <div className="cal-header">
          <button className="cal-nav-btn" onClick={prevMonth}><FiChevronLeft /></button>
          <div className="cal-title">
            <h3>{monthNames[calMonth]} {calYear}</h3>
            <button className="cal-today-btn" onClick={goToday}>Today</button>
          </div>
          <button className="cal-nav-btn" onClick={nextMonth}><FiChevronRight /></button>
        </div>
        <div className="cal-grid">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <div key={d} className="cal-hdr">{d}</div>
          ))}
          {calendarDays.map((day, i) => {
            const dayApts = getAppointmentsForDay(day);
            const todayClass = isToday(day) ? 'today' : '';
            const hasApts = dayApts.length > 0;

            // Count by status
            const pendingCount = dayApts.filter(a => a.status === 'pending').length;
            const approvedCount = dayApts.filter(a => a.status === 'approved').length;
            const completedCount = dayApts.filter(a => a.status === 'completed').length;

            return (
              <div key={i} className={`cal-cell ${!day ? 'empty' : ''} ${todayClass} ${hasApts ? 'has-apts' : ''}`}>
                {day && (
                  <>
                    <span className="cal-day">{day}</span>
                    {hasApts && (
                      <div className="cal-dots">
                        {pendingCount > 0 && <span className="cal-dot dot-pending" title={`${pendingCount} pending`}>{pendingCount}</span>}
                        {approvedCount > 0 && <span className="cal-dot dot-approved" title={`${approvedCount} approved`}>{approvedCount}</span>}
                        {completedCount > 0 && <span className="cal-dot dot-completed" title={`${completedCount} completed`}>{completedCount}</span>}
                        {dayApts.length > 0 && pendingCount === 0 && approvedCount === 0 && completedCount === 0 && (
                          <span className="cal-dot dot-other">{dayApts.length}</span>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div className="cal-legend">
          <span className="legend-item"><span className="legend-dot dot-pending" /> Pending</span>
          <span className="legend-item"><span className="legend-dot dot-approved" /> Approved</span>
          <span className="legend-item"><span className="legend-dot dot-completed" /> Completed</span>
        </div>
      </div>

      {/* ====== APPOINTMENTS LIST ====== */}
      {loading ? <CardSkeleton count={4} /> : (
        <div className="section-card">
          <h3>Appointments</h3>
          <div className="apt-list">
            {apts.map(a => (
              <div key={a._id} className={`apt-card border-${a.status}`}>
                <div className="apt-card-top">
                  <div>
                    <h4>
                      {user.role === 'patient'
                        ? `Dr. ${a.doctorId?.userId?.name || a.doctorId?.userId?.username || 'Unknown Doctor'}`
                        : a.patientId?.userId?.name || a.walkInPatientInfo?.name || 'N/A'
                      }
                    </h4>
                    {user.role !== 'patient' && (
                      <p className="text-muted">Dr. {a.doctorId?.userId?.name || a.doctorId?.userId?.username || 'Unknown Doctor'}</p>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    {a.isWalkIn && (
                      <span style={{
                        background: 'rgba(102,126,234,0.1)', color: '#667eea',
                        fontSize: '0.72rem', fontWeight: 700, padding: '2px 9px',
                        borderRadius: 999, whiteSpace: 'nowrap'
                      }}>🚶 Walk-In</span>
                    )}
                    <span className={`status-badge status-${a.status}`}>{a.status}</span>
                  </div>
                </div>
                <div className="apt-card-mid">
                  <span><FiCalendar /> {new Date(a.date).toLocaleDateString()}</span>
                  <span><FiClock /> {a.time}</span>
                  {a.billGenerated && <span className="bill-auto-badge">💰 Billed</span>}
                </div>
                <p className="apt-reason"><strong>Reason:</strong> {a.reason}</p>
                {a.notes && <p className="text-muted"><strong>Notes:</strong> {a.notes}</p>}
                {a.rescheduledFrom?.date && (
                  <p className="reschedule-info">
                    <FiRefreshCw size={12} /> Rescheduled from{' '}
                    {new Date(a.rescheduledFrom.date).toLocaleDateString()} {a.rescheduledFrom.time}
                  </p>
                )}
                <div className="apt-card-actions">
                  {(user.role === 'doctor' || user.role === 'admin') && a.status === 'pending' && (
                    <button className="btn btn-success btn-sm" onClick={() => handleStatus(a._id, 'approved')}>
                      <FiCheck /> Approve
                    </button>
                  )}
                  {(user.role === 'doctor' || user.role === 'admin') && a.status === 'approved' && (
                    <button className="btn btn-primary btn-sm" onClick={() => handleStatus(a._id, 'completed')}>
                      <FiCheck /> Complete
                    </button>
                  )}
                  {['pending', 'approved'].includes(a.status) && (
                    <>
                      <button className="btn btn-outline btn-sm" onClick={() => openReschedule(a)}>
                        <FiRefreshCw /> Reschedule
                      </button>
                      <button className="btn btn-warning btn-sm" onClick={() => handleStatus(a._id, 'cancelled')}>
                        <FiX /> Cancel
                      </button>
                    </>
                  )}
                  {user.role === 'admin' && !a.billGenerated && (
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(a._id)}>
                      <FiTrash2 />
                    </button>
                  )}
                </div>
              </div>
            ))}
            {apts.length === 0 && <p className="text-muted center">No appointments found</p>}
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                <FiChevronLeft />
              </button>
              {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                const p = i + Math.max(1, page - 3);
                if (p > totalPages) return null;
                return (
                  <button key={p} className={page === p ? 'active' : ''} onClick={() => setPage(p)}>
                    {p}
                  </button>
                );
              })}
              <span>of {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                <FiChevronRight />
              </button>
            </div>
          )}
        </div>
      )}

      {/* ====== BOOK APPOINTMENT MODAL ====== */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Book Appointment">
        <form onSubmit={handleBook}>
          <div className="form-group">
            <label>Select Doctor *</label>
            <select name="doctorId" value={formData.doctorId} onChange={handleDoctorChange} required>
              <option value="">— Choose Doctor —</option>
              {doctors.map(d => (
                <option key={d._id} value={d._id}>
                  Dr. {d.userId?.name || d.userId?.username || 'Unknown'} — {d.specialization} (₹{d.fees})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Date *</label>
            <input
              type="date"
              name="date"
              value={formData.date}
              onChange={handleDateChange}
              required
              min={new Date().toISOString().split('T')[0]}
            />
          </div>
          <div className="form-group">
            <label>Available Time Slots * {slotsLoading && '(Loading...)'}</label>
            {!slotsLoading && availableSlots.length > 0 ? (
              <div className="time-slot-grid">
                {availableSlots.map(t => (
                  <button
                    type="button"
                    key={t}
                    className={`time-slot-btn ${formData.time === t ? 'selected' : ''}`}
                    onClick={() => setFormData({ ...formData, time: t })}
                  >
                    {t}
                  </button>
                ))}
              </div>
            ) : !slotsLoading && formData.doctorId && formData.date ? (
              <p className="text-muted">No slots available. Try another date.</p>
            ) : !slotsLoading ? (
              <p className="text-muted">Select doctor and date to see slots</p>
            ) : null}
          </div>
          <div className="form-group">
            <label>Reason *</label>
            <textarea name="reason" value={formData.reason} onChange={handleChange} required rows="3" placeholder="Describe your symptoms" />
          </div>
          <div className="form-group">
            <label>Notes</label>
            <textarea name="notes" value={formData.notes} onChange={handleChange} rows="2" placeholder="Additional info" />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={!formData.time}>Book Appointment</button>
          </div>
        </form>
      </Modal>

      {/* ====== RESCHEDULE MODAL ====== */}
      <Modal isOpen={showRescheduleModal} onClose={() => setShowRescheduleModal(false)} title="Reschedule Appointment">
        <form onSubmit={handleReschedule}>
          {rescheduleApt && (
            <div className="reschedule-current">
              <p><strong>Current:</strong> {new Date(rescheduleApt.date).toLocaleDateString()} at {rescheduleApt.time}</p>
              <p className="text-muted">with Dr. {rescheduleApt.doctorId?.userId?.name || 'N/A'}</p>
            </div>
          )}
          <div className="form-group">
            <label>New Date *</label>
            <input
              type="date"
              value={rescheduleData.date}
              onChange={e => {
                const newDate = e.target.value;
                setRescheduleData({ ...rescheduleData, date: newDate, time: '' });
                fetchSlots(rescheduleData.doctorId, newDate);
              }}
              required
              min={new Date().toISOString().split('T')[0]}
            />
          </div>
          <div className="form-group">
            <label>Available Slots * {slotsLoading && '(Loading...)'}</label>
            {!slotsLoading && availableSlots.length > 0 ? (
              <div className="time-slot-grid">
                {availableSlots.map(t => (
                  <button
                    type="button"
                    key={t}
                    className={`time-slot-btn ${rescheduleData.time === t ? 'selected' : ''}`}
                    onClick={() => setRescheduleData({ ...rescheduleData, time: t })}
                  >
                    {t}
                  </button>
                ))}
              </div>
            ) : !slotsLoading && rescheduleData.date ? (
              <p className="text-muted">No slots. Try another date.</p>
            ) : !slotsLoading ? (
              <p className="text-muted">Select a date to see slots</p>
            ) : null}
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setShowRescheduleModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={!rescheduleData.time}>Reschedule</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AppointmentPage;