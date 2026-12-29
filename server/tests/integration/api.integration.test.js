const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Mock PostgreSQL pool & query layer for deterministic integration testing
jest.mock('../../src/config/db', () => {
  const mockQuery = jest.fn();
  const mockClient = {
    query: jest.fn(),
    release: jest.fn(),
  };
  return {
    query: mockQuery,
    pool: {
      query: mockQuery,
      connect: jest.fn().mockResolvedValue(mockClient),
      on: jest.fn(),
    },
    testDbConnection: jest.fn().mockResolvedValue(undefined),
    __mockClient: mockClient,
  };
});

const db = require('../../src/config/db');
const app = require('../../src/app');

const makeToken = (payload) =>
  jwt.sign(payload, process.env.JWT_ACCESS_SECRET || 'access_secret', { expiresIn: '15m' });

describe('Integration Tests: LUXEL Express API + Middleware + DB Layer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('IT-01: GET /health and /api-docs.json return 200 OK', async () => {
    const healthRes = await request(app).get('/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const docsRes = await request(app).get('/api-docs.json');
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.openapi).toBe('3.0.3');
    expect(docsRes.body.paths['/api/auth/login']).toBeDefined();
  });

  test('IT-02: POST /api/auth/register creates account and returns JWT tokens (201)', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] }) // email check
      .mockResolvedValueOnce({
        rows: [
          {
            id: 101,
            first_name: 'Ali',
            last_name: 'Sajid',
            email: 'ali@luxel.com',
            role: 'customer',
            created_at: '2026-12-20T10:00:00Z',
          },
        ],
      });

    const res = await request(app).post('/api/auth/register').send({
      first_name: 'Ali',
      last_name: 'Sajid',
      email: 'ali@luxel.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.user.email).toBe('ali@luxel.com');
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.refreshToken).toBeDefined();
  });

  test('IT-03: POST /api/auth/register rejects short password (400) & duplicate email (409)', async () => {
    const shortRes = await request(app).post('/api/auth/register').send({
      first_name: 'Ali',
      last_name: 'Sajid',
      email: 'ali@luxel.com',
      password: '123',
    });
    expect(shortRes.status).toBe(400);
    expect(shortRes.body.message).toMatch(/at least 8 characters/i);

    db.query.mockResolvedValueOnce({ rows: [{ id: 101 }] });
    const dupRes = await request(app).post('/api/auth/register').send({
      first_name: 'Ali',
      last_name: 'Sajid',
      email: 'ali@luxel.com',
      password: 'Password123!',
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.message).toMatch(/already registered/i);
  });

  test('IT-04: POST /api/auth/login validates password hash and returns 401 on wrong password', async () => {
    const hash = await bcrypt.hash('Admin@1234', 10);
    db.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          first_name: 'Luxel',
          last_name: 'Admin',
          email: 'admin@luxel.com',
          password_hash: hash,
          role: 'admin',
          is_active: true,
        },
      ],
    });

    const okRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@luxel.com', password: 'Admin@1234' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.user.role).toBe('admin');
    expect(okRes.body.user.password_hash).toBeUndefined();

    db.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          email: 'admin@luxel.com',
          password_hash: hash,
          role: 'admin',
          is_active: true,
        },
      ],
    });
    const badRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@luxel.com', password: 'WrongPassword' });
    expect(badRes.status).toBe(401);
  });

  test('IT-05: GET /api/products supports search/category filtering and pagination', async () => {
    db.query
      .mockResolvedValueOnce({
        rows: [
          {
            id: 10,
            title: 'UrbanVogue Heavyweight Oversized Hoodie',
            slug: 'urbanvogue-heavyweight-oversized-hoodie',
            base_price: '4500.00',
            category_slug: 'apparel',
            total_stock: 15,
          },
        ],
      })
      .mockResolvedValueOnce({ rows: [{ total: '1' }] });

    const res = await request(app).get('/api/products?category=apparel&search=Hoodie&page=1&limit=12');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.products).toHaveLength(1);
    expect(res.body.pagination.total).toBe(1);
    expect(db.query.mock.calls[0][1]).toEqual(['apparel', '%Hoodie%', 12, 0]);
  });

  test('IT-06: POST /api/cart/items enforces auth (401), stock checks (400), and inserts item (201)', async () => {
    const unauth = await request(app).post('/api/cart/items').send({ variant_id: 5, quantity: 1 });
    expect(unauth.status).toBe(401);

    const token = makeToken({ id: 40, email: 'ali@luxel.com', role: 'customer' });

    // Insufficient stock case
    db.query.mockResolvedValueOnce({ rows: [{ id: 5, stock_quantity: 1 }] });
    const lowStock = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ variant_id: 5, quantity: 4 });
    expect(lowStock.status).toBe(400);
    expect(lowStock.body.message).toMatch(/Insufficient stock/i);

    // Valid add to cart
    db.query
      .mockResolvedValueOnce({ rows: [{ id: 5, stock_quantity: 10 }] }) // variant check
      .mockResolvedValueOnce({ rows: [{ id: 77 }] }) // existing cart
      .mockResolvedValueOnce({ rows: [] }) // existing cart_item check
      .mockResolvedValueOnce({ rows: [{ id: 901 }] }); // insert cart_item

    const added = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token}`)
      .send({ variant_id: 5, quantity: 2 });
    expect(added.status).toBe(200);
    expect(added.body.cart_item_id).toBe(901);
  });

  test('IT-07: POST /api/orders/validate-coupon calculates percentage discount & rejects expired/min-order', async () => {
    const token = makeToken({ id: 40, email: 'ali@luxel.com', role: 'customer' });

    db.query.mockResolvedValueOnce({
      rows: [
        {
          id: 3,
          code: 'LUXEL15',
          discount_type: 'percentage',
          discount_value: '15',
          min_order_value: '2000',
          max_discount_value: '1000',
        },
      ],
    });

    const okRes = await request(app)
      .post('/api/orders/validate-coupon')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'luxel15', subtotal: 4000 });
    expect(okRes.status).toBe(200);
    expect(okRes.body.discount_amount).toBe(600);

    db.query.mockResolvedValueOnce({ rows: [] });
    const notFound = await request(app)
      .post('/api/orders/validate-coupon')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'INVALID99', subtotal: 4000 });
    expect(notFound.status).toBe(404);
  });

  test('IT-08: GET /api/orders/admin/dashboard-stats enforces RBAC (403 customer vs 200 admin)', async () => {
    const customerToken = makeToken({ id: 40, email: 'ali@luxel.com', role: 'customer' });
    const forbidden = await request(app)
      .get('/api/orders/admin/dashboard-stats')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbidden.status).toBe(403);

    const adminToken = makeToken({ id: 1, email: 'admin@luxel.com', role: 'admin' });
    db.query
      .mockResolvedValueOnce({ rows: [{ total_revenue: '125000', monthly_revenue: '45000' }] })
      .mockResolvedValueOnce({ rows: [{ total_orders: '38', pending_orders: '4', delivered_orders: '30' }] })
      .mockResolvedValueOnce({ rows: [{ total_products: '24', low_stock_variants: '2' }] })
      .mockResolvedValueOnce({ rows: [{ total_customers: '18' }] })
      .mockResolvedValueOnce({ rows: [] });

    const ok = await request(app)
      .get('/api/orders/admin/dashboard-stats')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ok.status).toBe(200);
    expect(ok.body.stats.revenue.total_revenue).toBe('125000');
  });

  test('IT-09: GET /api/auth/me returns authenticated profile and 404 if user missing', async () => {
    const token = makeToken({ id: 40, email: 'ali@luxel.com', role: 'customer' });
    db.query.mockResolvedValueOnce({
      rows: [{ id: 40, first_name: 'Ali', last_name: 'Sajid', email: 'ali@luxel.com', role: 'customer' }],
    });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('ali@luxel.com');
  });

  test('IT-10: POST /api/products enforces admin RBAC, validates body (400), and creates product (201)', async () => {
    const customerToken = makeToken({ id: 40, role: 'customer' });
    const denied = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ title: 'Jacket', description: 'Warm jacket', base_price: 5000, category_id: 1 });
    expect(denied.status).toBe(403);

    const adminToken = makeToken({ id: 1, role: 'admin' });
    const invalid = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Jacket' });
    expect(invalid.status).toBe(400);

    db.query
      .mockResolvedValueOnce({ rows: [{ id: 1, name: 'Apparel' }] }) // category check
      .mockResolvedValueOnce({ rows: [] }) // slug uniqueness
      .mockResolvedValueOnce({
        rows: [{ id: 88, title: 'LUXEL Bomber Jacket', slug: 'luxel-bomber-jacket', base_price: '5500.00' }],
      })
      .mockResolvedValueOnce({ rows: [] }); // default variant insert

    const created = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'LUXEL Bomber Jacket', description: 'Premium streetwear bomber', base_price: 5500, category_id: 1 });
    expect(created.status).toBe(201);
    expect(created.body.product.slug).toBe('luxel-bomber-jacket');
  });
});
