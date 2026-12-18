import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  getAllBillsAPI, createBillAPI, updateBillAPI, deleteBillAPI,
  getAllPatientsAPI, getAllDoctorsAPI, getAllAppointmentsAPI,
  createRazorpayOrderAPI, verifyPaymentAPI
} from '../../services/api';
import Modal from '../../components/common/Modal';
import PaymentGatewayModal from '../../components/common/PaymentGatewayModal';
import Table from '../../components/common/Table';
import { CardSkeleton, TableSkeleton } from '../../components/common/Skeleton';
import { FiPlus, FiEye, FiTrash2, FiDollarSign, FiCheckCircle, FiPrinter, FiChevronLeft, FiChevronRight, FiCreditCard } from 'react-icons/fi';
import './Billing.css';

const BillingPage = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [bills, setBills] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [completedApts, setCompletedApts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showInvoice, setShowInvoice] = useState(null);
  const [filterStatus, setFilterStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [payingBillId, setPayingBillId] = useState(null);
  const [demoSession, setDemoSession] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [formData, setFormData] = useState({
    patientId: '', doctorId: '', appointmentId: '', amount: 0, discount: 0, tax: 0,
    items: [{ description: '', amount: 0 }]
  });

  const fetchBills = useCallback(async () => {
    setLoading(true);
    try {
      const p = { page, limit: 20 };
      if (filterStatus) p.status = filterStatus;
      const res = await getAllBillsAPI(p);
      setBills(res.data.bills || res.data);
      setTotal(res.data.total || (res.data.bills || res.data).length);
      setTotalPages(res.data.pages || 1);
    } catch { addToast('Failed to load bills', 'error'); }
    finally { setLoading(false); }
  }, [filterStatus, page, addToast]);

  useEffect(() => {
    fetchBills();
    if (user.role === 'admin') {
      getAllPatientsAPI({}).then(r => setPatients(r.data.patients || r.data)).catch(() => {});
      getAllDoctorsAPI({}).then(r => setDoctors(r.data.doctors || r.data)).catch(() => {});
      getAllAppointmentsAPI({ status: 'completed' }).then(r => {
        const allApts = r.data.appointments || r.data;
        setCompletedApts(allApts.filter(a => !a.billGenerated));
      }).catch(() => {});
    }
  }, [fetchBills, user.role]);

  const handleChange = e => setFormData({ ...formData, [e.target.name]: e.target.value });

  const addItem = () => setFormData({ ...formData, items: [...formData.items, { description: '', amount: 0 }] });
  const removeItem = i => {
    const items = formData.items.filter((_, idx) => idx !== i);
    const t = items.reduce((s, it) => s + Number(it.amount), 0);
    setFormData({ ...formData, items, amount: t });
  };
  const updateItem = (i, f, v) => {
    const items = [...formData.items];
    items[i][f] = f === 'amount' ? Number(v) : v;
    const t = items.reduce((s, it) => s + Number(it.amount), 0);
    setFormData({ ...formData, items, amount: t });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    try {
      await createBillAPI({ ...formData, paymentMethod: 'cash' });
      addToast('Bill created successfully', 'success');
      setShowModal(false);
      setFormData({ patientId: '', doctorId: '', appointmentId: '', amount: 0, discount: 0, tax: 0, items: [{ description: '', amount: 0 }] });
      fetchBills();
    } catch (err) {
      addToast(err.response?.data?.message || err.response?.data?.errors?.[0]?.message || 'Failed', 'error');
    }
  };

  const handlePay = async id => {
    try {
      await updateBillAPI(id, { status: 'paid' });
      addToast('Bill marked as paid! 💰', 'success');
      fetchBills();
    } catch (err) { addToast(err.response?.data?.message || 'Failed', 'error'); }
  };

  const completeVerification = async payload => {
    const verifyRes = await verifyPaymentAPI(payload);
    addToast('Online payment successful! 🎉', 'success');
    if (showInvoice && showInvoice._id === payload.billId && verifyRes.data?.bill) {
      setShowInvoice(verifyRes.data.bill);
    }
    fetchBills();
  };

  const handleOnlinePayment = async bill => {
    setPayingBillId(bill._id);
    try {
      const { data } = await createRazorpayOrderAPI({ billId: bill._id });

      // Built-in Demo Payment Gateway when Razorpay keys are not configured
      if (data.mode === 'demo') {
        setDemoSession({
          ...data,
          patientName: bill.patientId?.userId?.name || user?.name || ''
        });
        setPayingBillId(null);
        return;
      }

      if (!window.Razorpay) {
        addToast('Payment gateway failed to load. Please refresh and try again.', 'error');
        setPayingBillId(null);
        return;
      }

      const key = data.key || process.env.REACT_APP_RAZORPAY_KEY_ID;
      if (!key) {
        addToast('Razorpay key missing. Configure RAZORPAY_KEY_ID in backend .env', 'error');
        setPayingBillId(null);
        return;
      }

      const options = {
        key,
        amount: data.amount,
        currency: data.currency || 'INR',
        name: process.env.REACT_APP_HOSPITAL_NAME || 'City General Hospital',
        description: `Payment for Invoice ${bill.invoiceNumber || ''}`,
        order_id: data.orderId,
        handler: async response => {
          try {
            await completeVerification({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              billId: bill._id,
              paymentMethod: 'online'
            });
          } catch (err) {
            addToast(err.response?.data?.message || 'Payment verification failed', 'error');
          } finally {
            setPayingBillId(null);
          }
        },
        modal: {
          ondismiss: () => setPayingBillId(null)
        },
        prefill: {
          name: bill.patientId?.userId?.name || user?.name || '',
          email: bill.patientId?.userId?.email || user?.email || ''
        },
        theme: {
          color: '#3182ce'
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', response => {
        addToast(response.error?.description || 'Payment failed', 'error');
        setPayingBillId(null);
      });
      rzp.open();
    } catch (err) {
      addToast(err.response?.data?.message || 'Could not initiate online payment', 'error');
      setPayingBillId(null);
    }
  };

  const handleDelete = async id => {
    if (!window.confirm('Delete this bill?')) return;
    try {
      await deleteBillAPI(id);
      addToast('Bill deleted', 'success');
      fetchBills();
    } catch (err) { addToast(err.response?.data?.message || 'Failed', 'error'); }
  };

  const totalBilled = bills.filter(b => b.status !== 'cancelled').reduce((s, b) => s + (b.finalAmount || b.amount || 0), 0);
  const totalPaid = bills.filter(b => b.status === 'paid').reduce((s, b) => s + (b.finalAmount || b.amount || 0), 0);
  const totalPending = bills.filter(b => b.status === 'pending').reduce((s, b) => s + (b.finalAmount || b.amount || 0), 0);

  const formatPaymentMethod = method => {
    const map = {
      online: '💳 Online',
      card: '💳 Card',
      upi: '📱 UPI',
      cash: '💵 Cash'
    };
    return map[method] || '💵 Cash';
  };

  const columns = [
    { header: 'Invoice', render: r => <code>{r.invoiceNumber?.slice(0, 20) || '—'}</code>, width: '180px' },
    { header: 'Patient', render: r => r.patientId?.userId?.name || '—', sortable: true, sortKey: 'patient' },
    { header: 'Doctor', render: r => r.doctorId?.userId?.name || '—' },
    { header: 'Amount', render: r => `₹${(r.finalAmount || r.amount || 0).toLocaleString()}`, sortable: true, sortKey: 'finalAmount' },
    { header: 'Payment', render: r => formatPaymentMethod(r.paymentMethod), width: '110px' },
    { header: 'Status', render: r => <span className={`status-badge status-${r.status}`}>{r.status}</span>, width: '100px' },
    { header: 'Date', render: r => new Date(r.createdAt).toLocaleDateString(), sortable: true, sortKey: 'createdAt', width: '110px' }
  ];

  return (
    <div className="billing-page">
      <div className="page-header-bar">
        <h1><FiDollarSign /> Billing <span className="count-badge">{total}</span></h1>
        <div className="header-actions">
          <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }} className="filter-select">
            <option value="">All Bills</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="cancelled">Cancelled</option>
          </select>
          {user.role === 'admin' && (
            <button className="btn btn-success" onClick={() => setShowModal(true)}><FiPlus /> New Bill</button>
          )}
        </div>
      </div>

      {/* Revenue Summary */}
      {loading ? <CardSkeleton count={4} /> : (
        <div className="billing-stats">
          <div className="bill-stat"><p className="bill-stat-label">Total Billed</p><p className="bill-stat-val">₹{totalBilled.toLocaleString()}</p></div>
          <div className="bill-stat"><p className="bill-stat-label">Collected</p><p className="bill-stat-val green">₹{totalPaid.toLocaleString()}</p></div>
          <div className="bill-stat"><p className="bill-stat-label">Pending</p><p className="bill-stat-val orange">₹{totalPending.toLocaleString()}</p></div>
          <div className="bill-stat"><p className="bill-stat-label">Total Bills</p><p className="bill-stat-val">{total}</p></div>
        </div>
      )}

      {loading ? <TableSkeleton rows={6} cols={7} /> : (
        <>
          <Table columns={columns} data={bills} actions={r => (
            <>
              <button className="btn btn-primary btn-sm" onClick={() => setShowInvoice(r)} title="View Invoice"><FiEye /></button>
              {user.role === 'patient' && r.status === 'pending' && (
                <button
                  className="btn btn-primary btn-sm"
                  onClick={() => handleOnlinePayment(r)}
                  disabled={payingBillId === r._id}
                  title="Pay Online via UPI / Card"
                >
                  <FiCreditCard /> {payingBillId === r._id ? 'Opening...' : 'Pay Online'}
                </button>
              )}
              {user.role === 'admin' && r.status === 'pending' && (
                <button className="btn btn-success btn-sm" onClick={() => handlePay(r._id)} title="Mark Paid (Cash)"><FiCheckCircle /> Cash Paid</button>
              )}
              {user.role === 'admin' && (
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(r._id)} title="Delete"><FiTrash2 /></button>
              )}
            </>
          )} />

          {totalPages > 1 && (
            <div className="pagination">
              <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page===1}><FiChevronLeft /></button>
              {Array.from({length: Math.min(totalPages, 5)}, (_, i) => {
                const p = i + Math.max(1, page - 2);
                if (p > totalPages) return null;
                return <button key={p} className={page===p?'active':''} onClick={() => setPage(p)}>{p}</button>;
              })}
              <span>of {totalPages}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p+1))} disabled={page===totalPages}><FiChevronRight /></button>
            </div>
          )}
        </>
      )}

      {/* Create Bill Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Generate Bill" size="large">
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group"><label>Patient *</label><select name="patientId" value={formData.patientId} onChange={handleChange} required><option value="">Select</option>{patients.map(p => <option key={p._id} value={p._id}>{p.userId?.name}</option>)}</select></div>
            <div className="form-group"><label>Doctor *</label><select name="doctorId" value={formData.doctorId} onChange={handleChange} required><option value="">Select</option>{doctors.map(d => <option key={d._id} value={d._id}>Dr. {d.userId?.name}</option>)}</select></div>
          </div>
          <div className="form-group"><label>Appointment *</label><select name="appointmentId" value={formData.appointmentId} onChange={handleChange} required><option value="">Select completed appointment</option>{completedApts.map(a => <option key={a._id} value={a._id}>{a.patientId?.userId?.name} — {new Date(a.date).toLocaleDateString()} {a.time}</option>)}</select></div>

          <div className="slots-section">
            <div className="slots-head"><label>Bill Items</label><button type="button" className="btn btn-success btn-sm" onClick={addItem}><FiPlus /> Item</button></div>
            {formData.items.map((item, i) => (
              <div key={i} className="slot-form-row">
                <input placeholder="Description" value={item.description} onChange={e => updateItem(i, 'description', e.target.value)} required style={{ flex: 2 }} />
                <input type="number" placeholder="₹ Amount" value={item.amount} onChange={e => updateItem(i, 'amount', e.target.value)} required min="0" />
                {formData.items.length > 1 && <button type="button" className="btn btn-danger btn-sm" onClick={() => removeItem(i)}>✕</button>}
              </div>
            ))}
          </div>

          <div className="form-row">
            <div className="form-group"><label>Discount (₹)</label><input type="number" name="discount" value={formData.discount} onChange={handleChange} min="0" /></div>
            <div className="form-group"><label>Tax (₹)</label><input type="number" name="tax" value={formData.tax} onChange={handleChange} min="0" /></div>
          </div>
          <div className="form-group"><label>Payment Method</label><input value="Cash / Online (Pay after generation)" disabled /></div>
          <div className="bill-total"><strong>Total: ₹{Math.max(0, formData.amount - Number(formData.discount) + Number(formData.tax)).toLocaleString()}</strong></div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button type="submit" className="btn btn-primary">Generate Bill</button>
          </div>
        </form>
      </Modal>

      {/* Invoice View */}
      <Modal isOpen={!!showInvoice} onClose={() => setShowInvoice(null)} title="Invoice" size="medium">
        {showInvoice && (
          <div className="invoice" id="invoice-print">
            <div className="invoice-top">
              <div><h2>🏥 {process.env.REACT_APP_HOSPITAL_NAME || 'City General Hospital'}</h2><p className="text-muted">123 Healthcare Avenue, Medical City</p></div>
              <div className="invoice-meta"><p><strong>Invoice:</strong> {showInvoice.invoiceNumber}</p><p><strong>Date:</strong> {new Date(showInvoice.createdAt).toLocaleDateString()}</p><p><span className={`status-badge status-${showInvoice.status}`}>{showInvoice.status}</span></p></div>
            </div>
            <div className="invoice-parties">
              <div><p className="inv-label">BILL TO</p><p className="inv-name">{showInvoice.patientId?.userId?.name}</p><p className="text-muted">{showInvoice.patientId?.userId?.email}</p></div>
              <div><p className="inv-label">DOCTOR</p><p className="inv-name">Dr. {showInvoice.doctorId?.userId?.name}</p></div>
            </div>
            <table className="invoice-tbl">
              <thead><tr><th>#</th><th>Description</th><th style={{textAlign:'right'}}>Amount</th></tr></thead>
              <tbody>
                {showInvoice.items?.map((it, i) => <tr key={i}><td>{i+1}</td><td>{it.description}</td><td style={{textAlign:'right'}}>₹{it.amount?.toLocaleString()}</td></tr>)}
                {showInvoice.discount > 0 && <tr className="subtotal-row"><td colSpan="2">Discount</td><td style={{textAlign:'right'}}>-₹{showInvoice.discount}</td></tr>}
                {showInvoice.tax > 0 && <tr className="subtotal-row"><td colSpan="2">Tax</td><td style={{textAlign:'right'}}>+₹{showInvoice.tax}</td></tr>}
                <tr className="total-row"><td colSpan="2"><strong>TOTAL</strong></td><td style={{textAlign:'right'}}><strong>₹{(showInvoice.finalAmount || showInvoice.amount || 0).toLocaleString()}</strong></td></tr>
              </tbody>
            </table>
            <p className="invoice-payment">
              Payment Method: <strong>{formatPaymentMethod(showInvoice.paymentMethod)}</strong>
              {showInvoice.razorpayPaymentId && (
                <> · <span>Txn ID: <code>{showInvoice.razorpayPaymentId}</code></span></>
              )}
            </p>
            {showInvoice.paidDate && <p className="text-muted" style={{textAlign:'center'}}>✅ Paid on: {new Date(showInvoice.paidDate).toLocaleDateString()}</p>}
            <div className="invoice-footer" style={{ gap: '10px', flexWrap: 'wrap' }}>
              {user.role === 'patient' && showInvoice.status === 'pending' && (
                <button
                  className="btn btn-success"
                  onClick={() => handleOnlinePayment(showInvoice)}
                  disabled={payingBillId === showInvoice._id}
                >
                  <FiCreditCard /> {payingBillId === showInvoice._id ? 'Opening Checkout...' : 'Pay Online Now'}
                </button>
              )}
              <button className="btn btn-primary" onClick={() => window.print()}><FiPrinter /> Print Invoice</button>
            </div>
          </div>
        )}
      </Modal>

      {/* Built-in Demo Payment Gateway Modal */}
      <PaymentGatewayModal
        isOpen={!!demoSession}
        onClose={() => setDemoSession(null)}
        session={demoSession}
        onComplete={completeVerification}
      />
    </div>
  );
};

export default BillingPage;