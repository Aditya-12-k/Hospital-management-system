import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import {
  getAllDoctorsAPI,
  createDoctorFullAPI,
  updateDoctorAPI,
  deleteDoctorAPI,
  getDoctorByUserIdAPI,
  getAllAppointmentsAPI,
  addPrescriptionAPI,
  updateAppointmentAPI,
} from "../../services/api";
import Modal from "../../components/common/Modal";
import Table from "../../components/common/Table";
import {
  ProfileSkeleton,
  TableSkeleton,
} from "../../components/common/Skeleton";
import {
  FiPlus,
  FiEdit,
  FiTrash2,
  FiSearch,
  FiCheck,
  FiX,
  FiFileText,
  FiUserPlus,
  FiChevronLeft,
  FiChevronRight,
} from "react-icons/fi";
import "./Doctor.css";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const DoctorPage = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [doctors, setDoctors] = useState([]);
  const [myProfile, setMyProfile] = useState(null);
  const [myApts, setMyApts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showPrescModal, setShowPrescModal] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [editingDoc, setEditingDoc] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const emptyForm = {
    // Account fields (only for add)
    name: "",
    username: "",
    email: "",
    password: "",
    // Profile fields
    specialization: "",
    experience: "",
    fees: "",
    phone: "",
    qualification: "",
    department: "",
  };
  const [formData, setFormData] = useState(emptyForm);
  const [slots, setSlots] = useState([]);
  const [prescData, setPrescData] = useState({
    diagnosis: "",
    notes: "",
    medicines: [{ name: "", dosage: "", duration: "" }],
  });

  const fetchDoctors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllDoctorsAPI({ search, page, limit: 15 });
      setDoctors(res.data.doctors || res.data);
      setTotal(res.data.total || (res.data.doctors || res.data).length);
      setTotalPages(res.data.pages || 1);
    } catch {
      addToast("Failed to load doctors", "error");
    } finally {
      setLoading(false);
    }
  }, [search, page, addToast]);

  const fetchMyProfile = useCallback(async () => {
    try {
      const res = await getDoctorByUserIdAPI(user.id);
      setMyProfile(res.data);
      setSlots(res.data.availableSlots || []);
    } catch {
      setMyProfile(null);
    } finally {
      setLoading(false);
    }
  }, [user.id]);

  const fetchMyApts = useCallback(async () => {
    try {
      const res = await getAllAppointmentsAPI({});
      setMyApts(res.data.appointments || res.data);
    } catch {
      /* silent */
    }
  }, []);

  useEffect(() => {
    if (user.role === "doctor") {
      fetchMyProfile();
      fetchMyApts();
    } else fetchDoctors();
  }, [user.role, fetchMyProfile, fetchMyApts, fetchDoctors]);

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const openAdd = () => {
    setEditingDoc(null);
    setFormData(emptyForm);
    setSlots([]);
    setShowModal(true);
  };

  const openEdit = (d) => {
    setEditingDoc(d);
    setFormData({
      name: d.userId?.name || "",
      username: d.userId?.username || "",
      email: d.userId?.email || "",
      password: "",
      specialization: d.specialization,
      experience: d.experience,
      fees: d.fees,
      phone: d.phone,
      qualification: d.qualification,
      department: d.department || "",
    });
    setSlots(d.availableSlots || []);
    setShowModal(true);
  };

  const addSlot = () =>
    setSlots([
      ...slots,
      { day: "Monday", startTime: "09:00", endTime: "17:00", maxPatients: 10 },
    ]);
  const removeSlot = (i) => setSlots(slots.filter((_, idx) => idx !== i));
  const updateSlot = (i, f, v) => {
    const s = [...slots];
    s[i][f] = v;
    setSlots(s);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Validate slots
    for (const slot of slots) {
      if (slot.startTime >= slot.endTime) {
        addToast(`Invalid time range for ${slot.day}`, "error");
        return;
      }
    }
    try {
      const d = { ...formData, availableSlots: slots };
      if (user.role === "doctor") {
        // Doctor editing own profile (update only)
        await updateDoctorAPI(editingDoc._id, d);
        addToast("Profile updated", "success");
        fetchMyProfile();
      } else if (editingDoc) {
        // Admin editing existing doctor
        await updateDoctorAPI(editingDoc._id, d);
        addToast("Doctor updated", "success");
        fetchDoctors();
      } else {
        // Admin adding a new doctor — single call: creates account + profile
        await createDoctorFullAPI(d);
        addToast("Doctor added successfully!", "success");
        fetchDoctors();
      }
      setShowModal(false);
    } catch (err) {
      addToast(
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.message ||
        "Failed",
        "error",
      );
    }
  };



  const handleDelete = async (id) => {
    if (!window.confirm("Delete this doctor?")) return;
    try {
      await deleteDoctorAPI(id);
      addToast("Doctor deleted", "success");
      fetchDoctors();
    } catch (err) {
      addToast(err.response?.data?.message || "Delete failed", "error");
    }
  };

  const handleAptAction = async (id, status) => {
    try {
      await updateAppointmentAPI(id, { status });
      const msg =
        status === "completed"
          ? "Appointment completed — Bill auto-generated!"
          : `Appointment ${status}`;
      addToast(msg, "success");
      fetchMyApts();
    } catch (err) {
      addToast(err.response?.data?.message || "Update failed", "error");
    }
  };

  const openPresc = (patId) => {
    setSelectedPatientId(patId);
    setPrescData({
      diagnosis: "",
      notes: "",
      medicines: [{ name: "", dosage: "", duration: "" }],
    });
    setShowPrescModal(true);
  };

  const addMed = () =>
    setPrescData({
      ...prescData,
      medicines: [
        ...prescData.medicines,
        { name: "", dosage: "", duration: "" },
      ],
    });
  const removeMed = (i) =>
    setPrescData({
      ...prescData,
      medicines: prescData.medicines.filter((_, idx) => idx !== i),
    });
  const updateMed = (i, f, v) => {
    const m = [...prescData.medicines];
    m[i][f] = v;
    setPrescData({ ...prescData, medicines: m });
  };

  const handlePresc = async (e) => {
    e.preventDefault();
    try {
      await addPrescriptionAPI(selectedPatientId, prescData);
      addToast("Prescription added successfully", "success");
      setShowPrescModal(false);
    } catch (err) {
      addToast(err.response?.data?.message || "Failed", "error");
    }
  };

  const columns = [
    {
      header: "Name",
      render: (r) => r.userId?.name || "—",
      sortable: true,
      sortKey: "name",
    },
    { header: "Specialization", accessor: "specialization", sortable: true },
    {
      header: "Experience",
      render: (r) => `${r.experience} yrs`,
      sortable: true,
    },
    { header: "Fees", render: (r) => `₹${r.fees}`, sortable: true },
    { header: "Phone", accessor: "phone" },
    {
      header: "Status",
      render: (r) =>
        r.isAvailable ? (
          <span className="status-badge status-completed">Available</span>
        ) : (
          <span className="status-badge status-cancelled">Unavailable</span>
        ),
    },
  ];

  // ========= DOCTOR OWN PROFILE =========
  if (user.role === "doctor") {
    if (loading)
      return (
        <div className="doctor-page">
          <ProfileSkeleton />
        </div>
      );

    return (
      <div className="doctor-page">
        <div className="page-title">
          <h1>
            <FiUserPlus /> My Profile
          </h1>
        </div>

        {!myProfile ? (
          <div className="empty-state">
            <div className="empty-icon">👨‍⚕️</div>
            <h3>Profile Not Created</h3>
            <p>
              Your admin needs to create your doctor profile. Contact the admin.
            </p>
          </div>
        ) : (
          <>
            <div className="doc-profile-card">
              <div className="profile-top">
                <div className="avatar-lg">
                  {user.name?.charAt(0)?.toUpperCase()}
                </div>
                <div className="profile-top-info">
                  <h2>{user.name}</h2>
                  <p className="text-muted">
                    {myProfile.specialization} • {myProfile.qualification}
                  </p>
                </div>
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => openEdit(myProfile)}
                >
                  <FiEdit /> Edit Profile
                </button>
              </div>
              <div className="info-grid">
                <div className="info-item">
                  <label>Experience</label>
                  <span>{myProfile.experience} years</span>
                </div>
                <div className="info-item">
                  <label>Fees</label>
                  <span>₹{myProfile.fees}</span>
                </div>
                <div className="info-item">
                  <label>Phone</label>
                  <span>{myProfile.phone}</span>
                </div>
                <div className="info-item">
                  <label>Department</label>
                  <span>{myProfile.department}</span>
                </div>
                <div className="info-item">
                  <label>Patients Served</label>
                  <span>{myProfile.totalPatients}</span>
                </div>
                <div className="info-item">
                  <label>Status</label>
                  <span>
                    {myProfile.isAvailable ? "✅ Available" : "❌ Unavailable"}
                  </span>
                </div>
              </div>
              {slots.length > 0 && (
                <div className="slots-display">
                  <h4>Available Slots</h4>
                  <div className="slot-tags">
                    {slots.map((s, i) => (
                      <span key={i} className="slot-tag">
                        {s.day}: {s.startTime}–{s.endTime} (max{" "}
                        {s.maxPatients || 10})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="section-card">
              <h3>📅 My Appointments ({myApts.length})</h3>
              <div className="apt-cards-list">
                {myApts.map((a) => (
                  <div
                    key={a._id}
                    className={`apt-row-card border-${a.status}`}
                  >
                    <div className="apt-info-row">
                      <div>
                        <strong>{a.patientId?.userId?.name || "N/A"}</strong>
                        <p className="text-muted">{a.reason}</p>
                      </div>
                      <div className="apt-meta">
                        <span>📅 {new Date(a.date).toLocaleDateString()}</span>
                        <span>⏰ {a.time}</span>
                        <span className={`status-badge status-${a.status}`}>
                          {a.status}
                        </span>
                      </div>
                    </div>
                    <div className="apt-row-actions">
                      {a.status === "pending" && (
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => handleAptAction(a._id, "approved")}
                        >
                          <FiCheck /> Approve
                        </button>
                      )}
                      {a.status === "approved" && (
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => handleAptAction(a._id, "completed")}
                        >
                          <FiCheck /> Complete
                        </button>
                      )}
                      {a.status === "approved" && a.patientId && (
                        <button
                          className="btn btn-warning btn-sm"
                          onClick={() => openPresc(a.patientId._id)}
                        >
                          <FiFileText /> Prescribe
                        </button>
                      )}
                      {["pending", "approved"].includes(a.status) && (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleAptAction(a._id, "cancelled")}
                        >
                          <FiX /> Cancel
                        </button>
                      )}
                      {a.billGenerated && (
                        <span className="bill-auto-badge">💰 Billed</span>
                      )}
                    </div>
                  </div>
                ))}
                {myApts.length === 0 && (
                  <p className="text-muted center">No appointments yet</p>
                )}
              </div>
            </div>
          </>
        )}

        {/* Edit Profile Modal */}
        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          title="Edit Profile"
          size="large"
        >
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Specialization *</label>
                <input
                  name="specialization"
                  value={formData.specialization}
                  onChange={handleChange}
                  required
                />
              </div>
              <div className="form-group">
                <label>Qualification *</label>
                <input
                  name="qualification"
                  value={formData.qualification}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Experience (years) *</label>
                <input
                  type="number"
                  name="experience"
                  value={formData.experience}
                  onChange={handleChange}
                  required
                  min="0"
                />
              </div>
              <div className="form-group">
                <label>Fees (₹) *</label>
                <input
                  type="number"
                  name="fees"
                  value={formData.fees}
                  onChange={handleChange}
                  required
                  min="0"
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Phone *</label>
                <input
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  required
                  pattern="[0-9]{10}"
                />
              </div>
              <div className="form-group">
                <label>Department</label>
                <input
                  name="department"
                  value={formData.department}
                  onChange={handleChange}
                />
              </div>
            </div>
            <div className="slots-section">
              <div className="slots-head">
                <label>Available Slots</label>
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={addSlot}
                >
                  <FiPlus /> Add Slot
                </button>
              </div>
              {slots.map((s, i) => (
                <div key={i} className="slot-form-row">
                  <select
                    value={s.day}
                    onChange={(e) => updateSlot(i, "day", e.target.value)}
                  >
                    {DAYS.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                  <input
                    type="time"
                    value={s.startTime}
                    onChange={(e) => updateSlot(i, "startTime", e.target.value)}
                  />
                  <input
                    type="time"
                    value={s.endTime}
                    onChange={(e) => updateSlot(i, "endTime", e.target.value)}
                  />
                  <input
                    type="number"
                    value={s.maxPatients || 10}
                    onChange={(e) =>
                      updateSlot(i, "maxPatients", e.target.value)
                    }
                    min="1"
                    max="50"
                    placeholder="Max"
                    style={{ width: 70 }}
                  />
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => removeSlot(i)}
                  >
                    ✕
                  </button>
                </div>
              ))}
              {slots.length === 0 && (
                <p className="text-muted">
                  No slots configured. Add slots so patients can book.
                </p>
              )}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Update Profile
              </button>
            </div>
          </form>
        </Modal>

        {/* Prescription Modal */}
        <Modal
          isOpen={showPrescModal}
          onClose={() => setShowPrescModal(false)}
          title="Add Prescription"
          size="large"
        >
          <form onSubmit={handlePresc}>
            <div className="form-group">
              <label>Diagnosis *</label>
              <input
                value={prescData.diagnosis}
                onChange={(e) =>
                  setPrescData({ ...prescData, diagnosis: e.target.value })
                }
                required
                placeholder="Enter diagnosis"
              />
            </div>
            <div className="slots-section">
              <div className="slots-head">
                <label>Medicines</label>
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  onClick={addMed}
                >
                  <FiPlus /> Medicine
                </button>
              </div>
              {prescData.medicines.map((m, i) => (
                <div key={i} className="slot-form-row">
                  <input
                    placeholder="Medicine name"
                    value={m.name}
                    onChange={(e) => updateMed(i, "name", e.target.value)}
                    required
                  />
                  <input
                    placeholder="Dosage (e.g., 500mg)"
                    value={m.dosage}
                    onChange={(e) => updateMed(i, "dosage", e.target.value)}
                    required
                  />
                  <input
                    placeholder="Duration (e.g., 7 days)"
                    value={m.duration}
                    onChange={(e) => updateMed(i, "duration", e.target.value)}
                    required
                  />
                  {prescData.medicines.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => removeMed(i)}
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea
                value={prescData.notes}
                onChange={(e) =>
                  setPrescData({ ...prescData, notes: e.target.value })
                }
                rows="2"
                placeholder="Additional notes"
              />
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowPrescModal(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Add Prescription
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // ========= ADMIN / PATIENT LIST VIEW =========
  return (
    <div className="doctor-page">
      <div className="page-header-bar">
        <h1>
          <FiUserPlus /> Doctors <span className="count-badge">{total}</span>
        </h1>
        <div className="header-actions">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              fetchDoctors();
            }}
            className="search-bar"
          >
            <FiSearch className="search-icon" />
            <input
              placeholder="Search doctors..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </form>
          {user.role === "admin" && (
            <button className="btn btn-success" onClick={openAdd}>
              <FiPlus /> Add Doctor
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : (
        <>
          <Table
            columns={columns}
            data={doctors}
            actions={
              user.role === "admin"
                ? (r) => (
                  <>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => openEdit(r)}
                    >
                      <FiEdit />
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(r._id)}
                    >
                      <FiTrash2 />
                    </button>
                  </>
                )
                : null
            }
          />
          {totalPages > 1 && (
            <div className="pagination">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <FiChevronLeft />
              </button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const p = i + Math.max(1, page - 2);
                if (p > totalPages) return null;
                return (
                  <button
                    key={p}
                    className={page === p ? "active" : ""}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                );
              })}
              <span>of {totalPages}</span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                <FiChevronRight />
              </button>
            </div>
          )}
        </>
      )}

      {/* Add / Edit Doctor Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingDoc ? "Edit Doctor" : "Add Doctor"}
        size="large"
      >
        <form onSubmit={handleSubmit}>
          {/* Account fields — only shown when adding a new doctor */}
          {!editingDoc && (
            <>
              <p className="form-info" style={{ marginBottom: 12, color: 'var(--text-muted, #888)', fontSize: 13 }}>
                Fill in the login credentials and professional details to add a new doctor in one step.
              </p>
              <div className="form-row">
                <div className="form-group">
                  <label>Full Name *</label>
                  <input
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    placeholder="Dr. John Smith"
                  />
                </div>
                <div className="form-group">
                  <label>Username *</label>
                  <input
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    required
                    minLength={3}
                    placeholder="drjohn (lowercase)"
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Email *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    placeholder="doctor@hospital.com"
                  />
                </div>
                <div className="form-group">
                  <label>Password *</label>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    minLength={6}
                    placeholder="Min 6 characters"
                  />
                </div>
              </div>
              <hr style={{ margin: "12px 0", opacity: 0.3 }} />
            </>
          )}

          {/* Profile fields */}
          <div className="form-row">
            <div className="form-group">
              <label>Specialization *</label>
              <input
                name="specialization"
                value={formData.specialization}
                onChange={handleChange}
                required
                placeholder="e.g. Cardiology"
              />
            </div>
            <div className="form-group">
              <label>Qualification *</label>
              <input
                name="qualification"
                value={formData.qualification}
                onChange={handleChange}
                required
                placeholder="e.g. MBBS, MD"
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Experience (years) *</label>
              <input
                type="number"
                name="experience"
                value={formData.experience}
                onChange={handleChange}
                required
                min="0"
              />
            </div>
            <div className="form-group">
              <label>Fees (₹) *</label>
              <input
                type="number"
                name="fees"
                value={formData.fees}
                onChange={handleChange}
                required
                min="0"
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Phone * (10 digits)</label>
              <input
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                required
                pattern="[0-9]{10}"
                placeholder="9876543210"
              />
            </div>
            <div className="form-group">
              <label>Department</label>
              <input
                name="department"
                value={formData.department}
                onChange={handleChange}
                placeholder="e.g. General"
              />
            </div>
          </div>

          {/* Slots */}
          <div className="slots-section">
            <div className="slots-head">
              <label>Available Slots</label>
              <button
                type="button"
                className="btn btn-success btn-sm"
                onClick={addSlot}
              >
                <FiPlus /> Add Slot
              </button>
            </div>
            {slots.map((s, i) => (
              <div key={i} className="slot-form-row">
                <select
                  value={s.day}
                  onChange={(e) => updateSlot(i, "day", e.target.value)}
                >
                  {DAYS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
                <input
                  type="time"
                  value={s.startTime}
                  onChange={(e) => updateSlot(i, "startTime", e.target.value)}
                />
                <input
                  type="time"
                  value={s.endTime}
                  onChange={(e) => updateSlot(i, "endTime", e.target.value)}
                />
                <input
                  type="number"
                  value={s.maxPatients || 10}
                  onChange={(e) => updateSlot(i, "maxPatients", e.target.value)}
                  min="1"
                  style={{ width: 70 }}
                  placeholder="Max"
                />
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => removeSlot(i)}
                >
                  ✕
                </button>
              </div>
            ))}
            {slots.length === 0 && (
              <p className="text-muted">No slots configured. Add slots so patients can book.</p>
            )}
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowModal(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {editingDoc ? "Update Doctor" : "Add Doctor"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default DoctorPage;
