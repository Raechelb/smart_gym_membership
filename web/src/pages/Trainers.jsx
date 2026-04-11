import { useState, useEffect } from 'react'
import '../styles/Trainers.css'

const API_BASE = 'http://localhost:4000'

export default function Trainers({ user, userType, onLogout, navigateTo }) {
  const [trainers, setTrainers] = useState([])
  const [selectedTrainer, setSelectedTrainer] = useState(null)
  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchTrainers()
  }, [])

  const fetchTrainers = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE}/trainers`)
      const data = await res.json()
      setTrainers(data)
    } catch (err) {
      setError('Failed to fetch trainers')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fetchTrainerAssignments = async (trainerId) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE}/trainers/${trainerId}/assignments`)
      const data = await res.json()
      setAssignments(data)
    } catch (err) {
      setError('Failed to fetch assignments')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleTrainerClick = (trainer) => {
    setSelectedTrainer(trainer)
    fetchTrainerAssignments(trainer.trainer_id)
  }

  const handleLogout = () => {
    onLogout()
    navigateTo('dashboard')
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            <h1>🏋️ Gym Management System</h1>
            <button className="nav-btn" onClick={() => navigateTo('dashboard')}>Home</button>
            <button className="nav-btn" onClick={() => navigateTo('members')}>Members</button>
          </div>
          <div className="user-info">
            <span className="user-type">{userType === 'member' ? '👤 Member' : '👨‍💼 Staff'}</span>
            <span className="user-name">{user.display_name || user.full_name}</span>
            <button onClick={handleLogout} className="logout-btn">Logout</button>
          </div>
        </div>
      </header>

      <div className="dashboard-container">
        <main className="dashboard-content">
          <div className="page-header">
            <h2>🏋️ Trainer Management</h2>
            <p>View trainers and their assigned members</p>
          </div>

          {error && <div className="alert error">{error}</div>}

          <div className="trainers-grid">
            {loading ? (
              <div className="loading">Loading trainers...</div>
            ) : trainers.length === 0 ? (
              <div className="empty-state">
                <p>No trainers found</p>
              </div>
            ) : (
              trainers.map(trainer => (
                <div
                  key={trainer.trainer_id}
                  className={`trainer-card ${selectedTrainer?.trainer_id === trainer.trainer_id ? 'active' : ''}`}
                  onClick={() => handleTrainerClick(trainer)}
                >
                  <div className="trainer-header">
                    <div className="trainer-avatar">👨‍🏫</div>
                    <div className="trainer-basic">
                      <h3>{trainer.full_name}</h3>
                      <p className="specialty">{trainer.specialty || 'General Fitness'}</p>
                    </div>
                  </div>
                  <div className="trainer-details">
                    <p><strong>Email:</strong> {trainer.email || 'N/A'}</p>
                    <p><strong>Phone:</strong> {trainer.phone || 'N/A'}</p>
                    <p><strong>Hired:</strong> {new Date(trainer.hired_at).toLocaleDateString()}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {selectedTrainer && (
            <div className="assignments-section">
              <h3>Members Assigned to {selectedTrainer.full_name}</h3>
              
              {assignments.length === 0 ? (
                <div className="empty-state">
                  <p>No members assigned to this trainer yet</p>
                </div>
              ) : (
                <div className="assignments-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Member Name</th>
                        <th>Email</th>
                        <th>Assigned From</th>
                        <th>Scheduled Sessions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignments.map(assignment => (
                        <tr key={assignment.assignment_id}>
                          <td>{assignment.full_name}</td>
                          <td>{assignment.email || 'N/A'}</td>
                          <td>{new Date(assignment.assigned_from).toLocaleDateString()}</td>
                          <td>
                            <span className="session-count">
                              {assignment.scheduled_sessions || 0} session{assignment.scheduled_sessions !== 1 ? 's' : ''}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
