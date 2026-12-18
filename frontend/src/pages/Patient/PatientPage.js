import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  getAllPatientsAPI, createPatientAPI, updatePatientAPI,
  deletePatientAPI, getPatientByUserIdAPI
} from '../../services/api';
import Modal from '../../components/common/Modal';
import Table from '../../components/common/Table';
import { ProfileSkeleton, TableSkeleton } from '../../components/common/Skeleton';
import { FiSearch, FiPlus, FiEdit, FiTrash2, FiEye, FiUsers, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import './Patient.css';

const PatientPage = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [patients, setPatients] = useState([]);
  const [myProfile, setMyProfile] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [viewPatient, setViewPatient] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const emptyForm = { age: '', gender: 'Male', phone: '', address: '', bloodGroup: '' };
  const [formData, setFormData] = useState(emptyForm);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllPatientsAPI({ search, page, limit: 15 });
      setPatients(res.data.patients || res.data);
      setTotal(res.data.total || (res.data.patients || res.data).length);
      setTotalPages(res.data.pages || 1);
    } catch { addToast('Failed to load patients', 'error'); }
    finally { setLoading(false); }
  }, [search, page, addToast]);

  const fetchMyProfile = useCallback(async () => {
    try {
      const res = await getPatientByUserIdAPI(user.id);
      setMyProfile(res.data);
    } catch { setMyProfile(null); }
    finally { setLoading(false); }
  }, [user.id]);

  useEffect(() => {
    if (user.role === 'patient') fetchMyProfile();
    else fetchPatients();
  }, [user.role, fetchMyProfile, fetchPatients]);

  const handleChange = e => setFormData({ ...formData, [e.target.name]: e.target.value });

  const openAdd = () => {
    setEditingPatient(null);
    setFormData(emptyForm);
    setShowModal(true);
  };

  const openEdit = p => {
    setEditingPatient(p);
    setFormData({
      age: p.age, gender: p.gender, phone: p.phone,
      address: p.address, bloodGroup: p.bloodGroup || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async e => {
    e.preventDefault();
    try {
      const d = { ...formData };
      if (user.role === 'patient') d.userId = user.id;
      if (editingPatient) {
        await updatePatientAPI(editingPatient._id, d);
        addToast('Patient updated successfully', 'success');
      } else {
        await createPatientAPI(d);
        addToast('Patient created successfully', 'success');
      }
      setShowModal(false);
      user.role === 'patient' ? fetchMyProfile() : fetchPatients();
    } catch (err) {
      addToast(err.response?.data?.message || err.response?.data?.errors?.[0]?.message || 'Operation failed', 'error');
    }
  };

  const handleDelete = async id => {
    if (!window.confirm('Delete this patient profile?')) return;
    try {
      await deletePatientAPI(id);
      addToast('Patient deleted', 'success');
      fetchPatients();
    } catch (err) {
      addToast(err.response?.data?.message || 'Delete failed', 'error');
    }
  };

  const handleSearchSubmit = e => {
    e.preventDefault();
    setPage(1);
    fetchPatients();
  };

  const columns = [
    { header: 'Name', render: r => r.userId?.name || '—', sortable: true, sortKey: 'name' },
    { header: 'Age', accessor: 'age', sortable: true, width: '70px' },
    { header: 'Gender', accessor: 'gender', sortable: true, width: '90px' },
    { header: 'Phone', accessor: 'phone', width: '120px' },
    { header: 'Blood', render: r => r.bloodGroup || '—', width: '80px' },
    {
      header: 'Address', render: r => {
        const addr = r.address || '';
        return addr.length > 30 ? addr.substring(0, 30) + '...' : addr;
      }
    }
  ];

  // ========= PATIENT OWN PROFILE =========
  if (user.role === 'patient') {
    if (loading) return <div className="patient-page"><ProfileSkeleton /></div>;

    return (
      <div className="patient-page">
        <div className="page-title"><h1><FiUsers /> My Profile</h1></div>

        {!myProfile ? (
          <div className="empty-state">
            <div className="empty-icon">👤</div>
            <h3>No Profile Yet</h3>
            <p>Create your patient profile to book appointments and access all features.</p>
            <button className="btn btn-primary" onClick={openAdd}><FiPlus /> Create Profile</button>
          </div>
        ) : (
          <div className="profile-grid">
            <div className="profile-card">
              <div className="profile-top">
                <div className="avatar-lg">{user.name?.charAt(0)?.toUpperCase()}</div>
                <div className="profile-top-info">
                  <h2>{user.name}</h2>
                  <p className="text-muted">{user.email}</p>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => openEdit(myProfile)}>
                  <FiEdit /> Edit Profile
                </button>
              </div>
              <div className="info-grid">
                <div className="info-item"><label>Age</label><span>{myProfile.age} years</span></div>
                <div className="info-item"><label>Gender</label><span>{myProfile.gender}</span></div>
                <div className="info-item"><label>Phone</label><span>{myProfile.phone}</span></div>
                <div className="info-item"><label>Blood Group</label><span>{myProfile.bloodGroup || '—'}</span></div>
                <div className="info-item full"><label>Address</label><span>{myProfile.address}</span></div>
                {myProfile.emergencyContact?.name && (
                  <div className="info-item full">
                    <label>Emergency Contact</label>
                    <span>{myProfile.emergencyContact.name} ({myProfile.emergencyContact.relation}) — {myProfile.emergencyContact.phone}</span>
                  </div>
                )}
              </div>
            </div>

            {myProfile.allergies?.length > 0 && (
              <div className="section-card">
                <h3>⚠️ Allergies</h3>
                <div className="tag-list">
                  {myProfile.allergies.map((a, i) => (
                    <span key={i} className="allergy-tag">⚠️ {a}</span>
                  ))}
                </div>
              </div>
            )}

            <div className="section-card">
              <h3>🏥 Medical History</h3>
              {myProfile.medicalHistory?.length > 0 ? (
                <div className="history-list">
                  {myProfile.medicalHistory.map((h, i) => (
                    <div key={i} className="history-item">
                      <div className="history-item-top">
                        <strong>{h.condition}</strong>
                        <span className={`status-badge status-${h.status === 'active' ? 'pending' : 'completed'}`}>{h.status}</span>
                      </div>
                      {h.diagnosedDate && <p className="text-muted">Diagnosed: {new Date(h.diagnosedDate).toLocaleDateString()}</p>}
                      {h.notes && <p className="text-muted">{h.notes}</p>}
                    </div>
                  ))}
                </div>
              ) : <p className="text-muted center">No medical history recorded</p>}
            </div>

            <div className="section-card">
              <h3>📋 Prescriptions ({myProfile.prescriptions?.length || 0})</h3>
              {myProfile.prescriptions?.length > 0 ? (
                <div className="prescription-list">
                  {myProfile.prescriptions.map((p, i) => (
                    <div key={i} className="presc-card">
                      <div className="presc-head">
                        <span className="presc-date">📅 {new Date(p.date).toLocaleDateString()}</span>
                        <span className="presc-doc">👨‍⚕️ {p.doctorName || 'Doctor'}</span>
                      </div>
                      <p className="presc-diag"><strong>Diagnosis:</strong> {p.diagnosis}</p>
                      <div className="med-tags">
                        {p.medicines?.map((m, j) => (
                          <span key={j} className="med-tag">💊 {m.name} — {m.dosage} ({m.duration})</span>
                        ))}
                      </div>
                      {p.notes && <p className="text-muted presc-notes">📝 {p.notes}</p>}
                    </div>
                  ))}
                </div>
              ) : <p className="text-muted center">No prescriptions yet</p>}
            </div>
          </div>
        )}

        <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingPatient ? 'Edit Profile' : 'Create Profile'}>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group"><label>Age *</label><input type="number" name="age" value={formData.age} onChange={handleChange} required min="0" max="150" placeholder="Enter age" /></div>
              <div className="form-group"><label>Gender *</label><select name="gender" value={formData.gender} onChange={handleChange} required><option>Male</option><option>Female</option><option>Other</option></select></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Phone *</label><input name="phone" value={formData.phone} onChange={handleChange} required pattern="[0-9]{10}" placeholder="10-digit number" /></div>
              <div className="form-group"><label>Blood Group</label><select name="bloodGroup" value={formData.bloodGroup} onChange={handleChange}><option value="">Select</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(b => <option key={b}>{b}</option>)}</select></div>
            </div>
            <div className="form-group"><label>Address *</label><textarea name="address" value={formData.address} onChange={handleChange} required rows="3" placeholder="Enter full address" /></div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">{editingPatient ? 'Update Profile' : 'Create Profile'}</button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // ========= ADMIN / DOCTOR VIEW =========
  return (
    <div className="patient-page">
      <div className="page-header-bar">
        <h1><FiUsers /> Patients <span className="count-badge">{total}</span></h1>
        <div className="header-actions">
          <form onSubmit={handleSearchSubmit} className="search-bar">
            <FiSearch className="search-icon" />
            <input placeholder="Search by name, email, phone..." value={search}
              onChange={e => setSearch(e.target.value)} />
          </form>

        </div>
      </div>

      {loading ? <TableSkeleton rows={8} cols={6} /> : (
        <>
          <Table
            columns={columns}
            data={patients}
            actions={row => (
              <>
                <button className="btn btn-primary btn-sm" onClick={() => setViewPatient(row)} title="View"><FiEye /></button>
                <button className="btn btn-warning btn-sm" onClick={() => openEdit(row)} title="Edit"><FiEdit /></button>
                {user.role === 'admin' && (
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(row._id)} title="Delete"><FiTrash2 /></button>
                )}
              </>
            )}
          />

          {totalPages > 1 && (
            <div className="pagination">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}><FiChevronLeft /></button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const p = i + Math.max(1, page - 2);
                if (p > totalPages) return null;
                return <button key={p} className={page === p ? 'active' : ''} onClick={() => setPage(p)}>{p}</button>;
              })}
              <span>of {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}><FiChevronRight /></button>
            </div>
          )}
        </>
      )}

      {/* Add/Edit Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={editingPatient ? 'Edit Patient' : 'Add Patient'}>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group"><label>Age *</label><input type="number" name="age" value={formData.age} onChange={handleChange} required min="0" max="150" /></div>
            <div className="form-group"><label>Gender *</label><select name="gender" value={formData.gender} onChange={handleChange} required><option>Male</option><option>Female</option><option>Other</option></select></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Phone *</label><input name="phone" value={formData.phone} onChange={handleChange} required pattern="[0-9]{10}" /></div>
            <div className="form-group"><label>Blood Group</label><select name="bloodGroup" value={formData.bloodGroup} onChange={handleChange}><option value="">Select</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(b => <option key={b}>{b}</option>)}</select></div>
          </div>
          <div className="form-group"><label>Address *</label><textarea name="address" value={formData.address} onChange={handleChange} required rows="3" /></div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">{editingPatient ? 'Update' : 'Create'}</button>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal isOpen={!!viewPatient} onClose={() => setViewPatient(null)} title={`Patient: ${viewPatient?.userId?.name || ''}`} size="large">
        {viewPatient && (
          <div className="patient-detail-view">
            <div className="info-grid">
              <div className="info-item"><label>Age</label><span>{viewPatient.age} years</span></div>
              <div className="info-item"><label>Gender</label><span>{viewPatient.gender}</span></div>
              <div className="info-item"><label>Phone</label><span>{viewPatient.phone}</span></div>
              <div className="info-item"><label>Blood Group</label><span>{viewPatient.bloodGroup || '—'}</span></div>
              <div className="info-item"><label>Email</label><span>{viewPatient.userId?.email || '—'}</span></div>
              <div className="info-item full"><label>Address</label><span>{viewPatient.address}</span></div>
            </div>

            <h4 className="detail-section-title">Medical History</h4>
            {viewPatient.medicalHistory?.length > 0 ? viewPatient.medicalHistory.map((h, i) => (
              <div key={i} className="history-item">
                <strong>{h.condition}</strong>
                <span className={`status-badge status-${h.status === 'active' ? 'pending' : 'completed'}`}>{h.status}</span>
                {h.notes && <p className="text-muted">{h.notes}</p>}
              </div>
            )) : <p className="text-muted">No history recorded</p>}

            <h4 className="detail-section-title">Prescriptions</h4>
            {viewPatient.prescriptions?.length > 0 ? viewPatient.prescriptions.map((p, i) => (
              <div key={i} className="presc-card">
                <div className="presc-head">
                  <span>📅 {new Date(p.date).toLocaleDateString()}</span>
                  <span className="presc-doc">👨‍⚕️ {p.doctorName || 'Doctor'}</span>
                </div>
                <p className="presc-diag"><strong>Diagnosis:</strong> {p.diagnosis}</p>
                <div className="med-tags">
                  {p.medicines?.map((m, j) => <span key={j} className="med-tag">💊 {m.name} — {m.dosage} ({m.duration})</span>)}
                </div>
              </div>
            )) : <p className="text-muted">No prescriptions</p>}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default PatientPage;