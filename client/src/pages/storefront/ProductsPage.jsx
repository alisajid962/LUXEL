import React, { useState, useEffect, useCallback } from 'react';
import { Container, Row, Col, Form, Button, Offcanvas, Badge, Spinner, Alert } from 'react-bootstrap';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import { API } from '../../utils/api';
import ARTryOnModal from '../../components/ARTryOnModal';

const ProductCard = ({ product, onTryOn }) => {
  const navigate = useNavigate();
  const discountPercent = product.compare_price
    ? Math.round((1 - product.base_price / product.compare_price) * 100)
    : null;

  return (
    <div className="product-card h-100" onClick={() => navigate(`/products/${product.slug}`)}>
      <div className="overflow-hidden position-relative" style={{ borderRadius: '12px 12px 0 0' }}>
        {product.primary_image ? (
          <img src={product.primary_image} alt={product.title} className="card-img-top" style={{ height: 240, objectFit: 'cover' }} />
        ) : (
          <div className="product-card-img-placeholder">
            <i className={`bi bi-${product.category_slug?.includes('footwear') ? 'bag' : 'person'}`} />
          </div>
        )}
        {discountPercent && (
          <span
            className="position-absolute top-0 end-0 m-2 price-badge"
            style={{ fontSize: '0.8rem', padding: '4px 10px' }}
          >
            -{discountPercent}%
          </span>
        )}
        {product.total_stock === 0 && (
          <div
            className="position-absolute top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
            style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(2px)' }}
          >
            <span className="text-white fw-bold" style={{ fontSize: '0.85rem', background: 'rgba(0,0,0,0.5)', padding: '6px 14px', borderRadius: 8 }}>
              OUT OF STOCK
            </span>
          </div>
        )}
      </div>
      <div className="p-3">
        {product.brand_name && (
          <p className="text-muted mb-1" style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            {product.brand_name}
          </p>
        )}
        <h6 className="fw-semibold mb-2" style={{ fontSize: '0.88rem', lineHeight: 1.4, color: '#1e293b' }}>
          {product.title}
        </h6>
        <div className="d-flex align-items-center justify-content-between">
          <div>
            <span className="price-main">PKR {Number(product.base_price).toLocaleString()}</span>
            {product.compare_price && (
              <span className="price-compare ms-2">PKR {Number(product.compare_price).toLocaleString()}</span>
            )}
          </div>
          <div className="d-flex align-items-center gap-2">
            {parseFloat(product.avg_rating) > 0 && (
              <span style={{ fontSize: '0.75rem', color: '#f59e0b' }}>
                ★ {parseFloat(product.avg_rating).toFixed(1)}
              </span>
            )}
            <button
              type="button"
              className="btn btn-sm"
              title="Try On in Real-Time AR"
              onClick={(e) => {
                e.stopPropagation();
                if (onTryOn) onTryOn(product);
              }}
              style={{
                fontSize: '0.72rem',
                padding: '3px 9px',
                borderRadius: 6,
                backgroundColor: '#1cc3e3',
                color: '#ffffff',
                fontWeight: 600,
                border: 'none',
              }}
            >
              <i className="bi bi-camera-video me-1" />AR
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const ShimmerCard = () => (
  <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
    <div className="shimmer" style={{ height: 240 }} />
    <div className="p-3">
      <div className="shimmer mb-2" style={{ height: 10, width: '35%' }} />
      <div className="shimmer mb-2" style={{ height: 16, width: '75%' }} />
      <div className="shimmer" style={{ height: 14, width: '50%' }} />
    </div>
  </div>
);

const ProductsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [showFilters, setShowFilters] = useState(false);
  const [arProduct, setArProduct] = useState(null);

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    brand: searchParams.get('brand') || '',
    gender: searchParams.get('gender') || '',
    min_price: searchParams.get('min_price') || '',
    max_price: searchParams.get('max_price') || '',
    sort: searchParams.get('sort') || 'created_at_desc',
    featured: searchParams.get('featured') || '',
    page: parseInt(searchParams.get('page') || '1'),
  });
  const [fetchError, setFetchError] = useState('');

  // Sync filters whenever URL searchParams change (e.g. from Header nav/search)
  useEffect(() => {
    setFilters({
      search: searchParams.get('search') || '',
      category: searchParams.get('category') || '',
      brand: searchParams.get('brand') || '',
      gender: searchParams.get('gender') || '',
      min_price: searchParams.get('min_price') || '',
      max_price: searchParams.get('max_price') || '',
      sort: searchParams.get('sort') || 'created_at_desc',
      featured: searchParams.get('featured') || '',
      page: parseInt(searchParams.get('page') || '1'),
    });
  }, [searchParams]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setFetchError('');
    try {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([k, v]) => { if (v) params.set(k, v); });
      const res = await axios.get(`${API}/products?${params.toString()}`);
      if (res.data.success) {
        setProducts(res.data.products || []);
        setPagination(res.data.pagination || { total: 0, page: 1, totalPages: 1 });
      }
    } catch (err) {
      setProducts([]);
      setPagination({ total: 0, page: 1, totalPages: 1 });
      setFetchError(err.response?.data?.message || 'Unable to load products right now.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    Promise.all([
      axios.get(`${API}/products/categories`).catch(() => ({ data: { categories: [] } })),
      axios.get(`${API}/products/brands`).catch(() => ({ data: { brands: [] } })),
    ]).then(([catsRes, brandsRes]) => {
      setCategories(catsRes.data.categories || []);
      setBrands(brandsRes.data.brands || []);
    });
  }, []);

  const applyFilter = (key, value) => {
    const next = { ...filters, [key]: value, page: key === 'page' ? value : 1 };
    setFilters(next);
    const params = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => {
      if (v && !(k === 'sort' && v === 'created_at_desc') && !(k === 'page' && v === 1)) {
        params.set(k, v);
      }
    });
    setSearchParams(params, { replace: true });
  };

  const clearFilters = () => {
    setFilters({
      search: '', category: '', brand: '', gender: '',
      min_price: '', max_price: '', sort: 'created_at_desc', featured: '', page: 1,
    });
    setSearchParams({}, { replace: true });
  };

  const activeFilterCount = [filters.category, filters.brand, filters.gender, filters.min_price, filters.max_price, filters.featured]
    .filter(Boolean).length;

  const FilterPanel = () => (
    <div>
      {/* Category */}
      <div className="mb-4">
        <h6 className="fw-bold mb-3" style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Category</h6>
        <div className="d-flex flex-column gap-2">
          <label className="d-flex align-items-center gap-2" style={{ cursor: 'pointer' }}>
            <input
              type="radio"
              name="category"
              checked={!filters.category}
              onChange={() => applyFilter('category', '')}
              className="form-check-input"
            />
            <span style={{ fontSize: '0.875rem', fontWeight: !filters.category ? 700 : 400 }}>All Categories</span>
          </label>
          {categories.map((cat) => (
            <label key={cat.id} className="d-flex align-items-center gap-2" style={{ cursor: 'pointer' }}>
              <input
                type="radio"
                name="category"
                checked={filters.category === cat.slug}
                onChange={() => applyFilter('category', cat.slug)}
                className="form-check-input"
              />
              <span style={{ fontSize: '0.875rem', fontWeight: filters.category === cat.slug ? 700 : 400 }}>
                {cat.name}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Gender */}
      <div className="mb-4">
        <h6 className="fw-bold mb-3" style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Gender</h6>
        <div className="d-flex flex-wrap gap-2">
          {[['', 'All'], ['men', 'Men'], ['women', 'Women'], ['unisex', 'Unisex'], ['kids', 'Kids']].map(([val, label]) => (
            <button
              key={val}
              className={`category-chip ${filters.gender === val ? 'active' : ''}`}
              style={{ fontSize: '0.8rem', padding: '4px 12px' }}
              onClick={() => applyFilter('gender', val)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Price */}
      <div className="mb-4">
        <h6 className="fw-bold mb-3" style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Price (PKR)</h6>
        <div className="d-flex gap-2">
          <Form.Control
            id="filter-min-price"
            type="number"
            placeholder="Min"
            value={filters.min_price}
            onChange={(e) => applyFilter('min_price', e.target.value)}
            style={{ fontSize: '0.875rem' }}
          />
          <Form.Control
            id="filter-max-price"
            type="number"
            placeholder="Max"
            value={filters.max_price}
            onChange={(e) => applyFilter('max_price', e.target.value)}
            style={{ fontSize: '0.875rem' }}
          />
        </div>
      </div>

      {/* Featured */}
      <div className="mb-4">
        <Form.Check
          id="filter-featured"
          type="checkbox"
          label="Featured Only"
          checked={filters.featured === 'true'}
          onChange={(e) => applyFilter('featured', e.target.checked ? 'true' : '')}
          style={{ fontSize: '0.875rem' }}
        />
      </div>

      <Button variant="outline-secondary" size="sm" className="w-100" onClick={clearFilters}>
        Clear All Filters
      </Button>
    </div>
  );

  return (
    <div className="py-4">
      <Container>
        {/* Top Bar */}
        <div className="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-3">
          <div>
            <h4 className="fw-bold mb-1 section-heading">
              {filters.search ? `Results for "${filters.search}"` : 'All Products'}
            </h4>
            <p className="text-muted mb-0" style={{ fontSize: '0.875rem' }}>
              {pagination.total} products found
              {filters.category && <span> in <strong>{filters.category}</strong></span>}
            </p>
          </div>

          <div className="d-flex align-items-center gap-3">
            {/* Mobile filter toggle */}
            <Button
              variant="outline-secondary"
              size="sm"
              className="d-lg-none"
              onClick={() => setShowFilters(true)}
            >
              <i className="bi bi-funnel me-1" />Filters
              {activeFilterCount > 0 && <Badge bg="primary" className="ms-1">{activeFilterCount}</Badge>}
            </Button>

            {/* Sort */}
            <Form.Select
              id="product-sort"
              size="sm"
              value={filters.sort}
              onChange={(e) => applyFilter('sort', e.target.value)}
              style={{ width: 'auto', fontSize: '0.875rem' }}
            >
              <option value="created_at_desc">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name A–Z</option>
            </Form.Select>
          </div>
        </div>

        <Row className="g-4">
          {/* ─── Filter Sidebar (Desktop) ─── */}
          <Col lg={3} className="d-none d-lg-block">
            <div
              className="bg-white rounded-3 p-4 border"
              style={{ position: 'sticky', top: 90 }}
            >
              <div className="d-flex align-items-center justify-content-between mb-4">
                <h6 className="fw-bold mb-0">Filters</h6>
                {activeFilterCount > 0 && (
                  <Badge bg="primary" pill>{activeFilterCount}</Badge>
                )}
              </div>
              <FilterPanel />
            </div>
          </Col>

          {/* ─── Products Grid ─── */}
          <Col lg={9}>
            {/* Search bar */}
            <div className="mb-4">
              <Form onSubmit={(e) => { e.preventDefault(); }}>
                <div className="position-relative">
                  <i className="bi bi-search position-absolute" style={{ left: 16, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <Form.Control
                    id="products-search"
                    type="search"
                    placeholder="Search LUXEL fashionware, apparel, streetwear, footwear..."
                    value={filters.search}
                    onChange={(e) => applyFilter('search', e.target.value)}
                    style={{ paddingLeft: 44, borderRadius: 999, fontSize: '0.875rem' }}
                  />
                </div>
              </Form>
            </div>

            {fetchError && (
              <Alert variant="warning" className="mb-3">{fetchError}</Alert>
            )}

            {loading ? (
              <Row className="g-4">
                {Array(8).fill(null).map((_, i) => (
                  <Col key={i} md={4} sm={6}><ShimmerCard /></Col>
                ))}
              </Row>
            ) : products.length === 0 ? (
              <div className="text-center py-5">
                <div style={{ fontSize: '4rem' }}>🔍</div>
                <h5 className="fw-bold mt-3">No products found</h5>
                <p className="text-muted">Try adjusting your filters or search terms</p>
                <Button variant="outline-primary" onClick={clearFilters}>Clear Filters</Button>
              </div>
            ) : (
              <>
                <Row className="g-4">
                  {products.map((product) => (
                    <Col key={product.id} md={4} sm={6}>
                      <ProductCard product={product} onTryOn={setArProduct} />
                    </Col>
                  ))}
                </Row>

                {/* Pagination */}
                {pagination.totalPages > 1 && (
                  <div className="d-flex justify-content-center gap-2 mt-5">
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      disabled={filters.page <= 1}
                      onClick={() => applyFilter('page', filters.page - 1)}
                    >
                      <i className="bi bi-chevron-left" />
                    </Button>
                    {Array.from({ length: Math.min(pagination.totalPages, 7) }, (_, i) => i + 1).map((p) => (
                      <Button
                        key={p}
                        variant={filters.page === p ? 'primary' : 'outline-secondary'}
                        size="sm"
                        onClick={() => applyFilter('page', p)}
                      >
                        {p}
                      </Button>
                    ))}
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      disabled={filters.page >= pagination.totalPages}
                      onClick={() => applyFilter('page', filters.page + 1)}
                    >
                      <i className="bi bi-chevron-right" />
                    </Button>
                  </div>
                )}
              </>
            )}
          </Col>
        </Row>
      </Container>

      {/* Mobile Filter Offcanvas */}
      <Offcanvas show={showFilters} onHide={() => setShowFilters(false)} placement="start">
        <Offcanvas.Header closeButton>
          <Offcanvas.Title className="fw-bold">Filters</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>
          <FilterPanel />
        </Offcanvas.Body>
      </Offcanvas>

      <ARTryOnModal
        show={!!arProduct}
        onHide={() => setArProduct(null)}
        initialProduct={arProduct}
        products={products}
      />
    </div>
  );
};

export default ProductsPage;
