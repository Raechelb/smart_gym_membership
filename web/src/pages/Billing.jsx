import React, { useState, useEffect } from 'react';
import '../styles/Billing.css';

export default function Billing({ user, userType, navigateTo }) {
  const [memberships, setMemberships] = useState([]);
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState(null);
  const [plans, setPlans] = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [showNewMembershipModal, setShowNewMembershipModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('userType');
    window.location.reload();
  }

  useEffect(() => {
    if (!user) return;
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const memberId = userType === 'member' ? user.member_id : null;
      if (!memberId) {
        setError('User ID not available');
        return;
      }

      const [memberRes, paymentRes, summaryRes, plansRes] = await Promise.all([
        fetch(`http://localhost:4000/members/${memberId}/memberships`),
        fetch(`http://localhost:4000/members/${memberId}/payments`),
        fetch(`http://localhost:4000/members/${memberId}/billing-summary`),
        fetch('http://localhost:4000/plans'),
      ]);

      if (memberRes.ok) {
        const data = await memberRes.json();
        setMemberships(data);
      }
      if (paymentRes.ok) {
        const data = await paymentRes.json();
        setPayments(data);
      }
      if (summaryRes.ok) {
        const data = await summaryRes.json();
        setSummary(data);
      }
      if (plansRes.ok) {
        const data = await plansRes.json();
        setPlans(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleNewMembership = async (e) => {
    e.preventDefault();
    if (!selectedPlan) return;

    try {
      const memberId = user.member_id;
      const response = await fetch(`http://localhost:4000/members/${memberId}/memberships`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_id: selectedPlan }),
      });

      if (response.ok) {
        setMessage('Membership activated successfully!');
        setShowNewMembershipModal(false);
        setSelectedPlan(null);
        setTimeout(() => setMessage(''), 3000);
        fetchData();
      } else {
        setError('Failed to activate membership');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString();
  };

  const formatCurrency = (cents) => {
    return `$${(cents / 100).toFixed(2)}`;
  };

  if (loading) return <div className="container"><p>Loading billing information...</p></div>;

  const currentMembership = memberships.find(m => m.status === 'active');
  const daysRemaining = currentMembership 
    ? Math.ceil((new Date(currentMembership.end_date) - new Date()) / (1000 * 60 * 60 * 24))
    : 0;

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <h1>🏋️ Gym Management System</h1>
            <button className="nav-btn" onClick={() => navigateTo('dashboard')}>Home</button>
            <button className="nav-btn" onClick={() => navigateTo('workouts')}>Workouts</button>
          </div>
          <div className="user-info">
            <span className="user-type">👤 Member</span>
            <span className="user-name">{user.full_name}</span>
            <button onClick={handleLogout} className="logout-btn">Logout</button>
          </div>
        </div>
      </header>

      <div className="dashboard-container">
        <main className="dashboard-content">
          <div className="billing-container">
      <div className="billing-header">
        <h2>💳 Billing & Membership</h2>
        <p>Manage your membership and payment information</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {/* Current Membership Card */}
      <section className="membership-section">
        <h3>Current Membership</h3>
        {currentMembership ? (
          <div className="membership-card">
            <div className="membership-info">
              <div className="info-item">
                <span className="label">Plan:</span>
                <span className="value">{currentMembership.plan_name}</span>
              </div>
              <div className="info-item">
                <span className="label">Price:</span>
                <span className="value">{formatCurrency(currentMembership.price_cents)}</span>
              </div>
              <div className="info-item">
                <span className="label">Start Date:</span>
                <span className="value">{formatDate(currentMembership.start_date)}</span>
              </div>
              <div className="info-item">
                <span className="label">End Date:</span>
                <span className="value">{formatDate(currentMembership.end_date)}</span>
              </div>
              <div className="info-item">
                <span className="label">Days Remaining:</span>
                <span className={`value ${daysRemaining <= 7 ? 'warning' : ''}`}>
                  {daysRemaining > 0 ? `${daysRemaining} days` : 'Expired'}
                </span>
              </div>
              <div className="info-item">
                <span className="label">Status:</span>
                <span className={`value status-${currentMembership.status}`}>
                  {currentMembership.status.charAt(0).toUpperCase() + currentMembership.status.slice(1)}
                </span>
              </div>
            </div>
            {daysRemaining <= 7 && daysRemaining > 0 && (
              <button 
                className="btn btn-primary"
                onClick={() => setShowNewMembershipModal(true)}
              >
                Renew Membership
              </button>
            )}
          </div>
        ) : (
          <div className="no-membership">
            <p>No active membership</p>
            <button 
              className="btn btn-primary"
              onClick={() => setShowNewMembershipModal(true)}
            >
              Get a Membership
            </button>
          </div>
        )}
      </section>

      {/* Billing Summary */}
      {summary && (
        <section className="summary-section">
          <h3>Billing Summary</h3>
          <div className="summary-cards">
            <div className="summary-card">
              <span className="label">Total Memberships</span>
              <span className="value">{summary.total_memberships}</span>
            </div>
            <div className="summary-card">
              <span className="label">Total Paid</span>
              <span className="value">{formatCurrency(summary.total_paid_cents || 0)}</span>
            </div>
            <div className="summary-card">
              <span className="label">Current Plan Cost</span>
              <span className="value">{formatCurrency(summary.current_plan_price_cents || 0)}</span>
            </div>
          </div>
        </section>
      )}

      {/* Payment History */}
      <section className="payment-section">
        <h3>💰 Payment History</h3>
        {payments.length > 0 ? (
          <table className="payment-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Plan</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.payment_id}>
                  <td>{formatDate(payment.paid_at)}</td>
                  <td>{payment.plan_name}</td>
                  <td className="amount">{formatCurrency(payment.amount_cents)}</td>
                  <td className="method">
                    {payment.method.charAt(0).toUpperCase() + payment.method.slice(1)}
                  </td>
                  <td>
                    <span className={`status-badge status-${payment.status}`}>
                      {payment.status.charAt(0).toUpperCase() + payment.status.slice(1)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="no-data">No payment history yet</p>
        )}
      </section>

      {/* Membership History */}
      {memberships.length > 0 && (
        <section className="history-section">
          <h3>📋 Membership History</h3>
          <div className="membership-history">
            {memberships.map((membership) => (
              <div key={membership.membership_id} className="history-item">
                <div className="history-header">
                  <span className="plan-name">{membership.plan_name}</span>
                  <span className={`status-badge status-${membership.status}`}>
                    {membership.status}
                  </span>
                </div>
                <div className="history-dates">
                  <span>{formatDate(membership.start_date)} to {formatDate(membership.end_date)}</span>
                  <span className="payment-count">Paid: {membership.payment_count} time(s)</span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* New Membership Modal */}
      {showNewMembershipModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Activate Membership Plan</h3>
              <button 
                className="close-btn"
                onClick={() => {
                  setShowNewMembershipModal(false);
                  setSelectedPlan(null);
                }}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleNewMembership}>
              <div className="form-group">
                <label>Select Plan:</label>
                <select 
                  value={selectedPlan || ''}
                  onChange={(e) => setSelectedPlan(parseInt(e.target.value))}
                  required
                >
                  <option value="">-- Choose a plan --</option>
                  {plans.map((plan) => (
                    <option key={plan.plan_id} value={plan.plan_id}>
                      {plan.name} - {plan.duration_days} days - {formatCurrency(plan.price_cents)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-actions">
                <button 
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowNewMembershipModal(false);
                    setSelectedPlan(null);
                  }}
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="btn btn-primary"
                >
                  Activate Membership
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
          </div>
        </main>
      </div>
    </div>
  );
}
