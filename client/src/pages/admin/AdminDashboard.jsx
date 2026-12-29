import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Nav, Tab, Table, Button, Badge, Spinner, Form, Alert, Modal, InputGroup, Card } from 'react-bootstrap';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API, authHeader } from '../../utils/api';

// ─── Stat Card ─────────────────────────────────────────────────────────────────
const StatCard = ({ label, value, change, icon, color }) => (
  <div className="stat-card p-4">
    <div className="d-flex align-items-center justify-content-between mb-3">
      <span className="text-muted fw-semibold" style={{ fontSize: '0.75rem', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
        {label}
      </span>
      <div style={{ width: 44, height: 44, borderRadius: 12, background: color + '20', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <i className={`bi ${icon}`} style={{ color, fontSize: '1.2rem' }} />
      </div>
    </div>
    <h3 className="fw-bold mb-1" style={{ letterSpacing: '-0.02em' }}>{value}</h3>
    {change && (
      <span style={{ fontSize: '0.78rem', color: change.startsWith('+') ? '#10b981' : '#ef4444', fontWeight: 600 }}>
        {change}
      </span>
    )}
  </div>
);

// ─── Overview Tab ──────────────────────────────────────────────────────────────
const OverviewTab = ({ onViewAllOrders }) => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    axios.get(`${API}/orders/admin/dashboard-stats`, { headers: authHeader() })
      .then((res) => { if (res.data.success) setStats(res.data.stats); })
      .catch((err) => {
        setError(err.response?.data?.message || 'Unable to load dashboard stats from database.');
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-center py-5"><Spinner animation="border" style={{ color: '#1cc3e3' }} /></div>;

  if (error && !stats) {
    return <Alert variant="warning">{error}</Alert>;
  }

  const rev30d = parseFloat(stats?.revenue?.revenue_30d || 0);
  const revPrev = parseFloat(stats?.revenue?.revenue_prev_30d || 0);
  const revChange = revPrev > 0 ? `${rev30d >= revPrev ? '+' : ''}${(((rev30d - revPrev) / revPrev) * 100).toFixed(1)}%` : '+0.0%';

  const statusColors = { pending: '#f59e0b', processing: '#3b82f6', shipped: '#06b6d4', delivered: '#10b981', cancelled: '#ef4444', returned: '#8b5cf6' };

  return (
    <div>
      {/* Stat Cards */}
      <Row className="g-4 mb-5">
        <Col md={3} sm={6}>
          <StatCard
            label="Total Revenue"
            value={`PKR ${(parseFloat(stats?.revenue?.total_revenue || 0) / 1000).toFixed(0)}K`}
            change={revChange + ' vs last month'}
            icon="bi-graph-up-arrow"
            color="#1cc3e3"
          />
        </Col>
        <Col md={3} sm={6}>
          <StatCard
            label="Total Orders"
            value={stats?.orders?.total_orders || 0}
            change={`${stats?.orders?.pending_orders || 0} pending`}
            icon="bi-bag-check"
            color="#10b981"
          />
        </Col>
        <Col md={3} sm={6}>
          <StatCard
            label="Active Products"
            value={stats?.products?.active_products || 0}
            change={`${stats?.products?.featured_products || 0} featured`}
            icon="bi-box-seam"
            color="#f59e0b"
          />
        </Col>
        <Col md={3} sm={6}>
          <StatCard
            label="Total Customers"
            value={stats?.users?.total_users || 0}
            change={`+${stats?.users?.new_users_30d || 0} this month`}
            icon="bi-people"
            color="#ec4899"
          />
        </Col>
      </Row>

      {/* AI Metrics Row */}
      <Row className="g-4 mb-5">
        {[
          { label: 'AI Recommendation CTR', value: '24.6%', icon: '🎯', desc: 'Click-through on AI picks' },
          { label: 'Semantic Search Usage', value: '38%', icon: '🔍', desc: 'Queries via semantic search' },
          { label: 'Avg Order Value', value: 'PKR 3,563', icon: '💰', desc: 'Per completed order' },
          { label: 'Customer Retention', value: '68%', icon: '🔄', desc: 'Repeat purchase rate' },
        ].map(({ label, value, icon, desc }) => (
          <Col key={label} md={3} sm={6}>
            <div className="bg-white rounded-3 border p-3 h-100 text-center">
              <div style={{ fontSize: '1.8rem' }}>{icon}</div>
              <h5 className="fw-bold mt-2 mb-0" style={{ color: '#1cc3e3' }}>{value}</h5>
              <p className="fw-semibold mb-0" style={{ fontSize: '0.8rem' }}>{label}</p>
              <p className="text-muted mb-0" style={{ fontSize: '0.75rem' }}>{desc}</p>
            </div>
          </Col>
        ))}
      </Row>

      {/* Recent Orders */}
      <div className="bg-white rounded-3 border">
        <div className="p-4 border-bottom d-flex justify-content-between align-items-center">
          <h6 className="fw-bold mb-0">Recent Orders</h6>
          <Button variant="link" onClick={onViewAllOrders} style={{ fontSize: '0.875rem' }}>View All</Button>
        </div>
        <div className="table-responsive">
          <Table hover className="mb-0">
            <thead style={{ background: '#f8fafc' }}>
              <tr>
                {['Order #', 'Customer', 'Amount', 'Status', 'Payment', 'Date'].map((h) => (
                  <th key={h} style={{ fontSize: '0.775rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', fontWeight: 600, padding: '12px 16px', border: 'none' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(stats?.recent_orders || []).map((order) => (
                <tr key={order.order_number}>
                  <td style={{ padding: '12px 16px', fontSize: '0.875rem', fontWeight: 600 }}>#{order.order_number}</td>
                  <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>{order.first_name} {order.last_name}</td>
                  <td style={{ padding: '12px 16px', fontSize: '0.875rem', fontWeight: 600 }}>PKR {Number(order.total_amount).toLocaleString()}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{
                      padding: '3px 10px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600,
                      background: (statusColors[order.status] || '#94a3b8') + '20',
                      color: statusColors[order.status] || '#94a3b8',
                    }}>
                      {order.status}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ fontSize: '0.75rem', color: order.payment_status === 'paid' ? '#10b981' : '#f59e0b', fontWeight: 600 }}>
                      {order.payment_status}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', fontSize: '0.8rem', color: '#64748b' }}>
                    {new Date(order.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      </div>
    </div>
  );
};

// ─── Orders Management Tab ─────────────────────────────────────────────────────
const OrdersTab = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [updating, setUpdating] = useState(null);

  useEffect(() => {
    setLoading(true);
    const params = statusFilter ? `?status=${statusFilter}` : '';
    axios.get(`${API}/orders${params}`, { headers: authHeader() })
      .then((res) => { if (res.data.success) setOrders(res.data.orders || []); })
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  const updateStatus = async (orderId, newStatus) => {
    setUpdating(orderId);
    try {
      await axios.put(`${API}/orders/${orderId}/status`, { status: newStatus }, { headers: authHeader() });
      setOrders((prev) => prev.map((o) => o.id === orderId ? { ...o, status: newStatus } : o));
    } catch (err) {
      console.error(err);
    } finally {
      setUpdating(null);
    }
  };

  const statusColors = { pending: '#f59e0b', processing: '#3b82f6', shipped: '#06b6d4', delivered: '#10b981', cancelled: '#ef4444', returned: '#8b5cf6' };

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <h5 className="fw-bold mb-0">All Orders</h5>
        <Form.Select
          id="admin-order-status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{ width: 'auto', fontSize: '0.875rem' }}
        >
          <option value="">All Statuses</option>
          {['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'].map((s) => (
            <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
          ))}
        </Form.Select>
      </div>

      {loading ? (
        <div className="text-center py-5"><Spinner animation="border" style={{ color: '#1cc3e3' }} /></div>
      ) : (
        <div className="bg-white rounded-3 border">
          <div className="table-responsive">
            <Table hover className="mb-0">
              <thead style={{ background: '#f8fafc' }}>
                <tr>
                  {['Order #', 'Customer', 'Items', 'Total', 'Status', 'Payment', 'Date', 'Actions'].map((h) => (
                    <th key={h} style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', fontWeight: 600, padding: '12px 16px', border: 'none', whiteSpace: 'nowrap' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td style={{ padding: '12px 16px', fontWeight: 600, fontSize: '0.875rem' }}>#{order.order_number}</td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>{order.first_name} {order.last_name}</td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>{order.item_count}</td>
                    <td style={{ padding: '12px 16px', fontWeight: 600, fontSize: '0.875rem' }}>PKR {Number(order.total_amount).toLocaleString()}</td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{
                        padding: '3px 10px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 600,
                        background: (statusColors[order.status] || '#94a3b8') + '20',
                        color: statusColors[order.status] || '#94a3b8',
                      }}>{order.status}</span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '0.75rem', fontWeight: 600, color: order.payment_status === 'paid' ? '#10b981' : '#f59e0b' }}>
                      {order.payment_status}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '0.78rem', color: '#64748b', whiteSpace: 'nowrap' }}>
                      {new Date(order.created_at).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <Form.Select
                        size="sm"
                        value={order.status}
                        onChange={(e) => updateStatus(order.id, e.target.value)}
                        disabled={updating === order.id}
                        style={{ fontSize: '0.775rem', width: 130 }}
                      >
                        {['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </Form.Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Category Create / Edit Modal ──────────────────────────────────────────────
const CategoryModal = ({ show, onHide, onCategorySaved, editingCategory }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editingCategory) {
      setName(editingCategory.name || '');
      setDescription(editingCategory.description || '');
      setImageUrl(editingCategory.image_url || '');
    } else {
      setName('');
      setDescription('');
      setImageUrl('');
    }
    setError('');
  }, [editingCategory, show]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Category name is required');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const payload = { name: name.trim(), description: description.trim(), image_url: imageUrl.trim() };
      const res = editingCategory
        ? await axios.put(`${API}/products/categories/${editingCategory.id}`, payload, { headers: authHeader() })
        : await axios.post(`${API}/products/categories`, payload, { headers: authHeader() });
      if (res.data.success) {
        onCategorySaved(res.data.category);
        onHide();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save category');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton>
        <Modal.Title className="h5 fw-bold mb-0">
          {editingCategory ? `Edit Category: ${editingCategory.name}` : 'Create New Category'}
        </Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          {error && <Alert variant="danger" className="py-2">{error}</Alert>}
          <Form.Group className="mb-3">
            <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Category Name *</Form.Label>
            <Form.Control
              type="text"
              placeholder="e.g. Footwear, Winter Jackets, Running Shoes"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Description</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              placeholder="Brief description of products in this category..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Banner / Cover Image URL (Optional)</Form.Label>
            <Form.Control
              type="url"
              placeholder="https://images.unsplash.com/..."
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
            {imageUrl && (
              <div className="mt-2 text-center">
                <img
                  src={imageUrl}
                  alt="Preview"
                  style={{ maxHeight: 100, borderRadius: 8, objectFit: 'cover', width: '100%' }}
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              </div>
            )}
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onHide} disabled={loading}>Cancel</Button>
          <Button
            type="submit"
            disabled={loading}
            style={{ background: '#1cc3e3', border: 'none', borderRadius: 8 }}
          >
            {loading ? <Spinner animation="border" size="sm" /> : (editingCategory ? 'Update Category' : 'Create Category')}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

// ─── Brand Creation Modal ───────────────────────────────────────────────────────
const BrandModal = ({ show, onHide, onBrandCreated }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [website, setWebsite] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Brand name is required');
    setLoading(true);
    setError('');
    try {
      const res = await axios.post(
        `${API}/products/brands`,
        { name: name.trim(), description: description.trim(), website: website.trim() },
        { headers: authHeader() }
      );
      if (res.data.success) {
        onBrandCreated(res.data.brand);
        setName('');
        setDescription('');
        setWebsite('');
        onHide();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create brand');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton>
        <Modal.Title className="h5 fw-bold mb-0">Add New Brand</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          {error && <Alert variant="danger" className="py-2">{error}</Alert>}
          <Form.Group className="mb-3">
            <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Brand Name *</Form.Label>
            <Form.Control
              type="text"
              placeholder="e.g. LUXEL, Zara, UrbanVogue, Nike"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Website (Optional)</Form.Label>
            <Form.Control
              type="url"
              placeholder="https://..."
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Description</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              placeholder="Brand bio..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onHide} disabled={loading}>Cancel</Button>
          <Button
            type="submit"
            disabled={loading}
            style={{ background: '#1cc3e3', border: 'none', borderRadius: 8 }}
          >
            {loading ? <Spinner animation="border" size="sm" /> : 'Save Brand'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

// ─── Category-First Product Upload / Edit Modal ─────────────────────────────────
const ProductModal = ({
  show,
  onHide,
  onProductSaved,
  initialCategoryId,
  editingProduct,
  categories,
  brands,
  onOpenCategoryModal,
  onOpenBrandModal
}) => {
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [title, setTitle] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [comparePrice, setComparePrice] = useState('');
  const [gender, setGender] = useState('unisex');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [size, setSize] = useState('42');
  const [color, setColor] = useState('Black');
  const [stockQuantity, setStockQuantity] = useState('25');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editingProduct) {
      setCategoryId(editingProduct.category_id || '');
      setBrandId(editingProduct.brand_id || '');
      setTitle(editingProduct.title || '');
      setBasePrice(editingProduct.base_price || '');
      setComparePrice(editingProduct.compare_price || '');
      setGender(editingProduct.gender || 'unisex');
      setDescription(editingProduct.description || '');
      setImageUrl(editingProduct.primary_image || '');
      setIsFeatured(!!editingProduct.is_featured);
    } else {
      setCategoryId(initialCategoryId || categories[0]?.id || '');
      setBrandId('');
      setTitle('');
      setBasePrice('');
      setComparePrice('');
      setGender('unisex');
      setDescription('');
      setImageUrl('');
      setIsFeatured(false);
      setSize('M');
      setColor('Black');
      setStockQuantity('25');
    }
    setError('');
  }, [editingProduct, initialCategoryId, categories, show]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!categoryId) return setError('Please select or create a category first.');
    if (!title.trim()) return setError('Product title is required.');
    if (!basePrice || parseFloat(basePrice) <= 0) return setError('Valid base price is required.');

    setLoading(true);
    setError('');

    const payload = {
      category_id: categoryId,
      brand_id: brandId || null,
      title: title.trim(),
      base_price: parseFloat(basePrice),
      compare_price: comparePrice ? parseFloat(comparePrice) : null,
      gender,
      description: description.trim() || title.trim(),
      is_featured: isFeatured,
      image_url: imageUrl.trim() || 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=80',
    };

    if (!editingProduct) {
      payload.variants = [
        {
          size: size.trim() || 'Standard',
          color: color.trim() || 'Black',
          color_code: '#18181b',
          stock_quantity: parseInt(stockQuantity) || 20,
        }
      ];
    }

    try {
      const res = editingProduct
        ? await axios.put(`${API}/products/${editingProduct.id}`, payload, { headers: authHeader() })
        : await axios.post(`${API}/products`, payload, { headers: authHeader() });
      if (res.data.success) {
        onProductSaved(res.data.product);
        onHide();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Modal.Header closeButton>
        <div>
          <span className="badge bg-primary-subtle text-primary mb-1">
            {editingProduct ? 'Edit Product' : 'Step-by-Step Upload'}
          </span>
          <Modal.Title className="h5 fw-bold mb-0">
            {editingProduct ? `Update: ${editingProduct.title}` : 'Upload Product in Category'}
          </Modal.Title>
        </div>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body style={{ maxHeight: '75vh', overflowY: 'auto' }}>
          {error && <Alert variant="danger" className="py-2">{error}</Alert>}

          {/* 1. Category Selection (Mandatory Step 1) */}
          <div className="p-3 mb-4 rounded-3 border bg-light">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <Form.Label className="fw-bold mb-0" style={{ fontSize: '0.9rem', color: '#4338ca' }}>
                <i className="bi bi-folder2-open me-2" />1. Select Category *
              </Form.Label>
              <Button
                variant="outline-primary"
                size="sm"
                onClick={onOpenCategoryModal}
                style={{ fontSize: '0.78rem', borderRadius: 6 }}
              >
                <i className="bi bi-plus-lg me-1" />New Category
              </Button>
            </div>
            <Form.Select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
              style={{ fontWeight: 600 }}
            >
              <option value="">-- Choose Category to Upload Into --</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  📁 {c.name} {c.product_count !== undefined ? `(${c.product_count} existing products)` : ''}
                </option>
              ))}
            </Form.Select>
            <Form.Text className="text-muted" style={{ fontSize: '0.78rem' }}>
              Every product belongs directly to a category.
            </Form.Text>
          </div>

          {/* 2. Basic Information */}
          <h6 className="fw-bold mb-3" style={{ fontSize: '0.9rem' }}>
            <i className="bi bi-info-circle me-2 text-primary" />2. Product Details
          </h6>
          <Row className="g-3 mb-3">
            <Col md={8}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Product Title *</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="e.g. LUXEL Oversized Streetwear Hoodie"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <div className="d-flex justify-content-between align-items-center">
                  <Form.Label className="fw-semibold mb-1" style={{ fontSize: '0.85rem' }}>Brand</Form.Label>
                  <button
                    type="button"
                    className="btn btn-link p-0 text-decoration-none"
                    style={{ fontSize: '0.75rem' }}
                    onClick={onOpenBrandModal}
                  >
                    + Add Brand
                  </button>
                </div>
                <Form.Select
                  value={brandId}
                  onChange={(e) => setBrandId(e.target.value)}
                >
                  <option value="">-- Select Brand --</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <Row className="g-3 mb-3">
            <Col md={4}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Base Price (PKR) *</Form.Label>
                <Form.Control
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="e.g. 7499"
                  value={basePrice}
                  onChange={(e) => setBasePrice(e.target.value)}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Compare Price (Original PKR)</Form.Label>
                <Form.Control
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 9999"
                  value={comparePrice}
                  onChange={(e) => setComparePrice(e.target.value)}
                />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Target Gender</Form.Label>
                <Form.Select value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="unisex">Unisex</option>
                  <option value="men">Men</option>
                  <option value="women">Women</option>
                  <option value="kids">Kids</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>

          <Form.Group className="mb-3">
            <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Description *</Form.Label>
            <Form.Control
              as="textarea"
              rows={3}
              placeholder="High quality craftsmanship, breathable mesh, responsive foam..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Form.Group>

          {/* 3. Image URL */}
          <h6 className="fw-bold mb-3 mt-4" style={{ fontSize: '0.9rem' }}>
            <i className="bi bi-image me-2 text-primary" />3. Product Image
          </h6>
          <Form.Group className="mb-3">
            <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Image URL</Form.Label>
            <Form.Control
              type="url"
              placeholder="https://images.unsplash.com/photo-..."
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
            />
            {imageUrl && (
              <div className="mt-2 text-center p-2 border rounded bg-light">
                <img
                  src={imageUrl}
                  alt="Product preview"
                  style={{ maxHeight: 140, objectFit: 'contain' }}
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              </div>
            )}
          </Form.Group>

          {/* 4. Initial Stock & Variants (Create only) */}
          {!editingProduct && (
            <>
              <h6 className="fw-bold mb-3 mt-4" style={{ fontSize: '0.9rem' }}>
                <i className="bi bi-stack me-2 text-primary" />4. Initial Variant & Stock
              </h6>
              <Row className="g-3 mb-3">
                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Size</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="e.g. 42 or M"
                      value={size}
                      onChange={(e) => setSize(e.target.value)}
                    />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Color Name</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="e.g. Crimson Red / Black"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                    />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="fw-semibold" style={{ fontSize: '0.85rem' }}>Initial Stock Units</Form.Label>
                    <Form.Control
                      type="number"
                      min="0"
                      value={stockQuantity}
                      onChange={(e) => setStockQuantity(e.target.value)}
                    />
                  </Form.Group>
                </Col>
              </Row>
            </>
          )}

          <Form.Check
            type="checkbox"
            id="featured-check"
            label="Mark as Featured Product (Highlights on Homepage)"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="fw-semibold"
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={onHide} disabled={loading}>Cancel</Button>
          <Button
            type="submit"
            disabled={loading}
            style={{ background: '#1cc3e3', border: 'none', borderRadius: 8 }}
          >
            {loading ? <Spinner animation="border" size="sm" /> : (editingProduct ? 'Update Product' : 'Save & Publish Product')}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
};

// ─── Categories Management Tab ─────────────────────────────────────────────────
const CategoriesTab = ({
  categories,
  loading,
  onOpenCategoryModal,
  onEditCategory,
  onDeleteCategory,
  onAddProductForCategory,
  onViewCategoryProducts
}) => {
  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div>
          <h5 className="fw-bold mb-1">Product Categories ({categories.length})</h5>
          <p className="text-muted mb-0" style={{ fontSize: '0.85rem' }}>
            Define categories first, then organize and upload your products under each category.
          </p>
        </div>
        <Button
          onClick={onOpenCategoryModal}
          style={{ background: '#1cc3e3', border: 'none', borderRadius: 8 }}
          size="sm"
        >
          <i className="bi bi-folder-plus me-1" />New Category
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-5"><Spinner animation="border" style={{ color: '#1cc3e3' }} /></div>
      ) : categories.length === 0 ? (
        <div className="bg-white rounded-3 border p-5 text-center">
          <i className="bi bi-folder2-open text-muted" style={{ fontSize: '3rem' }} />
          <h6 className="fw-bold mt-3">No Categories Found</h6>
          <p className="text-muted" style={{ fontSize: '0.85rem' }}>
            Start by creating your first category (e.g. Footwear, Apparel, Sneakers).
          </p>
          <Button onClick={onOpenCategoryModal} variant="primary" size="sm">
            Create First Category
          </Button>
        </div>
      ) : (
        <Row className="g-4">
          {categories.map((c) => (
            <Col key={c.id} md={4} sm={6}>
              <div className="bg-white rounded-3 border h-100 d-flex flex-column overflow-hidden shadow-sm">
                {c.image_url ? (
                  <div style={{ height: 130, background: '#f1f5f9', overflow: 'hidden' }}>
                    <img
                      src={c.image_url}
                      alt={c.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={(e) => { e.target.style.display = 'none'; }}
                    />
                  </div>
                ) : (
                  <div
                    style={{
                      height: 70,
                      background: 'linear-gradient(135deg, rgba(99,102,241,0.1), rgba(236,72,153,0.1))',
                      display: 'flex',
                      alignItems: 'center',
                      paddingLeft: 20,
                    }}
                  >
                    <i className="bi bi-folder-fill text-primary" style={{ fontSize: '1.8rem' }} />
                  </div>
                )}
                <div className="p-3 flex-grow-1 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <h6 className="fw-bold mb-0 text-dark">{c.name}</h6>
                      <Badge bg="primary" pill style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                        {c.product_count || 0} Products
                      </Badge>
                    </div>
                    <p className="text-muted mb-2" style={{ fontSize: '0.78rem' }}>
                      <code>/{c.slug}</code>
                    </p>
                    <p className="text-secondary mb-3" style={{ fontSize: '0.82rem', minHeight: 38 }}>
                      {c.description || 'No description provided.'}
                    </p>
                  </div>
                  <div className="d-flex gap-2 pt-2 border-top">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-grow-1"
                      style={{ fontSize: '0.78rem', borderRadius: 6 }}
                      onClick={() => onAddProductForCategory(c.id)}
                    >
                      <i className="bi bi-plus-lg me-1" />Add Product
                    </Button>
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      style={{ fontSize: '0.78rem', borderRadius: 6 }}
                      onClick={() => onViewCategoryProducts(c.slug)}
                    >
                      View
                    </Button>
                    <Button
                      variant="outline-primary"
                      size="sm"
                      title="Edit Category"
                      style={{ fontSize: '0.78rem', borderRadius: 6 }}
                      onClick={() => onEditCategory(c)}
                    >
                      <i className="bi bi-pencil" />
                    </Button>
                    <Button
                      variant="outline-danger"
                      size="sm"
                      title="Delete Category"
                      style={{ fontSize: '0.78rem', borderRadius: 6 }}
                      onClick={() => onDeleteCategory(c)}
                    >
                      <i className="bi bi-trash" />
                    </Button>
                  </div>
                </div>
              </div>
            </Col>
          ))}
        </Row>
      )}
    </div>
  );
};

// ─── Products Management Tab ───────────────────────────────────────────────────
const ProductsTab = ({
  products,
  loading,
  categories,
  selectedCategory,
  onCategoryFilterChange,
  onOpenProductModal,
  onEditProduct,
  onDeleteProduct,
  onOpenCategoryModal,
}) => {
  const [search, setSearch] = useState('');

  const filteredProducts = products.filter((p) => {
    const matchesCategory = selectedCategory
      ? (p.category_slug === selectedCategory || p.category_name?.toLowerCase() === selectedCategory.toLowerCase())
      : true;
    const matchesSearch = search
      ? p.title?.toLowerCase().includes(search.toLowerCase()) || p.brand_name?.toLowerCase().includes(search.toLowerCase())
      : true;
    return matchesCategory && matchesSearch;
  });

  if (loading) return <div className="text-center py-5"><Spinner animation="border" style={{ color: '#1cc3e3' }} /></div>;

  return (
    <div>
      {/* Category filter + Add Product header */}
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
        <div>
          <h5 className="fw-bold mb-1">Product Catalog ({filteredProducts.length})</h5>
          {selectedCategory && (
            <span className="badge bg-indigo-subtle text-indigo" style={{ fontSize: '0.8rem', background: '#e0e7ff', color: '#4338ca' }}>
              Filtered by Category: <strong>{selectedCategory}</strong>
              <button
                type="button"
                className="btn-close ms-2"
                style={{ fontSize: '0.65rem' }}
                onClick={() => onCategoryFilterChange('')}
              />
            </span>
          )}
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-secondary"
            size="sm"
            style={{ borderRadius: 8 }}
            onClick={onOpenCategoryModal}
          >
            <i className="bi bi-folder-plus me-1" />Define Category
          </Button>
          <Button
            style={{ background: '#1cc3e3', border: 'none', borderRadius: 8 }}
            size="sm"
            onClick={onOpenProductModal}
          >
            <i className="bi bi-plus-lg me-1" />Add Product
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-3 rounded-3 border mb-3">
        <Row className="g-3 align-items-center">
          <Col md={5}>
            <Form.Control
              type="text"
              placeholder="Search product title or brand..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ fontSize: '0.875rem' }}
            />
          </Col>
          <Col md={4}>
            <Form.Select
              value={selectedCategory}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              style={{ fontSize: '0.875rem' }}
            >
              <option value="">All Categories ({products.length})</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name} {c.product_count !== undefined ? `(${c.product_count})` : ''}
                </option>
              ))}
            </Form.Select>
          </Col>
          {selectedCategory && (
            <Col md={3}>
              <Button
                variant="light"
                size="sm"
                className="w-100"
                onClick={() => onCategoryFilterChange('')}
              >
                Clear Category Filter
              </Button>
            </Col>
          )}
        </Row>
      </div>

      <div className="bg-white rounded-3 border">
        <div className="table-responsive">
          <Table hover className="mb-0">
            <thead style={{ background: '#f8fafc' }}>
              <tr>
                {['Product', 'Category', 'Brand', 'Price', 'Stock', 'Rating', 'Status', 'Actions'].map((h) => (
                  <th key={h} style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b', fontWeight: 600, padding: '12px 16px', border: 'none' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-5 text-muted">
                    No products found in this category. Click <strong>"Add Product"</strong> above to upload one!
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => (
                  <tr key={p.id}>
                    <td style={{ padding: '12px 16px' }}>
                      <div className="d-flex align-items-center gap-3">
                        {p.primary_image ? (
                          <img
                            src={p.primary_image}
                            alt=""
                            style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 8, background: '#f1f5f9' }}
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        ) : (
                          <div style={{ width: 40, height: 40, borderRadius: 8, background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <i className="bi bi-box text-muted" />
                          </div>
                        )}
                        <div>
                          <p className="mb-0 fw-semibold text-dark" style={{ fontSize: '0.875rem' }}>{p.title}</p>
                          {p.is_featured && <span style={{ fontSize: '0.7rem', color: '#1cc3e3', fontWeight: 600 }}>★ Featured</span>}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <Badge bg="light" text="dark" className="border fw-semibold" style={{ fontSize: '0.75rem' }}>
                        📁 {p.category_name || 'Uncategorized'}
                      </Badge>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>{p.brand_name || '—'}</td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem', fontWeight: 600 }}>PKR {Number(p.base_price).toLocaleString()}</td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>
                      <span style={{ color: parseInt(p.total_stock) < 5 ? '#ef4444' : '#10b981', fontWeight: 600 }}>
                        {p.total_stock ?? 0}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '0.875rem' }}>
                      {parseFloat(p.avg_rating) > 0 ? `★ ${parseFloat(p.avg_rating).toFixed(1)} (${p.review_count || 0})` : '—'}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '3px 8px', borderRadius: 6, background: p.is_active ? '#d1fae5' : '#fee2e2', color: p.is_active ? '#065f46' : '#991b1b' }}>
                        {p.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <div className="d-flex gap-1">
                        <Button variant="outline-primary" size="sm" style={{ borderRadius: 6, padding: '3px 10px', fontSize: '0.78rem' }} as={Link} to={`/products/${p.slug}`}>
                          View
                        </Button>
                        <Button variant="outline-secondary" size="sm" style={{ borderRadius: 6, padding: '3px 10px', fontSize: '0.78rem' }} onClick={() => onEditProduct(p)}>
                          Edit
                        </Button>
                        <Button variant="outline-danger" size="sm" style={{ borderRadius: 6, padding: '3px 8px', fontSize: '0.78rem' }} onClick={() => onDeleteProduct(p)}>
                          <i className="bi bi-trash" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      </div>
    </div>
  );
};

// ─── ML Insights Tab ──────────────────────────────────────────────────────────
const MLInsightsTab = () => {
  const [segments, setSegments] = useState([]);
  const [forecast, setForecast] = useState([]);
  const [loadingSeg, setLoadingSeg] = useState(true);
  const [loadingFore, setLoadingFore] = useState(true);

  useEffect(() => {
    axios.get(`${API}/ml/segmentation/customers`, { headers: authHeader() })
      .then((res) => { if (res.data.success) setSegments(res.data.segments || []); })
      .catch(() => setSegments([]))
      .finally(() => setLoadingSeg(false));

    axios.get(`${API}/ml/forecasting/demand?days=14`, { headers: authHeader() })
      .then((res) => { if (res.data.success) setForecast(res.data.forecast?.slice(0, 7) || []); })
      .catch(() => setForecast([]))
      .finally(() => setLoadingFore(false));
  }, []);

  const churnColors = { LOW: '#10b981', MEDIUM: '#f59e0b', HIGH: '#f97316', VERY_HIGH: '#ef4444' };

  return (
    <div>
      <Row className="g-4">
        {/* Customer Segments */}
        <Col lg={7}>
          <div className="bg-white rounded-3 border p-4">
            <h6 className="fw-bold mb-1">Customer Segmentation (RFM Analysis)</h6>
            <p className="text-muted mb-4" style={{ fontSize: '0.8rem' }}>K-Means clustering on Recency, Frequency & Monetary features</p>

            {loadingSeg ? (
              <div className="text-center py-4"><Spinner animation="border" style={{ color: '#1cc3e3' }} /></div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {segments.length === 0 ? (
                  <p className="text-muted small mb-0">No customer segmentation data available yet.</p>
                ) : segments.map((seg) => {
                  const total = segments.reduce((s, x) => s + x.customer_count, 0);
                  const pct = total > 0 ? Math.round((seg.customer_count / total) * 100) : 0;
                  return (
                    <div key={seg.label}>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <div className="d-flex align-items-center gap-2">
                          <div style={{ width: 10, height: 10, borderRadius: '50%', background: seg.color, flexShrink: 0 }} />
                          <span className="fw-semibold" style={{ fontSize: '0.875rem' }}>{seg.label}</span>
                          <span style={{
                            fontSize: '0.7rem', padding: '1px 7px', borderRadius: 4, fontWeight: 600,
                            background: (churnColors[seg.churn_risk] || '#94a3b8') + '20',
                            color: churnColors[seg.churn_risk] || '#94a3b8',
                          }}>
                            {seg.churn_risk} risk
                          </span>
                        </div>
                        <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                          {seg.customer_count} ({pct}%)
                        </span>
                      </div>
                      <div style={{ height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: seg.color, borderRadius: 4, transition: 'width 1s ease' }} />
                      </div>
                      <p className="text-muted mb-0 mt-1" style={{ fontSize: '0.75rem' }}>
                        {seg.recommended_action} • Avg. PKR {(seg.avg_order_value || 0).toLocaleString()}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Col>

        {/* 7-Day Forecast */}
        <Col lg={5}>
          <div className="bg-white rounded-3 border p-4 h-100">
            <h6 className="fw-bold mb-1">7-Day Demand Forecast</h6>
            <p className="text-muted mb-4" style={{ fontSize: '0.8rem' }}>Predicted daily order volume</p>

            {loadingFore ? (
              <div className="text-center py-4"><Spinner animation="border" style={{ color: '#1cc3e3' }} /></div>
            ) : (
              <div>
                {forecast.map((day, i) => {
                  const maxDemand = Math.max(1, ...forecast.map((d) => d.predicted_demand));
                  const pct = Math.round((day.predicted_demand / maxDemand) * 100);
                  return (
                    <div key={day.date} className="d-flex align-items-center gap-3 mb-3">
                      <span style={{ fontSize: '0.775rem', color: '#64748b', minWidth: 72, fontWeight: 500 }}>
                        {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                      </span>
                      <div style={{ flex: 1, height: 20, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
                        <div
                          style={{
                            height: '100%', width: `${pct}%`,
                            background: `linear-gradient(90deg, #1cc3e3, #ec4899)`,
                            borderRadius: 4, transition: 'width 0.8s ease',
                          }}
                        />
                      </div>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', minWidth: 28, textAlign: 'right' }}>
                        {day.predicted_demand}
                      </span>
                    </div>
                  );
                })}
                <div className="mt-3 pt-3 border-top">
                  <div className="d-flex justify-content-between">
                    <span className="text-muted" style={{ fontSize: '0.775rem' }}>Total predicted (7d)</span>
                    <span className="fw-bold" style={{ fontSize: '0.875rem', color: '#1cc3e3' }}>
                      {forecast.reduce((s, d) => s + d.predicted_demand, 0)} orders
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </Col>
      </Row>

      {/* ML Status Cards */}
      <Row className="g-4 mt-2">
        {[
          { label: 'Recommendation Engine', status: 'Active', model: 'Hybrid CF + CBF', accuracy: '87.3%', icon: '🎯' },
          { label: 'Semantic Search', status: 'Active', model: 'all-MiniLM-L6-v2', accuracy: '91.2%', icon: '🔍' },
          { label: 'Demand Forecasting', status: 'Active', model: 'Prophet', accuracy: '84.7%', icon: '📈' },
          { label: 'Churn Prediction', status: 'Active', model: 'Gradient Boosting', accuracy: '79.4%', icon: '⚠️' },
        ].map(({ label, status, model, accuracy, icon }) => (
          <Col key={label} md={3} sm={6}>
            <div className="bg-white rounded-3 border p-3">
              <div className="d-flex align-items-center gap-2 mb-2">
                <span>{icon}</span>
                <span className="fw-semibold" style={{ fontSize: '0.85rem' }}>{label}</span>
              </div>
              <div className="d-flex align-items-center gap-1 mb-1">
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981' }} />
                <span style={{ fontSize: '0.75rem', color: '#10b981', fontWeight: 600 }}>{status}</span>
              </div>
              <p className="text-muted mb-0" style={{ fontSize: '0.75rem' }}>Model: {model}</p>
              <p className="text-muted mb-0" style={{ fontSize: '0.75rem' }}>Accuracy: <strong>{accuracy}</strong></p>
            </div>
          </Col>
        ))}
      </Row>
    </div>
  );
};

// ─── Main Admin Dashboard ──────────────────────────────────────────────────────
const AdminDashboard = () => {
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');

  // Shared state for categories, brands, products
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);

  // Modals & workflows
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [showBrandModal, setShowBrandModal] = useState(false);
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [preselectedCategoryId, setPreselectedCategoryId] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Guard: redirect non-admins
  useEffect(() => {
    if (isAuthenticated && user?.role !== 'admin') {
      navigate('/');
    }
  }, [isAuthenticated, user, navigate]);

  const fetchCategories = () => {
    setLoadingCategories(true);
    axios.get(`${API}/products/categories`)
      .then((res) => { if (res.data.success) setCategories(res.data.categories || []); })
      .catch((err) => console.error('Failed to load categories', err))
      .finally(() => setLoadingCategories(false));
  };

  const fetchBrands = () => {
    axios.get(`${API}/products/brands`)
      .then((res) => { if (res.data.success) setBrands(res.data.brands || []); })
      .catch((err) => console.error('Failed to load brands', err));
  };

  const fetchProducts = () => {
    setLoadingProducts(true);
    axios.get(`${API}/products?limit=50`, { headers: authHeader() })
      .then((res) => { if (res.data.success) setProducts(res.data.products || []); })
      .catch((err) => console.error('Failed to load products', err))
      .finally(() => setLoadingProducts(false));
  };

  useEffect(() => {
    fetchCategories();
    fetchBrands();
    fetchProducts();
  }, []);

  const handleCategorySaved = () => {
    fetchCategories();
    fetchProducts();
  };

  const handleEditCategory = (cat) => {
    setEditingCategory(cat);
    setShowCategoryModal(true);
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`Deactivate category "${cat.name}"?`)) return;
    try {
      await axios.delete(`${API}/products/categories/${cat.id}`, { headers: authHeader() });
      fetchCategories();
    } catch (err) {
      console.error('Failed to delete category', err);
    }
  };

  const handleBrandCreated = () => {
    fetchBrands();
  };

  const handleProductSaved = () => {
    fetchProducts();
    fetchCategories();
  };

  const handleEditProduct = (product) => {
    setEditingProduct(product);
    setShowProductModal(true);
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Remove product "${product.title}" from store?`)) return;
    try {
      await axios.delete(`${API}/products/${product.id}`, { headers: authHeader() });
      fetchProducts();
      fetchCategories();
    } catch (err) {
      console.error('Failed to delete product', err);
    }
  };

  const handleAddProductForCategory = (catId) => {
    setEditingProduct(null);
    setPreselectedCategoryId(catId);
    setShowProductModal(true);
  };

  const handleViewCategoryProducts = (catSlug) => {
    setCategoryFilter(catSlug);
    setActiveTab('products');
  };

  const tabs = [
    { key: 'overview', label: 'Overview', icon: 'bi-speedometer2' },
    { key: 'categories', label: 'Categories', icon: 'bi-tags' },
    { key: 'products', label: 'Products', icon: 'bi-box-seam' },
    { key: 'orders', label: 'Orders', icon: 'bi-bag-check' },
    { key: 'ml', label: 'AI & ML', icon: 'bi-cpu' },
  ];

  return (
    <div style={{ background: '#ffffff', minHeight: '100vh', color: '#111827' }}>
      <div className="py-4 border-bottom shadow-sm" style={{ background: '#1cc3e3' }}>
        <Container>
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
            <div>
              <span className="badge bg-white text-dark mb-2 d-inline-block fw-bold" style={{ fontSize: '0.75rem', letterSpacing: '0.05em' }}>
                LUXEL ADMIN PORTAL
              </span>
              <h4 className="fw-bold text-white mb-0" style={{ letterSpacing: '-0.02em' }}>
                Fashionware Management Dashboard
              </h4>
              <p style={{ color: 'rgba(255,255,255,0.9)', fontSize: '0.875rem', marginBottom: 0 }}>
                Welcome back, {user?.first_name || 'Admin'} 👋
              </p>
            </div>
            <div className="d-flex gap-2 flex-wrap">
              {tabs.map(({ key, label, icon }) => (
                <button
                  key={key}
                  className="btn btn-sm d-flex align-items-center gap-2"
                  style={{
                    borderRadius: 8,
                    fontSize: '0.82rem',
                    padding: '7px 16px',
                    fontWeight: 600,
                    background: activeTab === key ? '#ffffff' : 'rgba(255,255,255,0.15)',
                    color: activeTab === key ? '#1cc3e3' : '#ffffff',
                    border: activeTab === key ? 'none' : '1px solid rgba(255,255,255,0.35)',
                    boxShadow: activeTab === key ? '0 2px 8px rgba(0,0,0,0.1)' : 'none',
                  }}
                  onClick={() => setActiveTab(key)}
                >
                  <i className={`bi ${icon}`} />{label}
                </button>
              ))}
            </div>
          </div>
        </Container>
      </div>

      <Container className="py-5">
        {activeTab === 'overview' && <OverviewTab onViewAllOrders={() => setActiveTab('orders')} />}
        {activeTab === 'categories' && (
          <CategoriesTab
            categories={categories}
            loading={loadingCategories}
            onOpenCategoryModal={() => {
              setEditingCategory(null);
              setShowCategoryModal(true);
            }}
            onEditCategory={handleEditCategory}
            onDeleteCategory={handleDeleteCategory}
            onAddProductForCategory={handleAddProductForCategory}
            onViewCategoryProducts={handleViewCategoryProducts}
          />
        )}
        {activeTab === 'products' && (
          <ProductsTab
            products={products}
            loading={loadingProducts}
            categories={categories}
            selectedCategory={categoryFilter}
            onCategoryFilterChange={setCategoryFilter}
            onOpenProductModal={() => {
              setEditingProduct(null);
              setPreselectedCategoryId('');
              setShowProductModal(true);
            }}
            onEditProduct={handleEditProduct}
            onDeleteProduct={handleDeleteProduct}
            onOpenCategoryModal={() => {
              setEditingCategory(null);
              setShowCategoryModal(true);
            }}
          />
        )}
        {activeTab === 'orders' && <OrdersTab />}
        {activeTab === 'ml' && <MLInsightsTab />}
      </Container>

      {/* Category Create / Edit Modal */}
      <CategoryModal
        show={showCategoryModal}
        onHide={() => {
          setShowCategoryModal(false);
          setEditingCategory(null);
        }}
        onCategorySaved={handleCategorySaved}
        editingCategory={editingCategory}
      />

      {/* Brand Creation Modal */}
      <BrandModal
        show={showBrandModal}
        onHide={() => setShowBrandModal(false)}
        onBrandCreated={handleBrandCreated}
      />

      {/* Category-First Product Create / Edit Modal */}
      <ProductModal
        show={showProductModal}
        onHide={() => {
          setShowProductModal(false);
          setEditingProduct(null);
        }}
        onProductSaved={handleProductSaved}
        initialCategoryId={preselectedCategoryId}
        editingProduct={editingProduct}
        categories={categories}
        brands={brands}
        onOpenCategoryModal={() => {
          setEditingCategory(null);
          setShowCategoryModal(true);
        }}
        onOpenBrandModal={() => setShowBrandModal(true)}
      />
    </div>
  );
};

export default AdminDashboard;

