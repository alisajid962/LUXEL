const jwt = require('jsonwebtoken');
const { authMiddleware, requireRole } = require('../../src/middleware/auth.middleware');

describe('Unit Tests: Auth & RBAC Middleware', () => {
  const mockRes = () => {
    const res = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
  };

  test('UT-S01: rejects request with missing Authorization header (401)', () => {
    const req = { headers: {} };
    const res = mockRes();
    const next = jest.fn();

    authMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Authentication token required',
    });
    expect(next).not.toHaveBeenCalled();
  });

  test('UT-S02: rejects malformed or expired JWT token (401)', () => {
    const req = { headers: { authorization: 'Bearer invalid.jwt.token' } };
    const res = mockRes();
    const next = jest.fn();

    authMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Invalid or expired token',
    });
    expect(next).not.toHaveBeenCalled();
  });

  test('UT-S03: attaches decoded user payload and invokes next() for valid JWT', () => {
    const token = jwt.sign(
      { id: 40, email: 'ali@luxel.com', role: 'customer' },
      process.env.JWT_ACCESS_SECRET || 'access_secret',
      { expiresIn: '15m' }
    );
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    const next = jest.fn();

    authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user).toMatchObject({ id: 40, email: 'ali@luxel.com', role: 'customer' });
  });

  test('UT-S04: requireRole denies non-admin user on admin-only route (403)', () => {
    const middleware = requireRole(['admin']);
    const req = { user: { id: 40, role: 'customer' } };
    const res = mockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: 'Forbidden: Insufficient permissions',
    });
    expect(next).not.toHaveBeenCalled();
  });

  test('UT-S05: requireRole allows admin user to proceed', () => {
    const middleware = requireRole(['admin']);
    const req = { user: { id: 1, role: 'admin' } };
    const res = mockRes();
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });
});
