import React, { useState, useEffect } from 'react';
import '../styles/Reports.css';

export default function Reports({ user, userType, navigateTo }) {
  const [revenueSeries, setRevenueSeries] = useState([]);
  const [memberStats, setMemberStats] = useState(null);
  const [trainerPerformance, setTrainerPerformance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('userType');
    window.location.reload();
  }

  useEffect(() => {
    if (userType !== 'staff') {
      setError('Access denied: Staff only');
      setLoading(false);
      return;
    }
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      setLoading(true);
      setError(null);

      const [revenueRes, statsRes, performanceRes] = await Promise.all([
        fetch('http://localhost:4000/reports/revenue'),
        fetch('http://localhost:4000/reports/member-stats'),
        fetch('http://localhost:4000/reports/trainer-performance'),
      ]);

      if (revenueRes.ok) {
        const data = await revenueRes.json();
        setRevenueSeries(data);
      }
      if (statsRes.ok) {
        const data = await statsRes.json();
        setMemberStats(data);
      }
      if (performanceRes.ok) {
        const data = await performanceRes.json();
        setTrainerPerformance(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (cents) => {
    return `$${((cents || 0) / 100).toFixed(2)}`;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  if (loading) return <div className="container"><p>Loading reports...</p></div>;
  if (error) return <div className="container"><div className="alert alert-error">{error}</div></div>;

  const totalRevenue = revenueSeries.reduce((sum, r) => sum + (r.total_cents || 0), 0);
  const totalPayments = revenueSeries.reduce((sum, r) => sum + (r.payment_count || 0), 0);

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <h1>🏋️ Gym Management System</h1>
            <button className="nav-btn" onClick={() => navigateTo('dashboard')}>Home</button>
            <button className="nav-btn" onClick={() => navigateTo('members')}>Members</button>
            <button className="nav-btn" onClick={() => navigateTo('trainers')}>Trainers</button>
          </div>
          <div className="user-info">
            <span className="user-type">👨‍💼 Staff</span>
            <span className="user-name">{user.display_name}</span>
            <button onClick={handleLogout} className="logout-btn">Logout</button>
          </div>
        </div>
      </header>

      <div className="dashboard-container">
        <main className="dashboard-content">
          <div className="reports-container">
      <div className="reports-header">
        <h2>📊 Reports & Analytics</h2>
        <p>Business metrics and performance dashboards</p>
        <button className="btn btn-secondary" onClick={fetchReports}>🔄 Refresh</button>
      </div>

      {/* Key Metrics */}
      {memberStats && (
        <section className="metrics-section">
          <h3>Key Metrics</h3>
          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-label">Total Members</div>
              <div className="metric-value">{memberStats.total_members}</div>
            </div>
            <div className="metric-card active">
              <div className="metric-label">Active Members</div>
              <div className="metric-value">{memberStats.active_members}</div>
            </div>
            <div className="metric-card expired">
              <div className="metric-label">Expired Memberships</div>
              <div className="metric-value">{memberStats.expired_members}</div>
            </div>
            <div className="metric-card trained">
              <div className="metric-label">Members with Trainer</div>
              <div className="metric-value">{memberStats.members_with_trainer}</div>
            </div>
          </div>
        </section>
      )}

      {/* Revenue Report */}
      <section className="revenue-section">
        <h3>💰 Revenue Report</h3>
        <div className="revenue-summary">
          <div className="summary-stat">
            <span className="label">Total Revenue</span>
            <span className="value">{formatCurrency(totalRevenue)}</span>
          </div>
          <div className="summary-stat">
            <span className="label">Total Transactions</span>
            <span className="value">{totalPayments}</span>
          </div>
          {revenueSeries.length > 0 && (
            <div className="summary-stat">
              <span className="label">Avg Transaction</span>
              <span className="value">{formatCurrency(totalRevenue / (totalPayments || 1))}</span>
            </div>
          )}
        </div>

        {revenueSeries.length > 0 ? (
          <div className="revenue-table-wrapper">
            <table className="revenue-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Transactions</th>
                  <th>Total Revenue</th>
                  <th>Average</th>
                </tr>
              </thead>
              <tbody>
                {revenueSeries.map((month, idx) => (
                  <tr key={idx} className="revenue-row">
                    <td className="month-cell">{formatDate(month.month)}</td>
                    <td className="count-cell">{month.payment_count}</td>
                    <td className="amount-cell">{formatCurrency(month.total_cents)}</td>
                    <td className="avg-cell">{formatCurrency(month.avg_cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="no-data">No revenue data available</p>
        )}
      </section>

      {/* Trainer Performance */}
      <section className="trainer-section">
        <h3>👨‍🏫 Trainer Performance</h3>
        {trainerPerformance.length > 0 ? (
          <div className="trainer-grid">
            {trainerPerformance.map((trainer) => (
              <div key={trainer.trainer_id} className="trainer-performance-card">
                <div className="trainer-header">
                  <h4>{trainer.full_name}</h4>
                  <span className="specialty">{trainer.specialty}</span>
                </div>
                <div className="performance-stats">
                  <div className="stat">
                    <span className="stat-label">Assigned Members</span>
                    <span className="stat-value assigned">{trainer.assigned_members}</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Completed Sessions</span>
                    <span className="stat-value completed">{trainer.completed_sessions}</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Scheduled Sessions</span>
                    <span className="stat-value scheduled">{trainer.total_scheduled_sessions}</span>
                  </div>
                </div>
                <div className="performance-bar">
                  <div className="bar-label">Completion Rate</div>
                  <div className="progress-bar">
                    <div 
                      className="progress-fill"
                      style={{
                        width: `${trainer.total_scheduled_sessions > 0 
                          ? (trainer.completed_sessions / trainer.total_scheduled_sessions) * 100 
                          : 0}%`
                      }}
                    ></div>
                  </div>
                  <span className="percentage">
                    {trainer.total_scheduled_sessions > 0
                      ? `${Math.round((trainer.completed_sessions / trainer.total_scheduled_sessions) * 100)}%`
                      : 'N/A'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="no-data">No trainer performance data available</p>
        )}
      </section>

      {/* Member Distribution */}
      {memberStats && (
        <section className="distribution-section">
          <h3>📈 Member Status Distribution</h3>
          <div className="distribution-chart">
            <div className="chart-item">
              <div className="chart-bar">
                <div 
                  className="bar active"
                  style={{
                    width: `${(memberStats.active_members / memberStats.total_members) * 100}%`
                  }}
                  title={`${memberStats.active_members} active members`}
                ></div>
              </div>
              <div className="chart-label">
                Active: {memberStats.active_members} ({Math.round((memberStats.active_members / memberStats.total_members) * 100)}%)
              </div>
            </div>
            <div className="chart-item">
              <div className="chart-bar">
                <div 
                  className="bar expired"
                  style={{
                    width: `${(memberStats.expired_members / memberStats.total_members) * 100}%`
                  }}
                  title={`${memberStats.expired_members} expired memberships`}
                ></div>
              </div>
              <div className="chart-label">
                Expired: {memberStats.expired_members} ({Math.round((memberStats.expired_members / memberStats.total_members) * 100)}%)
              </div>
            </div>
          </div>
        </section>
      )}
          </div>
        </main>
      </div>
    </div>
  );
}
