import { useState } from 'react';
import '../styles/Login.css';

const API_BASE = 'http://localhost:4000';

export default function Login({ onLoginSuccess }) {
  const [userType, setUserType] = useState('member'); // 'member' or 'staff'
  const [mode, setMode] = useState('signin'); // 'signin' or 'signup'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Sign In form
  const [signInForm, setSignInForm] = useState({
    email: '',
    username: '',
    password: '',
  });

  // Sign Up form
  const [signUpForm, setSignUpForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    username: '',
    display_name: '',
    password: '',
    confirmPassword: '',
  });

  const handleSignInChange = (e) => {
    const { name, value } = e.target;
    setSignInForm(prev => ({ ...prev, [name]: value }));
    setError('');
  };

  const handleSignUpChange = (e) => {
    const { name, value } = e.target;
    setSignUpForm(prev => ({ ...prev, [name]: value }));
    setError('');
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (userType === 'member') {
        if (!signInForm.email || !signInForm.password) {
          throw new Error('Email and password are required');
        }

        const res = await fetch(`${API_BASE}/auth/login/member`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: signInForm.email,
            password: signInForm.password,
          }),
        });

        const data = await res.json();

        if (!data.success) {
          throw new Error(data.error || 'Login failed');
        }

        localStorage.setItem('user', JSON.stringify(data.member));
        localStorage.setItem('userType', 'member');
        setSuccess('Login successful! Redirecting...');
        setTimeout(() => onLoginSuccess(data.member, 'member'), 1500);
      } else {
        // Staff login
        if (!signInForm.username || !signInForm.password) {
          throw new Error('Username and password are required');
        }

        const res = await fetch(`${API_BASE}/auth/login/staff`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: signInForm.username,
            password: signInForm.password,
          }),
        });

        const data = await res.json();

        if (!data.success) {
          throw new Error(data.error || 'Login failed');
        }

        localStorage.setItem('user', JSON.stringify(data.staff));
        localStorage.setItem('userType', 'staff');
        setSuccess('Login successful! Redirecting...');
        setTimeout(() => onLoginSuccess(data.staff, 'staff'), 1500);
      }
    } catch (err) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (signUpForm.password !== signUpForm.confirmPassword) {
        throw new Error('Passwords do not match');
      }

      if (userType === 'member') {
        if (!signUpForm.full_name || !signUpForm.email || !signUpForm.password) {
          throw new Error('Name, email, and password are required');
        }

        const res = await fetch(`${API_BASE}/auth/register/member`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            full_name: signUpForm.full_name,
            email: signUpForm.email,
            phone: signUpForm.phone || undefined,
            date_of_birth: signUpForm.date_of_birth || undefined,
            password: signUpForm.password,
          }),
        });

        const data = await res.json();

        if (!data.success) {
          throw new Error(data.error || 'Registration failed');
        }

        setSuccess('Account created successfully! Please sign in.');
        setMode('signin');
        setSignInForm(prev => ({
          ...prev,
          email: signUpForm.email,
          password: '',
        }));
        setSignUpForm({
          full_name: '',
          email: '',
          phone: '',
          date_of_birth: '',
          username: '',
          display_name: '',
          password: '',
          confirmPassword: '',
        });
      } else {
        // Staff registration
        if (!signUpForm.username || !signUpForm.display_name || !signUpForm.password) {
          throw new Error('Username, display name, and password are required');
        }

        const res = await fetch(`${API_BASE}/auth/register/staff`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: signUpForm.username,
            display_name: signUpForm.display_name,
            password: signUpForm.password,
            role_key: 'staff',
          }),
        });

        const data = await res.json();

        if (!data.success) {
          throw new Error(data.error || 'Registration failed');
        }

        setSuccess('Account created successfully! Please sign in.');
        setMode('signin');
        setSignInForm(prev => ({
          ...prev,
          username: signUpForm.username,
          password: '',
        }));
        setSignUpForm({
          full_name: '',
          email: '',
          phone: '',
          date_of_birth: '',
          username: '',
          display_name: '',
          password: '',
          confirmPassword: '',
        });
      }
    } catch (err) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        {/* Header */}
        <div className="login-header">
          <h1>🏋️ Gym Management System</h1>
          <p>Smart Membership & Workout Tracking</p>
        </div>

        {/* User Type Selector */}
        <div className="user-type-selector">
          <button
            className={`type-btn ${userType === 'member' ? 'active' : ''}`}
            onClick={() => {
              setUserType('member');
              setMode('signin');
              setError('');
              setSuccess('');
            }}
          >
            Member
          </button>
          <button
            className={`type-btn ${userType === 'staff' ? 'active' : ''}`}
            onClick={() => {
              setUserType('staff');
              setMode('signin');
              setError('');
              setSuccess('');
            }}
          >
            Staff
          </button>
        </div>

        {/* Mode Selector */}
        <div className="mode-selector">
          <button
            className={`mode-btn ${mode === 'signin' ? 'active' : ''}`}
            onClick={() => {
              setMode('signin');
              setError('');
              setSuccess('');
            }}
          >
            Sign In
          </button>
          <button
            className={`mode-btn ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => {
              setMode('signup');
              setError('');
              setSuccess('');
            }}
          >
            Create Account
          </button>
        </div>

        {/* Messages */}
        {error && <div className="message error">{error}</div>}
        {success && <div className="message success">{success}</div>}

        {/* Sign In Form */}
        {mode === 'signin' && (
          <form onSubmit={handleSignIn} className="auth-form">
            {userType === 'member' ? (
              <>
                <div className="form-group">
                  <label htmlFor="email">Email Address</label>
                  <input
                    id="email"
                    type="email"
                    name="email"
                    placeholder="your.email@example.com"
                    value={signInForm.email}
                    onChange={handleSignInChange}
                    required
                  />
                </div>
              </>
            ) : (
              <>
                <div className="form-group">
                  <label htmlFor="username">Username</label>
                  <input
                    id="username"
                    type="text"
                    name="username"
                    placeholder="your_username"
                    value={signInForm.username}
                    onChange={handleSignInChange}
                    required
                  />
                </div>
              </>
            )}

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                name="password"
                placeholder="••••••••"
                value={signInForm.password}
                onChange={handleSignInChange}
                required
              />
            </div>

            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        )}

        {/* Sign Up Form */}
        {mode === 'signup' && (
          <form onSubmit={handleSignUp} className="auth-form">
            {userType === 'member' ? (
              <>
                <div className="form-group">
                  <label htmlFor="full_name">Full Name</label>
                  <input
                    id="full_name"
                    type="text"
                    name="full_name"
                    placeholder="Your Full Name"
                    value={signUpForm.full_name}
                    onChange={handleSignUpChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="email">Email Address</label>
                  <input
                    id="email"
                    type="email"
                    name="email"
                    placeholder="your.email@example.com"
                    value={signUpForm.email}
                    onChange={handleSignUpChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="phone">Phone Number (Optional)</label>
                  <input
                    id="phone"
                    type="tel"
                    name="phone"
                    placeholder="+1 (555) 123-4567"
                    value={signUpForm.phone}
                    onChange={handleSignUpChange}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="date_of_birth">Date of Birth (Optional)</label>
                  <input
                    id="date_of_birth"
                    type="date"
                    name="date_of_birth"
                    value={signUpForm.date_of_birth}
                    onChange={handleSignUpChange}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="form-group">
                  <label htmlFor="username">Username</label>
                  <input
                    id="username"
                    type="text"
                    name="username"
                    placeholder="your_username"
                    value={signUpForm.username}
                    onChange={handleSignUpChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="display_name">Display Name</label>
                  <input
                    id="display_name"
                    type="text"
                    name="display_name"
                    placeholder="Your Display Name"
                    value={signUpForm.display_name}
                    onChange={handleSignUpChange}
                    required
                  />
                </div>
              </>
            )}

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                name="password"
                placeholder="••••••••"
                value={signUpForm.password}
                onChange={handleSignUpChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm Password</label>
              <input
                id="confirmPassword"
                type="password"
                name="confirmPassword"
                placeholder="••••••••"
                value={signUpForm.confirmPassword}
                onChange={handleSignUpChange}
                required
              />
            </div>

            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>
        )}

        {/* Footer */}
        <div className="login-footer">
          <p>Secure • Fast • Reliable</p>
        </div>
      </div>
    </div>
  );
}
