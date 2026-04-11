import { useState, useEffect } from 'react'
import '../styles/Members.css'

const API_BASE = 'http://localhost:4000'

export default function Members({ user, userType, onLogout, navigateTo }) {
  const [members, setMembers] = useState([])
  const [trainers, setTrainers] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [selectedMember, setSelectedMember] = useState(null)
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [selectedTrainerId, setSelectedTrainerId] = useState('')

  useEffect(() => {
    fetchMembers()
    fetchTrainers()
  }, [])

  const fetchMembers = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE}/members/active`)
      const data = await res.json()
      setMembers(data)
    } catch (err) {
      setError('Failed to fetch members')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const fetchTrainers = async () => {
    try {
      const res = await fetch(`${API_BASE}/trainers`)
      const data = await res.json()
      setTrainers(data)
    } catch (err) {
      console.error('Failed to fetch trainers:', err)
    }
  }

  const handleAssignTrainer = async (e) => {
    e.preventDefault()
    if (!selectedTrainerId) {
      setError('Please select a trainer')
      return
    }

    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const res = await fetch(`${API_BASE}/members/${selectedMember.member_id}/assign-trainer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trainer_id: parseInt(selectedTrainerId),
          assigned_from: new Date().toISOString().split('T')[0],
        }),
      })

      const data = await res.json()

      if (!data.assignment_id) {
        throw new Error('Failed to assign trainer')
      }

      setSuccess(`Trainer assigned successfully to ${selectedMember.full_name}!`)
      setShowAssignModal(false)
      setSelectedTrainerId('')
      setSelectedMember(null)
      
      // Refresh members list
      setTimeout(() => fetchMembers(), 1000)
    } catch (err) {
      setError(err.message || 'Failed to assign trainer')
    } finally {
      setLoading(false)
    }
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
            <button className="nav-btn" onClick={() => navigateTo('trainers')}>Trainers</button>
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
            <h2>👥 Members Management</h2>
            <p>View active members and manage trainer assignments</p>
          </div>

          {error && <div className="alert error">{error}</div>}
          {success && <div className="alert success">{success}</div>}

          {loading ? (
            <div className="loading">Loading members...</div>
          ) : members.length === 0 ? (
            <div className="empty-state">
              <p>No active members found</p>
            </div>
          ) : (
            <div className="members-table-container">
              <table className="members-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Plan</th>
                    <th>Days Remaining</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {members.map(member => (
                    <tr key={member.member_id}>
                      <td>{member.full_name}</td>
                      <td>{member.email || 'N/A'}</td>
                      <td>{member.phone || 'N/A'}</td>
                      <td>{member.plan_name || 'No Plan'}</td>
                      <td>
                        <span className={`days-badge ${member.days_remaining <= 7 ? 'warning' : 'success'}`}>
                          {member.days_remaining || 0} days
                        </span>
                      </td>
                      <td>
                        <button
                          className="action-btn"
                          onClick={() => {
                            setSelectedMember(member)
                            setShowAssignModal(true)
                          }}
                        >
                          Assign Trainer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {showAssignModal && (
            <div className="modal-overlay" onClick={() => setShowAssignModal(false)}>
              <div className="modal-content" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Assign Trainer to {selectedMember?.full_name}</h3>
                  <button className="close-btn" onClick={() => setShowAssignModal(false)}>✕</button>
                </div>

                <form onSubmit={handleAssignTrainer} className="assign-form">
                  <div className="form-group">
                    <label htmlFor="trainer">Select Trainer</label>
                    <select
                      id="trainer"
                      value={selectedTrainerId}
                      onChange={(e) => setSelectedTrainerId(e.target.value)}
                      required
                    >
                      <option value="">-- Choose a trainer --</option>
                      {trainers.map(trainer => (
                        <option key={trainer.trainer_id} value={trainer.trainer_id}>
                          {trainer.full_name} ({trainer.specialty || 'General'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="modal-actions">
                    <button type="button" className="btn-cancel" onClick={() => setShowAssignModal(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="btn-submit" disabled={loading}>
                      {loading ? 'Assigning...' : 'Assign Trainer'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
