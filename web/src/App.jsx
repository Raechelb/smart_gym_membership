import { useState, useEffect } from 'react'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Members from './pages/Members'
import Trainers from './pages/Trainers'
import Billing from './pages/Billing'
import Workouts from './pages/Workouts'
import Reports from './pages/Reports'
import './App.css'

function App() {
  const [user, setUser] = useState(null)
  const [userType, setUserType] = useState(null)
  const [currentPage, setCurrentPage] = useState('dashboard')

  useEffect(() => {
    // Check if user is already logged in (from localStorage)
    const storedUser = localStorage.getItem('user')
    const storedUserType = localStorage.getItem('userType')
    if (storedUser && storedUserType) {
      setUser(JSON.parse(storedUser))
      setUserType(storedUserType)
    }
  }, [])

  const handleLoginSuccess = (userData, type) => {
    setUser(userData)
    setUserType(type)
    setCurrentPage('dashboard')
  }

  const handleLogout = () => {
    setUser(null)
    setUserType(null)
    localStorage.removeItem('user')
    localStorage.removeItem('userType')
  }

  const navigateTo = (page) => {
    setCurrentPage(page)
  }

  if (!user) {
    return <Login onLoginSuccess={handleLoginSuccess} />
  }

  // Simple routing based on state
  let CurrentPage
  switch (currentPage) {
    case 'dashboard':
      CurrentPage = <Dashboard user={user} userType={userType} onLogout={handleLogout} navigateTo={navigateTo} />
      break
    case 'members':
      CurrentPage = <Members user={user} userType={userType} onLogout={handleLogout} navigateTo={navigateTo} />
      break
    case 'trainers':
      CurrentPage = <Trainers user={user} userType={userType} onLogout={handleLogout} navigateTo={navigateTo} />
      break
    case 'billing':
      CurrentPage = <Billing user={user} userType={userType} navigateTo={navigateTo} />
      break
    case 'workouts':
      CurrentPage = <Workouts user={user} userType={userType} navigateTo={navigateTo} />
      break
    case 'reports':
      CurrentPage = <Reports user={user} userType={userType} navigateTo={navigateTo} />
      break
    default:
      CurrentPage = <Dashboard user={user} userType={userType} onLogout={handleLogout} navigateTo={navigateTo} />
  }

  return <>{CurrentPage}</>
}

export default App
