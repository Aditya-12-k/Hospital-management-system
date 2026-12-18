import React, { useState, useEffect } from 'react';
import { FiX, FiCreditCard, FiSmartphone, FiGlobe, FiShield, FiCheckCircle, FiZap } from 'react-icons/fi';
import './PaymentGatewayModal.css';

const BANKS = ['State Bank of India (SBI)', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank'];

const PaymentGatewayModal = ({ isOpen, onClose, session, onComplete }) => {
  const [tab, setTab] = useState('upi');
  const [upiId, setUpiId] = useState('success@razorpay');
  const [cardNumber, setCardNumber] = useState('4111 1111 1111 1111');
  const [expiry, setExpiry] = useState('12/35');
  const [cvv, setCvv] = useState('123');
  const [cardName, setCardName] = useState('');
  const [bank, setBank] = useState(BANKS[0]);
  const [stage, setStage] = useState('form'); // form | processing | success
  const [txnId, setTxnId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && session) {
      setStage('form');
      setError('');
      setTxnId('');
      setCardName(session.patientName || 'Patient');
    }
  }, [isOpen, session]);

  if (!isOpen || !session) return null;

  const amountInRupees = Math.round((session.amount || 0) / 100);

  const handlePaySubmit = async e => {
    e.preventDefault();
    setError('');

    if (tab === 'upi' && !upiId.includes('@')) {
      setError('Valid UPI ID daalein (e.g. success@razorpay)');
      return;
    }
    if (tab === 'card') {
      const digits = cardNumber.replace(/\s+/g, '');
      if (digits.length < 12 || !expiry.trim() || cvv.trim().length < 3) {
        setError('Valid card details daalein (ya Test Card use karein)');
        return;
      }
    }

    setStage('processing');
    const generatedPayId = `pay_demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const methodToSave = tab === 'upi' ? 'upi' : tab === 'card' ? 'card' : 'online';

    // Realistic gateway processing delay
    setTimeout(async () => {
      try {
        await onComplete({
          razorpay_order_id: session.orderId,
          razorpay_payment_id: generatedPayId,
          razorpay_signature: 'demo_verified',
          billId: session.billId,
          paymentMethod: methodToSave
        });
        setTxnId(generatedPayId);
        setStage('success');
        setTimeout(() => {
          onClose();
        }, 1400);
      } catch (err) {
        setStage('form');
        setError(err?.response?.data?.message || 'Payment verification failed');
      }
    }, 1100);
  };

  return (
    <div className="pg-overlay" onClick={stage === 'processing' ? undefined : onClose}>
      <div className="pg-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="pg-header">
          <div className="pg-brand">
            <div className="pg-logo">🏥</div>
            <div>
              <h4>{process.env.REACT_APP_HOSPITAL_NAME || 'City General Hospital'}</h4>
              <p>{session.invoiceNumber || 'Medical Bill Payment'}</p>
            </div>
          </div>
          <div className="pg-header-right">
            <span className="pg-test-badge">TEST MODE</span>
            {stage !== 'processing' && (
              <button type="button" className="pg-close" onClick={onClose} aria-label="Close">
                <FiX size={18} />
              </button>
            )}
          </div>
        </div>

        {/* Amount Bar */}
        <div className="pg-amount-bar">
          <span>Payable Amount</span>
          <strong>₹{amountInRupees.toLocaleString()}</strong>
        </div>

        {stage === 'processing' && (
          <div className="pg-state-box">
            <div className="pg-spinner" />
            <h4>Processing Payment...</h4>
            <p>Do not refresh or close this window</p>
          </div>
        )}

        {stage === 'success' && (
          <div className="pg-state-box pg-success">
            <FiCheckCircle size={48} className="pg-success-icon" />
            <h4>Payment Successful!</h4>
            <p>Transaction ID: <code>{txnId}</code></p>
          </div>
        )}

        {stage === 'form' && (
          <form onSubmit={handlePaySubmit} className="pg-body">
            {/* Tabs */}
            <div className="pg-tabs">
              <button
                type="button"
                className={`pg-tab ${tab === 'upi' ? 'active' : ''}`}
                onClick={() => { setTab('upi'); setError(''); }}
              >
                <FiSmartphone /> UPI
              </button>
              <button
                type="button"
                className={`pg-tab ${tab === 'card' ? 'active' : ''}`}
                onClick={() => { setTab('card'); setError(''); }}
              >
                <FiCreditCard /> Card
              </button>
              <button
                type="button"
                className={`pg-tab ${tab === 'netbanking' ? 'active' : ''}`}
                onClick={() => { setTab('netbanking'); setError(''); }}
              >
                <FiGlobe /> NetBanking
              </button>
            </div>

            {tab === 'upi' && (
              <div className="pg-panel">
                <div className="pg-upi-chips">
                  {['GPay', 'PhonePe', 'Paytm', 'BHIM'].map(app => (
                    <button
                      type="button"
                      key={app}
                      className="pg-chip"
                      onClick={() => setUpiId(`${app.toLowerCase()}@okaxis`)}
                    >
                      {app}
                    </button>
                  ))}
                </div>
                <label>UPI ID / VPA</label>
                <input
                  type="text"
                  value={upiId}
                  onChange={e => setUpiId(e.target.value)}
                  placeholder="example@okicici or success@razorpay"
                  required
                />
                <small className="pg-hint"><FiZap size={12} /> Demo UPI pre-filled — seedha Pay dabao! (0 real money)</small>
              </div>
            )}

            {tab === 'card' && (
              <div className="pg-panel">
                <label>Card Number</label>
                <input
                  type="text"
                  value={cardNumber}
                  onChange={e => setCardNumber(e.target.value)}
                  placeholder="4111 1111 1111 1111"
                  maxLength={19}
                  required
                />
                <div className="pg-row">
                  <div>
                    <label>Expiry</label>
                    <input
                      type="text"
                      value={expiry}
                      onChange={e => setExpiry(e.target.value)}
                      placeholder="MM/YY"
                      maxLength={5}
                      required
                    />
                  </div>
                  <div>
                    <label>CVV</label>
                    <input
                      type="password"
                      value={cvv}
                      onChange={e => setCvv(e.target.value)}
                      placeholder="123"
                      maxLength={4}
                      required
                    />
                  </div>
                </div>
                <label>Cardholder Name</label>
                <input
                  type="text"
                  value={cardName}
                  onChange={e => setCardName(e.target.value)}
                  placeholder="Name on card"
                  required
                />
                <small className="pg-hint"><FiZap size={12} /> Test Visa card pre-filled — seedha Pay dabao!</small>
              </div>
            )}

            {tab === 'netbanking' && (
              <div className="pg-panel">
                <label>Select Bank</label>
                <select value={bank} onChange={e => setBank(e.target.value)}>
                  {BANKS.map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
                <small className="pg-hint"><FiZap size={12} /> Simulated bank authorization in Test Mode</small>
              </div>
            )}

            {error && <div className="pg-error">{error}</div>}

            <button type="submit" className="pg-pay-btn">
              Pay ₹{amountInRupees.toLocaleString()} Now
            </button>

            <div className="pg-footer">
              <FiShield size={13} /> <span>Secured Demo Checkout · No real money charged</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default PaymentGatewayModal;
