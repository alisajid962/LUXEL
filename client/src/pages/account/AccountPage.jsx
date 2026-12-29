import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Nav, Tab, Button, Spinner, Alert, Modal, Form } from 'react-bootstrap';
import { useSelector, useDispatch } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { API, authHeader } from '../../utils/api';
import { loginSuccess } from '../../features/auth/authSlice';

// ─── Status Badge ──────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const map = {
    pending: { label: 'Pending', cls: 'status-pending' },
    processing: { label: 'Processing', cls: 'status-processing' },
    shipped: { label: 'Shipped', cls: 'status-shipped' },
    delivered: { label: 'Delivered', cls: 'status-delivered' },
    cancelled: { label: 'Cancelled', cls: 'status-cancelled' },
    returned: { label: 'Returned', cls: 'status-returned' },
  };
  const s = map[status] || { label: status, cls: '' };
  return (
    <span
      className={s.cls}
      style={{ padding: '3px 12px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600 }}
    >
      {s.label}
    </span>
  );
};

// ─── Orders Tab ────────────────────────────────────────────────────────────────
const OrdersTab = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const successOrder = searchParams.get('success');

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    axios.get(`${API}/orders/my-orders`, { headers: authHeader() })
      .then((res) => { if (res.data.success) setOrders(res.data.orders || []); })
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  const openOrderDetail = async (orderId) => {
    setLoadingDetail(true);
    setSelectedOrder({ loading: true });
    try {
      const res = await axios.get(`${API}/orders/${orderId}`, { headers: authHeader() });
      if (res.data.success) setSelectedOrder(res.data.order);
    } catch {
      setSelectedOrder(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  if (loading) return <div className="text-center py-4"><Spinner animation="border" style={{ color: '#1cc3e3' }} /></div>;

  return (
    <div>
      {successOrder && (
        <Alert variant="success" className="mb-4 d-flex align-items-center gap-3">
          <i className="bi bi-check-circle-fill fs-4 text-success" />
          <div>
            <strong>Order placed successfully!</strong>
            <p className="mb-0" style={{ fontSize: '0.875rem' }}>Order #{successOrder} is confirmed. Thank you for shopping with LUXEL.</p>
          </div>
        </Alert>
      )}

      {orders.length === 0 ? (
        <div className="bg-white rounded-3 border text-center py-5">
          <i className="bi bi-bag-x text-muted" style={{ fontSize: '3.5rem' }} />
          <h5 className="fw-bold mt-3">No orders yet</h5>
          <p className="text-muted">When you place your first order, it will appear here.</p>
          <Button as={Link} to="/products" variant="primary" style={{ borderRadius: 8 }}>Start Shopping</Button>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {orders.map((order) => (
            <div key={order.id} className="bg-white rounded-3 border p-4">
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                <div>
                  <p className="fw-bold mb-1" style={{ fontSize: '0.95rem' }}>#{order.order_number}</p>
                  <p className="text-muted mb-0" style={{ fontSize: '0.8rem' }}>
                    {new Date(order.created_at).toLocaleDateString('en-PK', { year: 'numeric', month: 'long', day: 'numeric' })}
                    {' • '}{order.item_count} item{Number(order.item_count) !== 1 ? 's' : ''}
                  </p>
                </div>
                <div className="text-end">
                  <StatusBadge status={order.status} />
                  <p className="fw-bold mb-0 mt-1" style={{ fontSize: '1rem' }}>PKR {Number(order.total_amount).toLocaleString()}</p>
                </div>
              </div>
              <div className="d-flex gap-2">
                <Button
                  variant="outline-primary"
                  size="sm"
                  style={{ borderRadius: 8, fontSize: '0.8rem' }}
                  onClick={() => openOrderDetail(order.id)}
                >
                  View Details
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Order Details Modal */}
      <Modal show={!!selectedOrder} onHide={() => setSelectedOrder(null)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold">
            {selectedOrder?.order_number ? `Order #${selectedOrder.order_number}` : 'Order Details'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {loadingDetail || selectedOrder?.loading ? (
            <div className="text-center py-4"><Spinner animation="border" style={{ color: '#1cc3e3' }} /></div>
          ) : selectedOrder && (
            <div>
              <div className="d-flex justify-content-between align-items-center mb-3 pb-3 border-bottom">
                <div>
                  <StatusBadge status={selectedOrder.status} />
                  <span className="ms-2 text-muted small">
                    Payment: <strong>{selectedOrder.payment_method?.toUpperCase()}</strong> ({selectedOrder.payment_status})
                  </span>
                </div>
                <span className="fw-bold fs-5" style={{ color: '#1cc3e3' }}>
                  PKR {Number(selectedOrder.total_amount).toLocaleString()}
                </span>
              </div>

              {selectedOrder.shipping_address_snapshot && (
                <div className="p-3 rounded bg-light mb-3 small">
                  <strong>Shipping Address:</strong><br />
                  {selectedOrder.shipping_address_snapshot.full_name} • {selectedOrder.shipping_address_snapshot.phone}<br />
                  {selectedOrder.shipping_address_snapshot.address_line1}, {selectedOrder.shipping_address_snapshot.city}, {selectedOrder.shipping_address_snapshot.state} {selectedOrder.shipping_address_snapshot.postal_code}
                </div>
              )}

              <h6 className="fw-bold mb-2">Items</h6>
              {(selectedOrder.items || []).map((item) => (
                <div key={item.id} className="d-flex justify-content-between align-items-center py-2 border-bottom small">
                  <div>
                    <div className="fw-semibold">{item.product_snapshot?.title || 'Product'}</div>
                    <div className="text-muted">
                      {item.product_snapshot?.size && `Size: ${item.product_snapshot.size} • `}
                      {item.product_snapshot?.color && `${item.product_snapshot.color} • `}
                      Qty: {item.quantity}
                    </div>
                  </div>
                  <div className="fw-bold">PKR {Number(item.total_price).toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}
        </Modal.Body>
      </Modal>
    </div>
  );
};

// ─── Profile Tab ───────────────────────────────────────────────────────────────
const ProfileTab = () => {
  const { user, token } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const [form, setForm] = useState({ first_name: '', last_name: '', phone: '' });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        phone: user.phone || '',
      });
    }
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await axios.put(`${API}/auth/profile`, form, { headers: authHeader() });
      if (res.data.success) {
        dispatch(loginSuccess({ user: res.data.user, token: token || localStorage.getItem('token') }));
        setFeedback({ type: 'success', text: 'Profile updated successfully!' });
      }
    } catch (err) {
      setFeedback({ type: 'danger', text: err.response?.data?.message || 'Failed to update profile.' });
    } finally {
      setSaving(false);
      setTimeout(() => setFeedback(null), 3000);
    }
  };

  return (
    <div className="bg-white rounded-3 border p-4">
      <h5 className="fw-bold mb-4">Personal Information</h5>

      {feedback && (
        <Alert variant={feedback.type} className="py-2 px-3 small">
          {feedback.text}
        </Alert>
      )}

      <Form onSubmit={handleSave}>
        <Row className="g-3">
          <Col md={6}>
            <label className="form-label small fw-semibold">First Name</label>
            <input
              className="form-control"
              id="profile-first-name"
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
              required
            />
          </Col>
          <Col md={6}>
            <label className="form-label small fw-semibold">Last Name</label>
            <input
              className="form-control"
              id="profile-last-name"
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
              required
            />
          </Col>
          <Col md={12}>
            <label className="form-label small fw-semibold">Email (Cannot change)</label>
            <input className="form-control" value={user?.email || ''} disabled style={{ background: '#f8fafc' }} />
          </Col>
          <Col md={6}>
            <label className="form-label small fw-semibold">Phone Number</label>
            <input
              className="form-control"
              id="profile-phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+92 300 1234567"
            />
          </Col>
        </Row>

        <div className="mt-4">
          <Button type="submit" disabled={saving} style={{ borderRadius: 8, background: '#1cc3e3', border: 'none', color: '#ffffff', fontWeight: 700 }}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </Form>
    </div>
  );
};

// ─── Wishlist Tab ──────────────────────────────────────────────────────────────
const WishlistTab = () => {
  const [wishlist, setWishlist] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API}/cart/wishlist`, { headers: authHeader() })
      .then((res) => { if (res.data.success) setWishlist(res.data.wishlist || []); })
      .catch(() => setWishlist([]))
      .finally(() => setLoading(false));
  }, []);

  const removeFromWishlist = async (productId) => {
    setWishlist((prev) => prev.filter((w) => w.product_id !== productId));
    axios.delete(`${API}/cart/wishlist/${productId}`, { headers: authHeader() }).catch(() => {});
  };

  if (loading) return <div className="text-center py-4"><Spinner animation="border" style={{ color: '#1cc3e3' }} /></div>;

  if (wishlist.length === 0) return (
    <div className="bg-white rounded-3 border text-center py-5">
      <i className="bi bi-heart text-muted" style={{ fontSize: '3.5rem' }} />
      <h5 className="fw-bold mt-3">Your wishlist is empty</h5>
      <p className="text-muted">Save items you love and come back to them anytime.</p>
      <Button as={Link} to="/products" variant="primary" style={{ borderRadius: 8 }}>Explore Products</Button>
    </div>
  );

  return (
    <Row className="g-3">
      {wishlist.map((item) => (
        <Col key={item.id} md={4} sm={6}>
          <div className="bg-white rounded-3 border overflow-hidden">
            <div style={{ height: 180, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {item.primary_image ? (
                <img src={item.primary_image} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : <i className="bi bi-tag text-muted" style={{ fontSize: '2.5rem' }} />}
            </div>
            <div className="p-3">
              {item.brand_name && <p className="text-muted mb-0" style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>{item.brand_name}</p>}
              <p className="fw-semibold mb-1" style={{ fontSize: '0.875rem' }}>{item.title}</p>
              <p className="fw-bold mb-2" style={{ color: '#1cc3e3' }}>PKR {Number(item.base_price).toLocaleString()}</p>
              <div className="d-flex gap-2">
                <Button as={Link} to={`/products/${item.slug}`} variant="primary" size="sm" className="flex-grow-1" style={{ borderRadius: 8, fontSize: '0.8rem' }}>
                  View Product
                </Button>
                <Button variant="outline-danger" size="sm" style={{ borderRadius: 8 }} onClick={() => removeFromWishlist(item.product_id)}>
                  <i className="bi bi-trash3" />
                </Button>
              </div>
            </div>
          </div>
        </Col>
      ))}
    </Row>
  );
};

// ─── Addresses Tab ─────────────────────────────────────────────────────────────
const AddressesTab = () => {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ address_line1: '', address_line2: '', city: '', state: '', postal_code: '', country: 'Pakistan', is_default_shipping: true });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const fetchAddresses = () => {
    axios.get(`${API}/auth/addresses`, { headers: authHeader() })
      .then((res) => { if (res.data.success) setAddresses(res.data.addresses || []); })
      .catch(() => setAddresses([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAddresses(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await axios.post(`${API}/auth/addresses`, form, { headers: authHeader() });
      if (res.data.success) {
        setShowModal(false);
        setForm({ address_line1: '', address_line2: '', city: '', state: '', postal_code: '', country: 'Pakistan', is_default_shipping: true });
        fetchAddresses();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save address');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    axios.delete(`${API}/auth/addresses/${id}`, { headers: authHeader() }).catch(() => {});
  };

  if (loading) return <div className="text-center py-4"><Spinner animation="border" style={{ color: '#1cc3e3' }} /></div>;

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="fw-bold mb-0">Saved Addresses</h5>
        <Button size="sm" variant="primary" onClick={() => setShowModal(true)}>
          <i className="bi bi-plus-lg me-1" />Add New Address
        </Button>
      </div>

      {addresses.length === 0 ? (
        <div className="bg-white rounded-3 border p-4 text-center py-5">
          <i className="bi bi-geo-alt text-muted" style={{ fontSize: '3rem' }} />
          <h5 className="fw-bold mt-3">No saved addresses</h5>
          <p className="text-muted">Save your delivery addresses for faster checkout.</p>
          <Button variant="primary" onClick={() => setShowModal(true)}>Add New Address</Button>
        </div>
      ) : (
        <Row className="g-3">
          {addresses.map((addr) => (
            <Col key={addr.id} md={6}>
              <div className="bg-white rounded-3 border p-4 h-100 d-flex flex-column justify-content-between">
                <div>
                  {addr.is_default_shipping && (
                    <span className="badge bg-info text-white mb-2">Default Shipping</span>
                  )}
                  <p className="fw-semibold mb-1">{addr.address_line1}</p>
                  {addr.address_line2 && <p className="text-muted small mb-1">{addr.address_line2}</p>}
                  <p className="text-muted small mb-0">{addr.city}, {addr.state} {addr.postal_code}</p>
                  <p className="text-muted small">{addr.country}</p>
                </div>
                <div className="pt-2 border-top d-flex justify-content-end">
                  <Button variant="outline-danger" size="sm" onClick={() => handleDelete(addr.id)}>
                    <i className="bi bi-trash3 me-1" />Remove
                  </Button>
                </div>
              </div>
            </Col>
          ))}
        </Row>
      )}

      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold">Add Delivery Address</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSave}>
          <Modal.Body>
            {error && <Alert variant="danger" className="py-2 small">{error}</Alert>}
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Street Address *</Form.Label>
              <Form.Control
                required
                placeholder="House #, Street, Sector/Area"
                value={form.address_line1}
                onChange={(e) => setForm({ ...form, address_line1: e.target.value })}
              />
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label className="small fw-semibold">Apartment / Landmark (Optional)</Form.Label>
              <Form.Control
                value={form.address_line2}
                onChange={(e) => setForm({ ...form, address_line2: e.target.value })}
              />
            </Form.Group>
            <Row className="g-3 mb-3">
              <Col md={6}>
                <Form.Label className="small fw-semibold">City *</Form.Label>
                <Form.Control required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </Col>
              <Col md={6}>
                <Form.Label className="small fw-semibold">Province / State *</Form.Label>
                <Form.Control required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              </Col>
            </Row>
            <Row className="g-3 mb-3">
              <Col md={6}>
                <Form.Label className="small fw-semibold">Postal Code *</Form.Label>
                <Form.Control required value={form.postal_code} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} />
              </Col>
              <Col md={6}>
                <Form.Label className="small fw-semibold">Country</Form.Label>
                <Form.Control value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
              </Col>
            </Row>
            <Form.Check
              type="checkbox"
              label="Set as default shipping address"
              checked={form.is_default_shipping}
              onChange={(e) => setForm({ ...form, is_default_shipping: e.target.checked })}
            />
          </Modal.Body>
          <Modal.Footer>
            <Button variant="light" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Address'}</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
};

// ─── Main Account Page ─────────────────────────────────────────────────────────
const AccountPage = ({ defaultTab: propTab }) => {
  const { user } = useSelector((state) => state.auth);
  const [searchParams] = useSearchParams();
  const resolvedTab = searchParams.has('success') ? 'orders' : (propTab || 'profile');
  const [activeKey, setActiveKey] = useState(resolvedTab);

  useEffect(() => {
    setActiveKey(searchParams.has('success') ? 'orders' : (propTab || 'profile'));
  }, [propTab, searchParams]);

  return (
    <div className="py-4" style={{ background: '#f8fafc', minHeight: '100vh' }}>
      <Container>
        {/* Header */}
        <div className="mb-5 d-flex align-items-center gap-4">
          <div
            style={{
              width: 72, height: 72, borderRadius: '50%',
              background: '#1cc3e3',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontWeight: 800, fontSize: '1.5rem', flexShrink: 0,
            }}
          >
            {user?.first_name?.[0]?.toUpperCase() || 'U'}
          </div>
          <div>
            <h4 className="fw-bold mb-0 section-heading">
              {user?.first_name} {user?.last_name}
            </h4>
            <p className="text-muted mb-1" style={{ fontSize: '0.875rem' }}>{user?.email}</p>
            <span className="brand-badge">{user?.role || 'Customer'}</span>
          </div>
        </div>

        <Tab.Container activeKey={activeKey} onSelect={(k) => k && setActiveKey(k)}>
          <Row className="g-4">
            {/* Sidebar */}
            <Col lg={3}>
              <div className="bg-white rounded-3 border p-2">
                <Nav className="flex-column gap-1">
                  {[
                    { key: 'profile', icon: 'bi-person', label: 'Profile' },
                    { key: 'orders', icon: 'bi-bag-check', label: 'My Orders' },
                    { key: 'wishlist', icon: 'bi-heart', label: 'Wishlist' },
                    { key: 'addresses', icon: 'bi-geo-alt', label: 'Addresses' },
                  ].map(({ key, icon, label }) => (
                    <Nav.Link
                      key={key}
                      eventKey={key}
                      className="d-flex align-items-center gap-2 rounded-2 px-3 py-2"
                      style={{
                        fontSize: '0.875rem',
                        fontWeight: activeKey === key ? 700 : 500,
                        color: activeKey === key ? '#1cc3e3' : '#475569',
                        background: activeKey === key ? 'rgba(28,195,227,0.1)' : 'transparent',
                        cursor: 'pointer',
                      }}
                    >
                      <i className={`bi ${icon}`} />{label}
                    </Nav.Link>
                  ))}
                </Nav>
              </div>
            </Col>

            {/* Content */}
            <Col lg={9}>
              <Tab.Content>
                <Tab.Pane eventKey="profile"><ProfileTab /></Tab.Pane>
                <Tab.Pane eventKey="orders"><OrdersTab /></Tab.Pane>
                <Tab.Pane eventKey="wishlist"><WishlistTab /></Tab.Pane>
                <Tab.Pane eventKey="addresses"><AddressesTab /></Tab.Pane>
              </Tab.Content>
            </Col>
          </Row>
        </Tab.Container>
      </Container>
    </div>
  );
};

export default AccountPage;
