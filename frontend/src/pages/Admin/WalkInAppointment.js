import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import { getAllDoctorsAPI, getAllPatientsAPI, getAvailableSlotsAPI, createWalkInAppointmentAPI } from '../../services/api';
import {
    FiUserCheck, FiUser, FiCalendar, FiCheckCircle,
    FiArrowRight, FiArrowLeft, FiUserPlus, FiSearch,
    FiClipboard, FiChevronRight
} from 'react-icons/fi';
import './WalkIn.css';

// ─── Step Indicator ────────────────────────────────────────────────────────────
const STEPS = [
    { label: 'Patient', sub: 'Who is visiting?' },
    { label: 'Appointment', sub: 'Doctor & time' },
    { label: 'Review', sub: 'Confirm & submit' }
];

const StepBar = ({ current }) => (
    <div className="walkin-steps">
        {STEPS.map((s, i) => (
            <React.Fragment key={i}>
                <div className="walkin-step">
                    <div className={`step-dot ${i < current ? 'done' : i === current ? 'active' : ''}`}>
                        {i < current ? <FiCheckCircle size={16} /> : i + 1}
                    </div>
                    <div className="step-info">
                        <span className="step-title">{s.label}</span>
                        <span className="step-sub">{s.sub}</span>
                    </div>
                </div>
                {i < STEPS.length - 1 && (
                    <div className={`step-divider ${i < current ? 'done' : ''}`} />
                )}
            </React.Fragment>
        ))}
    </div>
);

// ─── Time slot helpers ──────────────────────────────────────────────────────────
const ALL_SLOTS = (() => {
    const slots = [];
    for (let h = 6; h < 22; h++) {
        slots.push(`${String(h).padStart(2, '0')}:00`);
        slots.push(`${String(h).padStart(2, '0')}:30`);
    }
    return slots;
})();

// Returns true if the slot string ("HH:MM") is already past for the given date
const isPastSlot = (dateStr, slotTime) => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (dateStr !== todayStr) return false;   // future date — nothing is past
    const [sh, sm] = slotTime.split(':').map(Number);
    return sh * 60 + sm <= now.getHours() * 60 + now.getMinutes();
};

// ─── Main Component ────────────────────────────────────────────────────────────
const WalkInAppointment = () => {
    const navigate = useNavigate();
    const { addToast } = useToast();

    const [step, setStep] = useState(0);
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState(null);          // success data
    const [doctors, setDoctors] = useState([]);
    const [patients, setPatients] = useState([]);
    const [patientSearch, setPatientSearch] = useState('');

    // patient mode: 'new' | 'existing'
    const [patientMode, setPatientMode] = useState('new');
    const [selectedPatient, setSelectedPatient] = useState(null);

    // Step 1 — new patient form
    const [p, setP] = useState({
        patientName: '', age: '', gender: '', phone: '', address: '', bloodGroup: ''
    });

    // Step 2 — appointment form
    const [a, setA] = useState({
        doctorId: '', date: new Date().toISOString().slice(0, 10), time: '09:00', reason: '', notes: ''
    });

    const [errors, setErrors] = useState({});
    const [availableSlots, setAvailableSlots] = useState([]);
    const [bookedSlots, setBookedSlots] = useState([]);
    const [slotsLoading, setSlotsLoading] = useState(false);

    // ── Fetch slots when doctor + date are both set ──────────────────────────
    const fetchSlots = useCallback(async (doctorId, date) => {
        if (!doctorId || !date) { setAvailableSlots([]); setBookedSlots([]); return; }
        setSlotsLoading(true);
        try {
            const res = await getAvailableSlotsAPI({ doctorId, date });
            setAvailableSlots(res.data.slots || []);
            setBookedSlots(res.data.bookedSlots || []);
        } catch {
            setAvailableSlots([]); setBookedSlots([]);
        } finally { setSlotsLoading(false); }
    }, []);

    // ── Load doctors & patients ──────────────────────────────────────────────────
    const loadData = useCallback(async () => {
        try {
            const [dr, pt] = await Promise.all([
                getAllDoctorsAPI({ limit: 200 }),
                getAllPatientsAPI({ limit: 500 })
            ]);
            setDoctors(dr.data.doctors || dr.data || []);
            setPatients(pt.data.patients || pt.data || []);
        } catch {
            addToast('Could not load doctors / patients', 'error');
        }
    }, [addToast]);

    useEffect(() => { loadData(); }, [loadData]);

    // ── Patient search ──────────────────────────────────────────────────────────
    const filteredPatients = patients.filter(pt => {
        const name = pt.userId?.name?.toLowerCase() || '';
        const phone = pt.phone || '';
        const q = patientSearch.toLowerCase();
        return name.includes(q) || phone.includes(q);
    });

    // ── Validation ──────────────────────────────────────────────────────────────
    const validateStep0 = () => {
        const e = {};
        if (patientMode === 'new') {
            if (!p.patientName.trim()) e.patientName = 'Name is required';
            if (!p.age || isNaN(p.age) || +p.age <= 0 || +p.age > 150) e.age = 'Valid age required';
            if (!p.gender) e.gender = 'Gender is required';
            if (!/^[0-9]{10}$/.test(p.phone)) e.phone = '10-digit phone required';
            if (!p.address.trim() || p.address.trim().length < 5) e.address = 'Address too short';
        } else {
            if (!selectedPatient) e.selectedPatient = 'Please select a patient';
        }
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const validateStep1 = () => {
        const e = {};
        if (!a.doctorId) e.doctorId = 'Select a doctor';
        if (!a.date) e.date = 'Date is required';
        if (!a.time) e.time = 'Time is required';
        if (!a.reason.trim() || a.reason.trim().length < 3) e.reason = 'Reason too short (min 3 chars)';
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleNext = () => {
        if (step === 0 && !validateStep0()) return;
        if (step === 1 && !validateStep1()) return;
        setStep(s => s + 1);
        setErrors({});
    };

    const handleBack = () => {
        setStep(s => s - 1);
        setErrors({});
    };

    // ── Submit ──────────────────────────────────────────────────────────────────
    const handleSubmit = async () => {
        setSubmitting(true);
        try {
            const payload = {
                doctorId: a.doctorId,
                date: a.date,
                time: a.time,
                reason: a.reason,
                notes: a.notes,
                ...(patientMode === 'existing'
                    ? { existingPatientId: selectedPatient._id }
                    : {
                        patientName: p.patientName,
                        age: +p.age,
                        gender: p.gender,
                        phone: p.phone,
                        address: p.address,
                        bloodGroup: p.bloodGroup
                    })
            };

            const res = await createWalkInAppointmentAPI(payload);
            setResult(res.data);
            addToast('Walk-in appointment registered!', 'success');
            setStep(3); // success screen
        } catch (err) {
            addToast(err.response?.data?.message || 'Failed to register appointment', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    // ── Helper: get doctor name ──────────────────────────────────────────────────
    const selectedDoctor = doctors.find(d => d._id === a.doctorId);

    // ── Field helpers ────────────────────────────────────────────────────────────
    const fp = (field) => ({
        value: p[field],
        onChange: e => setP(prev => ({ ...prev, [field]: e.target.value })),
        className: errors[field] ? 'error' : ''
    });

    const fa = (field) => ({
        value: a[field],
        onChange: e => setA(prev => ({ ...prev, [field]: e.target.value })),
        className: errors[field] ? 'error' : ''
    });

    // ─────────────────────────────────────────────────────────────────────────────
    // SUCCESS SCREEN
    // ─────────────────────────────────────────────────────────────────────────────
    if (step === 3 && result) {
        const apt = result.appointment;
        const patName = apt?.walkInPatientInfo?.name || apt?.patientId?.userId?.name || '—';
        const docName = apt?.doctorId?.userId?.name || '—';
        return (
            <div className="walkin-page">
                <div className="walkin-card walkin-success">
                    <div className="success-icon-wrap">
                        <FiCheckCircle size={40} />
                    </div>
                    <div className="badge-walkin"><FiUserCheck size={13} /> Walk-In Registered</div>
                    <h2>Appointment Confirmed!</h2>
                    <p>The walk-in session has been registered and <strong>approved</strong> immediately.</p>

                    <div className="success-details">
                        <div className="success-detail-item">
                            <div className="sd-label">Patient</div>
                            <div className="sd-val">{patName}</div>
                        </div>
                        <div className="success-detail-item">
                            <div className="sd-label">Doctor</div>
                            <div className="sd-val">Dr. {docName}</div>
                        </div>
                        <div className="success-detail-item">
                            <div className="sd-label">Date</div>
                            <div className="sd-val">{apt?.date ? new Date(apt.date).toLocaleDateString('en-IN', { dateStyle: 'long' }) : '—'}</div>
                        </div>
                        <div className="success-detail-item">
                            <div className="sd-label">Time</div>
                            <div className="sd-val">{apt?.time || '—'}</div>
                        </div>
                        <div className="success-detail-item">
                            <div className="sd-label">Reason</div>
                            <div className="sd-val">{apt?.reason || '—'}</div>
                        </div>
                        <div className="success-detail-item">
                            <div className="sd-label">Status</div>
                            <div className="sd-val" style={{ color: '#48bb78', fontWeight: 700 }}>✅ Approved</div>
                        </div>
                        {result.isNewPatient && (
                            <div className="success-detail-item" style={{ gridColumn: '1 / -1' }}>
                                <div className="sd-label">New Patient Account</div>
                                <div className="sd-val" style={{ color: '#667eea' }}>
                                    ℹ️ A new patient account was auto-created. They can reset their password to log in later.
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="success-actions">
                        <button className="btn-outline" onClick={() => {
                            setStep(0); setResult(null);
                            setP({ patientName: '', age: '', gender: '', phone: '', address: '', bloodGroup: '' });
                            setA({ doctorId: '', date: new Date().toISOString().slice(0, 10), time: '09:00', reason: '', notes: '' });
                            setSelectedPatient(null); setPatientMode('new');
                        }}>
                            + Register Another
                        </button>
                        <button className="btn-next" onClick={() => navigate('/appointments')}>
                            View Appointments <FiChevronRight />
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ─────────────────────────────────────────────────────────────────────────────
    // MAIN FORM
    // ─────────────────────────────────────────────────────────────────────────────
    return (
        <div className="walkin-page">
            {/* Header */}
            <div className="walkin-header">
                <div className="walkin-header-icon">
                    <FiUserCheck size={24} />
                </div>
                <div>
                    <h1>Walk-In Appointment</h1>
                    <p>Register a patient who visited the hospital in person</p>
                </div>
            </div>

            <StepBar current={step} />

            {/* ── STEP 0: Patient Details ── */}
            {step === 0 && (
                <div className="walkin-card">
                    <h2><FiUser size={18} /> Patient Information</h2>

                    {/* Toggle: New / Existing */}
                    <div className="patient-mode-toggle">
                        <button
                            className={`mode-btn ${patientMode === 'new' ? 'active' : ''}`}
                            onClick={() => { setPatientMode('new'); setSelectedPatient(null); setErrors({}); }}
                        >
                            <FiUserPlus size={15} /> New Walk-In Patient
                        </button>
                        <button
                            className={`mode-btn ${patientMode === 'existing' ? 'active' : ''}`}
                            onClick={() => { setPatientMode('existing'); setErrors({}); }}
                        >
                            <FiSearch size={15} /> Existing Patient
                        </button>
                    </div>

                    {patientMode === 'new' ? (
                        <div className="walkin-grid">
                            <div className="walkin-field">
                                <label>Full Name <span className="req">*</span></label>
                                <input type="text" placeholder="e.g. Rajesh Kumar" {...fp('patientName')} />
                                {errors.patientName && <span className="field-error">{errors.patientName}</span>}
                            </div>
                            <div className="walkin-field">
                                <label>Phone <span className="req">*</span></label>
                                <input type="tel" placeholder="10-digit mobile" {...fp('phone')} maxLength={10} />
                                {errors.phone && <span className="field-error">{errors.phone}</span>}
                            </div>
                            <div className="walkin-field">
                                <label>Age <span className="req">*</span></label>
                                <input type="number" placeholder="e.g. 35" {...fp('age')} min={0} max={150} />
                                {errors.age && <span className="field-error">{errors.age}</span>}
                            </div>
                            <div className="walkin-field">
                                <label>Gender <span className="req">*</span></label>
                                <select {...fp('gender')}>
                                    <option value="">Select gender</option>
                                    <option>Male</option>
                                    <option>Female</option>
                                    <option>Other</option>
                                </select>
                                {errors.gender && <span className="field-error">{errors.gender}</span>}
                            </div>
                            <div className="walkin-field" style={{ gridColumn: '1 / -1' }}>
                                <label>Address <span className="req">*</span></label>
                                <input type="text" placeholder="Street, City, State" {...fp('address')} />
                                {errors.address && <span className="field-error">{errors.address}</span>}
                            </div>
                            <div className="walkin-field">
                                <label>Blood Group <span style={{ color: '#a0aec0', fontWeight: 400 }}>(optional)</span></label>
                                <select {...fp('bloodGroup')}>
                                    <option value="">— Select —</option>
                                    {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => (
                                        <option key={bg}>{bg}</option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    ) : (
                        <div>
                            <div className="walkin-field" style={{ marginBottom: 16 }}>
                                <label>Search Patient by Name or Phone</label>
                                <div style={{ position: 'relative' }}>
                                    <FiSearch size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#a0aec0' }} />
                                    <input
                                        type="text"
                                        placeholder="Type name or phone..."
                                        value={patientSearch}
                                        onChange={e => setPatientSearch(e.target.value)}
                                        style={{ paddingLeft: 36 }}
                                    />
                                </div>
                            </div>

                            {errors.selectedPatient && <span className="field-error" style={{ display: 'block', marginBottom: 10 }}>{errors.selectedPatient}</span>}

                            <div style={{ maxHeight: 300, overflowY: 'auto', borderRadius: 10, border: '1.5px solid var(--border-color, #e2e8f0)' }}>
                                {filteredPatients.length === 0 && (
                                    <div style={{ padding: '24px', textAlign: 'center', color: '#a0aec0', fontSize: '0.88rem' }}>
                                        No patients found. Switch to "New Walk-In Patient" to add one.
                                    </div>
                                )}
                                {filteredPatients.map(pt => (
                                    <div
                                        key={pt._id}
                                        onClick={() => setSelectedPatient(pt)}
                                        style={{
                                            padding: '12px 16px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 12,
                                            borderBottom: '1px solid var(--border-color, #e2e8f0)',
                                            background: selectedPatient?._id === pt._id ? 'rgba(102,126,234,0.08)' : 'transparent',
                                            transition: 'background 0.15s'
                                        }}
                                    >
                                        <div style={{
                                            width: 36, height: 36, borderRadius: '50%',
                                            background: 'linear-gradient(135deg,#667eea,#764ba2)',
                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            color: '#fff', fontWeight: 700, fontSize: '0.9rem', flexShrink: 0
                                        }}>
                                            {(pt.userId?.name || '?')[0].toUpperCase()}
                                        </div>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{pt.userId?.name || '—'}</div>
                                            <div style={{ fontSize: '0.78rem', color: '#718096' }}>
                                                {pt.phone} · {pt.age}y · {pt.gender}
                                            </div>
                                        </div>
                                        {selectedPatient?._id === pt._id && (
                                            <FiCheckCircle style={{ marginLeft: 'auto', color: '#667eea' }} />
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="walkin-actions">
                        <button className="btn-next" onClick={handleNext}>
                            Next: Appointment <FiArrowRight size={15} />
                        </button>
                    </div>
                </div>
            )}

            {/* ── STEP 1: Appointment Details ── */}
            {step === 1 && (
                <div className="walkin-card">
                    <h2><FiCalendar size={18} /> Appointment Details</h2>
                    <div className="walkin-grid">
                        <div className="walkin-field" style={{ gridColumn: '1 / -1' }}>
                            <label>Doctor <span className="req">*</span></label>
                            <select
                                value={a.doctorId}
                                className={errors.doctorId ? 'error' : ''}
                                onChange={e => {
                                    const docId = e.target.value;
                                    setA(prev => ({ ...prev, doctorId: docId, time: '' }));
                                    fetchSlots(docId, a.date);
                                }}
                            >
                                <option value="">— Select Doctor —</option>
                                {doctors.map(d => (
                                    <option key={d._id} value={d._id}>
                                        Dr. {d.userId?.name || 'Unknown'} — {d.specialization || 'General'}
                                    </option>
                                ))}
                            </select>
                            {errors.doctorId && <span className="field-error">{errors.doctorId}</span>}
                        </div>
                        <div className="walkin-field" style={{ gridColumn: '1 / -1' }}>
                            <label>Date <span className="req">*</span></label>
                            <input
                                type="date"
                                value={a.date}
                                className={errors.date ? 'error' : ''}
                                onChange={e => {
                                    const newDate = e.target.value;
                                    setA(prev => ({ ...prev, date: newDate, time: '' }));
                                    fetchSlots(a.doctorId, newDate);
                                }}
                            />
                            {errors.date && <span className="field-error">{errors.date}</span>}
                        </div>
                        <div className="walkin-field" style={{ gridColumn: '1 / -1' }}>
                            <label>Time Slot <span className="req">*</span>{slotsLoading && ' (Loading...)'}</label>
                            {!a.doctorId || !a.date ? (
                                <p style={{ fontSize: '0.8rem', color: '#a0aec0', marginTop: 6 }}>Select a doctor and date to see available slots</p>
                            ) : !slotsLoading && availableSlots.length === 0 && bookedSlots.length === 0 ? (
                                <p style={{ fontSize: '0.8rem', color: '#e53e3e', marginTop: 6 }}>Doctor is not available on this day. Try another date.</p>
                            ) : !slotsLoading ? (
                                <div style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fill, minmax(74px, 1fr))',
                                    gap: 7, marginTop: 4
                                }}>
                                    {[...availableSlots, ...bookedSlots].sort().filter((v, i, a) => a.indexOf(v) === i).map(slot => {
                                        const booked = bookedSlots.includes(slot);
                                        const past = isPastSlot(a.date, slot);
                                        const disabled = booked || past;
                                        const selected = a.time === slot;
                                        return (
                                            <button
                                                key={slot}
                                                type="button"
                                                disabled={disabled}
                                                onClick={() => !disabled && setA(prev => ({ ...prev, time: slot }))}
                                                title={booked ? 'Already booked' : past ? 'Time has passed' : slot}
                                                style={{
                                                    padding: '7px 4px',
                                                    borderRadius: 8,
                                                    border: selected
                                                        ? '2px solid #667eea'
                                                        : booked
                                                            ? '1.5px solid #e53e3e'
                                                            : '1.5px solid var(--border-color,#e2e8f0)',
                                                    background: booked
                                                        ? 'rgba(229,62,62,0.08)'
                                                        : past
                                                            ? 'var(--input-bg,#f0f0f0)'
                                                            : selected
                                                                ? 'linear-gradient(135deg,#667eea,#764ba2)'
                                                                : 'var(--card-bg,#fff)',
                                                    color: booked ? '#e53e3e' : past ? '#bdbdbd' : selected ? '#fff' : 'var(--text-primary,#2d3748)',
                                                    fontSize: '0.8rem',
                                                    fontWeight: selected ? 700 : booked ? 600 : 500,
                                                    cursor: disabled ? 'not-allowed' : 'pointer',
                                                    textDecoration: past ? 'line-through' : booked ? 'line-through' : 'none',
                                                    opacity: disabled ? 0.6 : 1,
                                                    transition: 'all 0.15s'
                                                }}
                                            >
                                                {booked ? `${slot} ❌` : slot}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : null}
                            {errors.time && <span className="field-error">{errors.time}</span>}
                        </div>
                        <div className="walkin-field" style={{ gridColumn: '1 / -1' }}>
                            <label>Reason for Visit <span className="req">*</span></label>
                            <input type="text" placeholder="e.g. Fever, Chest pain, Routine check-up" {...fa('reason')} />
                            {errors.reason && <span className="field-error">{errors.reason}</span>}
                        </div>
                        <div className="walkin-field" style={{ gridColumn: '1 / -1' }}>
                            <label>Additional Notes <span style={{ color: '#a0aec0', fontWeight: 400 }}>(optional)</span></label>
                            <textarea placeholder="Any extra observations, symptoms, etc." {...fa('notes')} />
                        </div>
                    </div>

                    <div className="walkin-actions">
                        <button className="btn-prev" onClick={handleBack}><FiArrowLeft size={15} /> Back</button>
                        <button className="btn-next" onClick={handleNext}>
                            Review <FiArrowRight size={15} />
                        </button>
                    </div>
                </div>
            )}

            {/* ── STEP 2: Review ── */}
            {step === 2 && (
                <div className="walkin-card">
                    <h2><FiClipboard size={18} /> Review & Confirm</h2>

                    <div className="review-section">
                        <h4>Patient</h4>
                        <div className="review-grid">
                            {patientMode === 'new' ? (
                                <>
                                    <div className="review-row"><span className="review-label">Name</span><span className="review-val">{p.patientName}</span></div>
                                    <div className="review-row"><span className="review-label">Phone</span><span className="review-val">{p.phone}</span></div>
                                    <div className="review-row"><span className="review-label">Age</span><span className="review-val">{p.age} yrs</span></div>
                                    <div className="review-row"><span className="review-label">Gender</span><span className="review-val">{p.gender}</span></div>
                                    <div className="review-row"><span className="review-label">Address</span><span className="review-val">{p.address}</span></div>
                                    {p.bloodGroup && <div className="review-row"><span className="review-label">Blood Group</span><span className="review-val">{p.bloodGroup}</span></div>}
                                </>
                            ) : (
                                <>
                                    <div className="review-row"><span className="review-label">Name</span><span className="review-val">{selectedPatient?.userId?.name}</span></div>
                                    <div className="review-row"><span className="review-label">Phone</span><span className="review-val">{selectedPatient?.phone}</span></div>
                                    <div className="review-row"><span className="review-label">Age</span><span className="review-val">{selectedPatient?.age} yrs</span></div>
                                    <div className="review-row"><span className="review-label">Gender</span><span className="review-val">{selectedPatient?.gender}</span></div>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="review-section">
                        <h4>Appointment</h4>
                        <div className="review-grid">
                            <div className="review-row">
                                <span className="review-label">Doctor</span>
                                <span className="review-val">Dr. {selectedDoctor?.userId?.name || '—'} ({selectedDoctor?.specialization || 'General'})</span>
                            </div>
                            <div className="review-row"><span className="review-label">Date</span><span className="review-val">{new Date(a.date).toLocaleDateString('en-IN', { dateStyle: 'long' })}</span></div>
                            <div className="review-row"><span className="review-label">Time</span><span className="review-val">{a.time}</span></div>
                            <div className="review-row"><span className="review-label">Reason</span><span className="review-val">{a.reason}</span></div>
                            {a.notes && <div className="review-row"><span className="review-label">Notes</span><span className="review-val">{a.notes}</span></div>}
                            <div className="review-row">
                                <span className="review-label">Status on Creation</span>
                                <span className="review-val" style={{ color: '#48bb78', fontWeight: 700 }}>✅ Approved (Walk-In)</span>
                            </div>
                        </div>
                    </div>

                    <div className="walkin-actions">
                        <button className="btn-prev" onClick={handleBack}><FiArrowLeft size={15} /> Back</button>
                        <button className="btn-next" onClick={handleSubmit} disabled={submitting}>
                            {submitting ? 'Registering...' : 'Confirm & Register'} <FiCheckCircle size={15} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default WalkInAppointment;
