import React, { useState, useEffect } from 'react';
import '../styles/Workouts.css';

export default function Workouts({ user, userType, navigateTo }) {
  const [workouts, setWorkouts] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [formData, setFormData] = useState({
    trainer_id: '',
    date: '',
    start_time: '',
    end_time: '',
    location: '',
    notes: '',
  });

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

      const [workoutRes, trainerRes] = await Promise.all([
        fetch(`http://localhost:4000/members/${memberId}/workouts`),
        fetch('http://localhost:4000/trainers'),
      ]);

      if (workoutRes.ok) {
        const data = await workoutRes.json();
        setWorkouts(data);
      }
      if (trainerRes.ok) {
        const data = await trainerRes.json();
        setTrainers(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleScheduleWorkout = async (e) => {
    e.preventDefault();
    try {
      const memberId = parseInt(user.member_id);
      
      // Convert date and time to ISO datetime
      const startDateTime = new Date(`${formData.date}T${formData.start_time}`);
      const endDateTime = new Date(`${formData.date}T${formData.end_time}`);

      if (endDateTime <= startDateTime) {
        setError('End time must be after start time');
        return;
      }

      const response = await fetch('http://localhost:4000/workouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          member_id: memberId,
          trainer_id: formData.trainer_id ? parseInt(formData.trainer_id) : undefined,
          starts_at: startDateTime.toISOString(),
          ends_at: endDateTime.toISOString(),
          location: formData.location,
          notes: formData.notes,
          status: 'scheduled',
        }),
      });

      if (response.ok) {
        setMessage('Workout scheduled successfully!');
        setShowScheduleModal(false);
        setFormData({ trainer_id: '', date: '', start_time: '', end_time: '', location: '', notes: '' });
        setTimeout(() => setMessage(''), 3000);
        fetchData();
      } else {
        const errorData = await response.json();
        setError(errorData.error || 'Failed to schedule workout');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleStatusChange = async (workoutId, newStatus) => {
    try {
      const response = await fetch(`http://localhost:4000/workouts/${workoutId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      if (response.ok) {
        setMessage(`Workout marked as ${newStatus}`);
        setTimeout(() => setMessage(''), 3000);
        fetchData();
      } else {
        setError('Failed to update workout');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleString();
  };

  const getStatusColor = (status) => {
    const colors = {
      scheduled: '#3498db',
      completed: '#27ae60',
      cancelled: '#e74c3c',
      no_show: '#e67e22',
    };
    return colors[status] || '#95a5a6';
  };

  if (loading) return <div className="container"><p>Loading workouts...</p></div>;

  const upcomingWorkouts = workouts.filter(w => {
    const startTime = new Date(w.starts_at);
    return startTime > new Date() && w.status === 'scheduled';
  }).sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));

  const pastWorkouts = workouts.filter(w => {
    const startTime = new Date(w.starts_at);
    return startTime <= new Date() || w.status !== 'scheduled';
  }).sort((a, b) => new Date(b.starts_at) - new Date(a.starts_at));

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <h1>🏋️ Gym Management System</h1>
            <button className="nav-btn" onClick={() => navigateTo('dashboard')}>Home</button>
            <button className="nav-btn" onClick={() => navigateTo('billing')}>Billing</button>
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
          <div className="workouts-container">
      <div className="workouts-header">
        <h2>🏃 Workout Tracking</h2>
        <p>Manage and track your workout sessions</p>
        <button 
          className="btn btn-primary schedule-btn"
          onClick={() => setShowScheduleModal(true)}
        >
          + Schedule Workout
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      {/* Upcoming Workouts */}
      <section className="workouts-section">
        <h3>📅 Upcoming Workouts ({upcomingWorkouts.length})</h3>
        {upcomingWorkouts.length > 0 ? (
          <div className="workouts-grid">
            {upcomingWorkouts.map((workout) => (
              <div key={workout.workout_session_id} className="workout-card upcoming">
                <div className="workout-time">
                  <span className="time">{new Date(workout.starts_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="date">{new Date(workout.starts_at).toLocaleDateString()}</span>
                </div>
                <div className="workout-details">
                  {workout.trainer_name && (
                    <div className="detail-item">
                      <span className="label">Trainer:</span>
                      <span className="value">{workout.trainer_name}</span>
                    </div>
                  )}
                  {workout.location && (
                    <div className="detail-item">
                      <span className="label">Location:</span>
                      <span className="value">{workout.location}</span>
                    </div>
                  )}
                  <div className="detail-item">
                    <span className="label">Duration:</span>
                    <span className="value">
                      {Math.round((new Date(workout.ends_at) - new Date(workout.starts_at)) / 1000 / 60)} mins
                    </span>
                  </div>
                  {workout.notes && (
                    <div className="detail-item full-width">
                      <span className="label">Notes:</span>
                      <span className="value">{workout.notes}</span>
                    </div>
                  )}
                </div>
                <div className="workout-actions">
                  <button 
                    className="btn btn-sm btn-success"
                    onClick={() => handleStatusChange(workout.workout_session_id, 'completed')}
                  >
                    Complete
                  </button>
                  <button 
                    className="btn btn-sm btn-danger"
                    onClick={() => handleStatusChange(workout.workout_session_id, 'cancelled')}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="no-data">No upcoming workouts scheduled</p>
        )}
      </section>

      {/* Past Workouts */}
      {pastWorkouts.length > 0 && (
        <section className="workouts-section">
          <h3>📊 Past Workouts ({pastWorkouts.length})</h3>
          <div className="workouts-timeline">
            {pastWorkouts.slice(0, 10).map((workout) => (
              <div key={workout.workout_session_id} className={`timeline-item ${workout.status}`}>
                <div className="timeline-marker" style={{ backgroundColor: getStatusColor(workout.status) }}></div>
                <div className="timeline-content">
                  <div className="timeline-header">
                    <span className="trainer">{workout.trainer_name || 'Self-Directed'}</span>
                    <span className={`status-badge status-${workout.status}`}>
                      {workout.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                  <div className="timeline-datetime">
                    {formatDateTime(workout.starts_at)}
                  </div>
                  {workout.location && (
                    <div className="timeline-location">📍 {workout.location}</div>
                  )}
                  {workout.notes && (
                    <div className="timeline-notes">💬 {workout.notes}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Schedule Workout Modal */}
      {showScheduleModal && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Schedule a Workout</h3>
              <button 
                className="close-btn"
                onClick={() => setShowScheduleModal(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleScheduleWorkout}>
              <div className="form-row">
                <div className="form-group">
                  <label>Date *</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Start Time *</label>
                  <input
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>End Time *</label>
                  <input
                    type="time"
                    value={formData.end_time}
                    onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Trainer (Optional)</label>
                  <select 
                    value={formData.trainer_id}
                    onChange={(e) => setFormData({ ...formData, trainer_id: e.target.value })}
                  >
                    <option value="">-- No Trainer --</option>
                    {trainers.map((trainer) => (
                      <option key={trainer.trainer_id} value={trainer.trainer_id}>
                        {trainer.full_name} ({trainer.specialty})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Location</label>
                <input
                  type="text"
                  placeholder="e.g., Gym Floor A, Studio 1"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label>Notes</label>
                <textarea
                  placeholder="Add any notes or goals for this workout..."
                  rows="3"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>

              <div className="form-actions">
                <button 
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowScheduleModal(false)}
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  className="btn btn-primary"
                >
                  Schedule Workout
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
