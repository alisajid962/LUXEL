import React, { useState } from 'react';
import { Form, Button, Alert, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { loginSuccess } from '../../features/auth/authSlice';
import axios from 'axios';
import { API } from '../../utils/api';

const RegisterPage = () => {
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', password: '', confirm_password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.first_name || !form.last_name || !form.email || !form.password) {
      return setError('Please fill in all fields.');
    }
    if (form.password !== form.confirm_password) {
      return setError('Passwords do not match.');
    }
    if (form.password.length < 8) {
      return setError('Password must be at least 8 characters.');
    }

    setLoading(true);
    try {
      const res = await axios.post(`${API}/auth/register`, {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      if (res.data.success) {
        dispatch(loginSuccess({ user: res.data.user, token: res.data.accessToken }));
        localStorage.setItem('refreshToken', res.data.refreshToken);
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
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
      <div style={{ width: '100%', maxWidth: 460 }}>
        {/* LUXEL Logo */}
        <div className="text-center mb-4">
          <Link to="/" className="d-inline-flex align-items-center gap-2 text-decoration-none mb-3">
            <span style={{ fontWeight: 900, fontSize: '1.8rem', letterSpacing: '0.12em', color: '#1cc3e3' }}>
              LUXEL
            </span>
          </Link>
          <h3 className="fw-bold text-dark mb-1" style={{ letterSpacing: '-0.02em' }}>Create your account</h3>
          <p className="text-muted small">Join LUXEL to shop curated fashionware & apparel</p>
        </div>

        {/* Card */}
        <div className="bg-white p-4 p-md-5 rounded-3 border shadow-sm">
          {error && (
            <Alert variant="danger" className="py-2 px-3 small rounded-3">
              <i className="bi bi-exclamation-circle me-2" />{error}
            </Alert>
          )}

          <Form onSubmit={handleSubmit}>
            <div className="d-flex gap-3 mb-3">
              <Form.Group className="flex-grow-1">
                <Form.Label className="fw-semibold small text-dark">First Name</Form.Label>
                <Form.Control
                  id="reg-first-name"
                  name="first_name"
                  placeholder="Ali"
                  value={form.first_name}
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
              <Form.Group className="flex-grow-1">
                <Form.Label className="fw-semibold small text-dark">Last Name</Form.Label>
                <Form.Control
                  id="reg-last-name"
                  name="last_name"
                  placeholder="Sajid"
                  value={form.last_name}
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
            </div>

            <Form.Group className="mb-3">
              <Form.Label className="fw-semibold small text-dark">Email Address</Form.Label>
              <Form.Control
                id="reg-email"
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

            <Form.Group className="mb-3">
              <Form.Label className="fw-semibold small text-dark">Password</Form.Label>
              <Form.Control
                id="reg-password"
                type="password"
                name="password"
                placeholder="Min. 8 characters"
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

            <Form.Group className="mb-4">
              <Form.Label className="fw-semibold small text-dark">Confirm Password</Form.Label>
              <Form.Control
                id="reg-confirm-password"
                type="password"
                name="confirm_password"
                placeholder="Repeat your password"
                value={form.confirm_password}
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
              id="register-submit"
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
              {loading ? <><Spinner size="sm" className="me-2" />Creating account...</> : 'Create Account'}
            </Button>
          </Form>

          <p className="text-center mt-4 mb-0 text-muted small">
            Already have an account?{' '}
            <Link to="/login" style={{ color: '#1cc3e3', fontWeight: 700 }}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
