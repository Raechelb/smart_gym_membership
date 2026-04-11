import '../styles/Dashboard.css'

export default function Dashboard({ user, userType, onLogout, navigateTo }) {
  const handleLogout = () => {
    onLogout()
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="header-content">
          <h1>🏋️ Gym Management System</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
            {userType === 'staff' && (
              <>
                <button className="nav-btn" onClick={() => navigateTo('members')}>
                  👥 Members
                </button>
                <button className="nav-btn" onClick={() => navigateTo('trainers')}>
                  🏋️ Trainers
                </button>
                <button className="nav-btn" onClick={() => navigateTo('reports')}>
                  📊 Reports
                </button>
              </>
            )}
            {userType === 'member' && (
              <>
                <button className="nav-btn" onClick={() => navigateTo('billing')}>
                  💳 Billing
                </button>
                <button className="nav-btn" onClick={() => navigateTo('workouts')}>
                  🏃 Workouts
                </button>
              </>
            )}
          </div>
          <div className="user-info">
            <span className="user-type">{userType === 'member' ? '👤 Member' : '👨‍💼 Staff'}</span>
            <span className="user-name">
              {userType === 'member' ? user.full_name : user.display_name}
            </span>
            <button onClick={handleLogout} className="logout-btn">Logout</button>
          </div>
        </div>
      </header>

      <div className="dashboard-container">
        <nav className="sidebar">
          <div className="nav-logo">Dashboard</div>
          <ul className="nav-menu">
            <li>
              <button className="nav-link active" onClick={() => navigateTo('dashboard')}>
                📊 Home
              </button>
            </li>
            {userType === 'staff' ? (
              <>
                <li>
                  <button className="nav-link" onClick={() => navigateTo('members')}>
                    👥 Members
                  </button>
                </li>
                <li>
                  <button className="nav-link" onClick={() => navigateTo('trainers')}>
                    🏋️ Trainers
                  </button>
                </li>
                <li>
                  <button className="nav-link" onClick={() => navigateTo('reports')}>
                    📊 Reports
                  </button>
                </li>
              </>
            ) : (
              <>
                <li>
                  <button className="nav-link" onClick={() => navigateTo('billing')}>
                    💳 Billing
                  </button>
                </li>
                <li>
                  <button className="nav-link" onClick={() => navigateTo('workouts')}>
                    🏃 Workouts
                  </button>
                </li>
              </>
            )}
          </ul>
        </nav>

        <main className="dashboard-content">
          <div className="welcome-card">
            <h2>Welcome, {userType === 'member' ? user.full_name : user.display_name}! 👋</h2>
            <p>You are logged in as a <strong>{userType === 'member' ? 'gym member' : 'staff member'}</strong></p>

            {userType === 'member' ? (
              <div className="member-info">
                <h3>Your Profile</h3>
                <p><strong>Email:</strong> {user.email}</p>
                <p><strong>Member ID:</strong> {user.member_id}</p>
              </div>
            ) : (
              <div className="staff-info">
                <h3>Staff Dashboard</h3>
                <p><strong>Username:</strong> {user.username}</p>
                <p><strong>Role:</strong> {user.role_key}</p>
                <p><strong>Staff ID:</strong> {user.staff_user_id}</p>
              </div>
            )}

            <div style={{ marginTop: '30px', padding: '20px', background: '#f0f8ff', borderRadius: '8px', border: '1px solid #cce7ff' }}>
              <h3 style={{ marginTop: 0, color: '#0066cc' }}>📋 Available Features</h3>
              <ul style={{ margin: '10px 0', paddingLeft: '20px' }}>
                {userType === 'staff' ? (
                  <>
                    <li>👥 Manage gym members</li>
                    <li>🏋️ Manage trainers and assignments</li>
                    <li>� View business reports and analytics</li>
                    <li>💳 Track memberships and payments</li>
                    <li>📅 Monitor member workouts</li>
                  </>
                ) : (
                  <>
                    <li>💳 View and manage your membership</li>
                    <li>📅 Schedule and track workouts</li>
                    <li>💰 View payment history</li>
                    <li>👨‍🏫 See your assigned trainer</li>
                  </>
                )}
              </ul>
            </div>

            <p style={{ marginTop: '20px', color: '#666', fontSize: '14px' }}>
              Use the navigation menu to explore different sections of the system.
            </p>
          </div>
        </main>
      </div>
    </div>
  )
}
