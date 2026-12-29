const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { setCache, delCache } = require('../config/redis');

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// ─── Helpers ──────────────────────────────────────────────────────────────────
const generateTokens = (user) => {
  const accessToken = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_ACCESS_SECRET || 'access_secret',
    { expiresIn: '15m' }
  );
  const refreshToken = jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET || 'refresh_secret',
    { expiresIn: '7d' }
  );
  return { accessToken, refreshToken };
};

// ─── Register ─────────────────────────────────────────────────────────────────
const register = async (req, res, next) => {
  try {
    const { first_name, last_name, email, password, phone } = req.body;

    if (!first_name || !last_name || !email || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    }

    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const password_hash = await bcrypt.hash(password, 12);

    const result = await db.query(
      `INSERT INTO users (first_name, last_name, email, password_hash, phone, is_verified)
       VALUES ($1, $2, $3, $4, $5, false)
       RETURNING id, first_name, last_name, email, role, created_at`,
      [first_name.trim(), last_name.trim(), email.toLowerCase(), password_hash, phone || null]
    );

    const user = result.rows[0];
    const { accessToken, refreshToken } = generateTokens(user);
    await setCache(`session:${user.id}`, { userId: user.id, role: user.role, refreshToken }, SESSION_TTL_SECONDS);

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      user,
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

// ─── Login ────────────────────────────────────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password required' });
    }

    const result = await db.query(
      `SELECT id, first_name, last_name, email, password_hash, role, avatar_url, is_active
       FROM users WHERE email = $1`,
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const user = result.rows[0];

    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Account has been deactivated' });
    }

    if (!user.password_hash) {
      return res.status(401).json({ success: false, message: 'Please login with Google' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const { accessToken, refreshToken } = generateTokens(user);
    const { password_hash, ...userSafe } = user;
    await setCache(`session:${user.id}`, { userId: user.id, role: user.role, refreshToken }, SESSION_TTL_SECONDS);

    res.json({
      success: true,
      message: 'Login successful',
      user: userSafe,
      accessToken,
      refreshToken,
    });
  } catch (err) {
    next(err);
  }
};

// ─── Get Current User ─────────────────────────────────────────────────────────
const getMe = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT id, first_name, last_name, email, role, avatar_url, phone, is_verified, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, user: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// ─── Refresh Token ────────────────────────────────────────────────────────────
const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken: token } = req.body;
    if (!token) {
      return res.status(400).json({ success: false, message: 'Refresh token required' });
    }
    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET || 'refresh_secret');
    const result = await db.query(
      'SELECT id, email, role FROM users WHERE id = $1 AND is_active = true',
      [decoded.id]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid refresh token' });
    }
    const { accessToken, refreshToken: newRefresh } = generateTokens(result.rows[0]);
    await setCache(`session:${result.rows[0].id}`, { userId: result.rows[0].id, role: result.rows[0].role, refreshToken: newRefresh }, SESSION_TTL_SECONDS);
    res.json({ success: true, accessToken, refreshToken: newRefresh });
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }
    next(err);
  }
};

// ─── Update Current User Profile ──────────────────────────────────────────────
const updateProfile = async (req, res, next) => {
  try {
    const { first_name, last_name, phone } = req.body;
    if (!first_name || !last_name) {
      return res.status(400).json({ success: false, message: 'First name and last name are required' });
    }
    const result = await db.query(
      `UPDATE users
       SET first_name = $1, last_name = $2, phone = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING id, first_name, last_name, email, role, avatar_url, phone, is_verified, created_at`,
      [first_name.trim(), last_name.trim(), phone || null, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, user: result.rows[0], message: 'Profile updated successfully' });
  } catch (err) {
    next(err);
  }
};

// ─── User Addresses ───────────────────────────────────────────────────────────
const getAddresses = async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT * FROM addresses WHERE user_id = $1 ORDER BY is_default_shipping DESC, created_at DESC',
      [req.user.id]
    );
    res.json({ success: true, addresses: result.rows });
  } catch (err) {
    next(err);
  }
};

const addAddress = async (req, res, next) => {
  try {
    const { address_line1, address_line2, city, state, postal_code, country, is_default_shipping } = req.body;
    if (!address_line1 || !city || !state || !postal_code) {
      return res.status(400).json({ success: false, message: 'Address line 1, city, state, and postal code are required' });
    }
    if (is_default_shipping) {
      await db.query('UPDATE addresses SET is_default_shipping = false WHERE user_id = $1', [req.user.id]);
    }
    const result = await db.query(
      `INSERT INTO addresses (user_id, address_line1, address_line2, city, state, postal_code, country, is_default_shipping)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [req.user.id, address_line1.trim(), address_line2 || null, city.trim(), state.trim(), postal_code.trim(), country || 'Pakistan', !!is_default_shipping]
    );
    res.status(201).json({ success: true, address: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

const deleteAddress = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'DELETE FROM addresses WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Address not found' });
    }
    res.json({ success: true, message: 'Address deleted' });
  } catch (err) {
    next(err);
  }
};

// ─── Logout ───────────────────────────────────────────────────────────────────
const logout = async (req, res) => {
  if (req.user?.id) {
    await delCache(`session:${req.user.id}`);
  }
  res.json({ success: true, message: 'Logged out successfully' });
};

module.exports = { register, login, getMe, updateProfile, getAddresses, addAddress, deleteAddress, refreshToken, logout };
