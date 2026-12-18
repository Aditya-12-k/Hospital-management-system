import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getEmergencyContactsAPI, createEmergencyContactAPI, deleteEmergencyContactAPI } from '../../services/api';
import Modal from '../../components/common/Modal';
import { FiPhone, FiPlus, FiTrash2, FiShield, FiHeart, FiAlertTriangle } from 'react-icons/fi';
import './Emergency.css';

const categoryIcons = {
  ambulance: '🚑', police: '🚔', fire: '🚒', hospital: '🏥',
  blood_bank: '🩸', poison_control: '☠️', disaster: '🌊',
  mental_health: '🧠', women_helpline: '👩', child_helpline: '👶', other: '📞'
};

const categoryLabels = {
  ambulance: 'Ambulance', police: 'Police', fire: 'Fire Brigade', hospital: 'Hospital',
  blood_bank: 'Blood Bank', poison_control: 'Poison Control', disaster: 'Disaster',
  mental_health: 'Mental Health', women_helpline: 'Women Helpline', child_helpline: 'Child Helpline', other: 'Other'
};

const EmergencyPage = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [contacts, setContacts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({ name: '', number: '', category: 'ambulance', description: '', priority: 5 });

  const fetchContacts = useCallback(async () => {
    try {
      const p = {};
      if (filter) p.category = filter;
      const res = await getEmergencyContactsAPI(p);
      setContacts(res.data);
    } catch { addToast('Failed to load', 'error'); }
    finally { setLoading(false); }
  }, [filter, addToast]);

  useEffect(() => { fetchContacts(); }, [fetchContacts]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await createEmergencyContactAPI(formData);
      addToast('Emergency contact added', 'success');
      setShowModal(false);
      setFormData({ name: '', number: '', category: 'ambulance', description: '', priority: 5 });
      fetchContacts();
    } catch (err) { addToast(err.response?.data?.message || 'Failed', 'error'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete?')) return;
    try { await deleteEmergencyContactAPI(id); addToast('Deleted', 'success'); fetchContacts(); }
    catch { addToast('Failed', 'error'); }
  };

  const grouped = contacts.reduce((acc, c) => {
    if (!acc[c.category]) acc[c.category] = [];
    acc[c.category].push(c);
    return acc;
  }, {});

  if (loading) return <div className="loading">Loading...</div>;

  return (
    <div className="emergency-page">
      <div className="page-header-bar">
        <h1><FiPhone /> Emergency Numbers</h1>
        <div className="header-actions">
          <select value={filter} onChange={e => setFilter(e.target.value)} className="filter-select">
            <option value="">All Categories</option>
            {Object.entries(categoryLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {user.role === 'admin' && (
            <button className="btn btn-danger" onClick={() => setShowModal(true)}>
              <FiPlus /> Add Number
            </button>
          )}
        </div>
      </div>

      <div className="emergency-banner">
        <div className="banner-content">
          <FiAlertTriangle size={32} />
          <div>
            <h3>In case of emergency, dial 112</h3>
            <p>Unified Emergency Number — Available 24/7 across India</p>
          </div>
        </div>
      </div>

      <div className="emergency-grid">
        {Object.entries(grouped).map(([cat, items]) => (
          <div key={cat} className="emergency-category">
            <h3>{categoryIcons[cat]} {categoryLabels[cat] || cat}</h3>
            <div className="emergency-cards">
              {items.map(c => (
                <div key={c._id} className="emergency-card">
                  <div className="ec-left">
                    <span className="ec-icon">{categoryIcons[c.category]}</span>
                    <div>
                      <h4>{c.name}</h4>
                      {c.description && <p className="text-muted">{c.description}</p>}
                    </div>
                  </div>
                  <div className="ec-right">
                    <a href={`tel:${c.number}`} className="ec-number">
                      <FiPhone /> {c.number}
                    </a>
                    {user.role === 'admin' && (
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(c._id)}>
                        <FiTrash2 />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {contacts.length === 0 && <p className="text-muted center">No emergency contacts found</p>}
      </div>

      <div className="emergency-tips section-card">
        <h3><FiShield /> Safety Tips</h3>
        <ul>
          <li><FiHeart /> Keep emergency numbers saved on your phone</li>
          <li><FiHeart /> Know your blood group and allergies</li>
          <li><FiHeart /> Keep a first aid kit at home and workplace</li>
          <li><FiHeart /> Learn basic CPR and first aid</li>
          <li><FiHeart /> Stay calm during emergencies and provide clear information</li>
        </ul>
      </div>

      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Add Emergency Number">
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label>Name *</label><input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} required /></div>
          <div className="form-row">
            <div className="form-group"><label>Number *</label><input value={formData.number} onChange={e => setFormData({ ...formData, number: e.target.value })} required /></div>
            <div className="form-group"><label>Category *</label><select value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })}>{Object.entries(categoryLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          </div>
          <div className="form-group"><label>Description</label><input value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} /></div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-danger">Add Contact</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default EmergencyPage;