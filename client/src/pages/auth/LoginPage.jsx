import React, { useState } from 'react';
import { Form, Button, Alert, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { loginSuccess } from '../../features/auth/authSlice';
import axios from 'axios';
import { API } from '../../utils/api';

const LoginPage = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email || !form.password) {
      setError('Please fill in all fields.');
      return;
    }

    setLoading(true);
    try {
      const res = await axios.post(`${API}/auth/login`, form);
      if (res.data.success) {
        dispatch(loginSuccess({ user: res.data.user, token: res.data.accessToken }));
        localStorage.setItem('refreshToken', res.data.refreshToken);
        navigate(res.data.user.role === 'admin' ? '/admin' : '/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#ffffff',
        color: '#111827',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem 1rem',
      }}
    >
      <div style={{ width: '100%', maxWidth: 420 }}>
        {/* LUXEL Logo */}
        <div className="text-center mb-4">
          <Link to="/" className="d-inline-flex align-items-center gap-2 text-decoration-none mb-3">
            <span style={{ fontWeight: 900, fontSize: '1.8rem', letterSpacing: '0.12em', color: '#1cc3e3' }}>
              LUXEL
            </span>
          </Link>
          <h3 className="fw-bold text-dark mb-1" style={{ letterSpacing: '-0.02em' }}>Welcome back</h3>
          <p className="text-muted small">Sign in to access your fashion orders and wishlist</p>
        </div>

        {/* Card */}
        <div className="bg-white p-4 p-md-5 rounded-3 border shadow-sm">
          {error && (
            <Alert variant="danger" className="py-2 px-3 small rounded-3">
              <i className="bi bi-exclamation-circle me-2" />{error}
            </Alert>
          )}

          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3">
              <Form.Label className="fw-semibold small text-dark">
                Email Address
              </Form.Label>
              <Form.Control
                id="login-email"
                type="email"
                name="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange}
                required
                style={{
                  background: '#ffffff',
                  border: '1px solid #d1d5db',
                  color: '#111827',
                  borderRadius: 8,
                  padding: '10px 14px',
                }}
              />
            </Form.Group>

            <Form.Group className="mb-4">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <Form.Label className="fw-semibold small text-dark mb-0">
                  Password
                </Form.Label>
              </div>
              <Form.Control
                id="login-password"
                type="password"
                name="password"
                placeholder="••••••••"
                value={form.password}
                onChange={handleChange}
                required
                style={{
                  background: '#ffffff',
                  border: '1px solid #d1d5db',
                  color: '#111827',
                  borderRadius: 8,
                  padding: '10px 14px',
                }}
              />
            </Form.Group>

            <Button
              id="login-submit"
              type="submit"
              className="w-100 fw-bold py-2"
              disabled={loading}
              style={{
                borderRadius: 8,
                background: '#1cc3e3',
                borderColor: '#1cc3e3',
                color: '#ffffff',
              }}
            >
              {loading ? <><Spinner size="sm" className="me-2" />Signing in...</> : 'Sign In'}
            </Button>
          </Form>

          <p className="text-center mt-4 mb-0 text-muted small">
            Don't have an account?{' '}
            <Link to="/register" style={{ color: '#1cc3e3', fontWeight: 700 }}>
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
