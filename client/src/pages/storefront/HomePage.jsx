import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Button, Badge } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../../utils/api';
import ARTryOnModal from '../../components/ARTryOnModal';

const ProductCard = ({ product, onTryOn }) => {
  const navigate = useNavigate();
  const discountPercent = product.compare_price
    ? Math.round((1 - product.base_price / product.compare_price) * 100)
    : null;

  return (
    <div
      className="product-card h-100"
      onClick={() => navigate(`/products/${product.slug}`)}
    >
      <div className="overflow-hidden" style={{ borderRadius: '12px 12px 0 0', position: 'relative' }}>
        {product.primary_image ? (
          <img
            src={product.primary_image}
            alt={product.title}
            className="card-img-top"
          />
        ) : (
          <div className="product-card-img-placeholder">
            <i className="bi bi-tag" />
          </div>
        )}
        {discountPercent > 0 && (
          <span
            className="position-absolute top-0 end-0 m-2 px-2 py-1 fw-bold text-white rounded"
            style={{ background: '#111827', fontSize: '0.72rem', letterSpacing: '0.05em' }}
          >
            -{discountPercent}%
          </span>
        )}
        {product.category_name && (
          <span
            className="position-absolute bottom-0 start-0 m-2 px-2 py-1 fw-semibold text-white rounded"
            style={{ background: 'rgba(28, 195, 227, 0.9)', fontSize: '0.7rem' }}
          >
            {product.category_name}
          </span>
        )}
      </div>
      <div className="p-3">
        {product.brand_name && (
          <p className="text-muted mb-1 text-uppercase fw-semibold" style={{ fontSize: '0.75rem', letterSpacing: '0.06em' }}>
            {product.brand_name}
          </p>
        )}
        <h6 className="fw-bold mb-2 text-dark" style={{ fontSize: '0.92rem', lineHeight: 1.4 }}>
          {product.title}
        </h6>
        <div className="d-flex align-items-center justify-content-between mt-3 pt-2 border-top">
          <div className="d-flex align-items-center gap-2">
            <span className="price-main">PKR {Number(product.base_price).toLocaleString()}</span>
            {product.compare_price && (
              <span className="price-compare">PKR {Number(product.compare_price).toLocaleString()}</span>
            )}
          </div>
          <div className="d-flex align-items-center gap-1">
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
                padding: '4px 9px',
                borderRadius: 6,
                backgroundColor: '#1cc3e3',
                color: '#ffffff',
                fontWeight: 600,
                border: 'none',
              }}
            >
              <i className="bi bi-camera-video me-1" />AR
            </button>
            <span className="btn btn-sm btn-outline-primary" style={{ fontSize: '0.75rem', padding: '4px 10px', borderRadius: 6 }}>
              View
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

const ShimmerCard = () => (
  <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid #e5e7eb' }}>
    <div className="shimmer" style={{ height: 250 }} />
    <div className="p-3">
      <div className="shimmer mb-2" style={{ height: 14, width: '40%' }} />
      <div className="shimmer mb-2" style={{ height: 18, width: '80%' }} />
      <div className="shimmer" style={{ height: 18, width: '50%' }} />
    </div>
  </div>
);

const HomePage = () => {
  const [featured, setFeatured] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [arProduct, setArProduct] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    axios.get(`${API}/products/categories`)
      .then((res) => {
        if (res.data.success && res.data.categories?.length > 0) {
          setCategories(res.data.categories);
        }
      })
      .catch(() => {});

    axios.get(`${API}/products/featured`)
      .then((res) => {
        if (res.data.success && res.data.products?.length > 0) {
          setFeatured(res.data.products);
        } else {
          return axios.get(`${API}/products?limit=8`);
        }
      })
      .then((res) => {
        if (res?.data?.success) setFeatured(res.data.products);
      })
      .catch(() => {
        setFeatured([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const quickCategories = categories.length > 0
    ? [
        { label: 'All Collections', link: '/products' },
        ...categories.map((c) => ({ label: c.name, link: `/products?category=${c.slug}` })),
      ]
    : [
        { label: 'All Collections', link: '/products' },
        { label: 'Apparel & Streetwear', link: '/products?category=apparel' },
        { label: 'Footwear & Sneakers', link: '/products?category=footwear' },
      ];

  const highlights = [
    {
      icon: 'bi-gem',
      title: 'Complete Fashionware',
      desc: 'From heavyweight cotton hoodies and cargo pants to designer footwear, we cater to full wardrobe expression.',
    },
    {
      icon: 'bi-patch-check',
      title: 'Premium Materials',
      desc: 'Strict fabric selection, reinforced construction, and high-density textiles made to look sharp and last.',
    },
    {
      icon: 'bi-truck',
      title: 'Express Delivery',
      desc: 'Fast, secure doorstep shipping nationwide across Pakistan with live order status updates.',
    },
    {
      icon: 'bi-arrow-left-right',
      title: 'Hassle-Free Exchanges',
      desc: 'Simple 14-day exchange and returns policy ensuring total confidence with every purchase.',
    },
  ];

  return (
    <div style={{ background: '#ffffff', color: '#111827' }}>
      {/* ─── Hero Section ───────────────────────────────────────── */}
      <section className="hero-luxel py-5">
        <Container className="py-4">
          <Row className="align-items-center g-5">
            <Col lg={7}>
              <span className="brand-badge mb-3">LUXEL Contemporary Collection</span>
              <h1 className="display-4 fw-bold text-dark mb-3" style={{ letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                ELEVATED FASHIONWARE <br />
                <span style={{ color: '#1cc3e3' }}>FOR THE MODERN ERA</span>
              </h1>
              <p className="lead text-secondary mb-4" style={{ maxWidth: 580, fontSize: '1.1rem', lineHeight: 1.7 }}>
                Welcome to <strong>LUXEL</strong>. We deal in comprehensive fashionware—delivering curated apparel, luxury streetwear, relaxed tailoring, and iconic footwear designed for statement style.
              </p>
              <div className="d-flex flex-wrap gap-3 mb-4">
                <Button
                  as={Link}
                  to="/products"
                  size="lg"
                  className="px-4 py-2 fw-bold"
                  style={{ borderRadius: 8, background: '#1cc3e3', borderColor: '#1cc3e3', color: '#ffffff' }}
                >
                  Explore Fashionware
                </Button>
                <Button
                  as={Link}
                  to="/products?category=apparel"
                  size="lg"
                  className="px-4 py-2 fw-bold"
                  style={{ borderRadius: 8, background: '#111827', borderColor: '#111827', color: '#ffffff' }}
                >
                  Shop Apparel
                </Button>
                <Button
                  as={Link}
                  to="/try-on"
                  size="lg"
                  variant="outline-primary"
                  className="px-4 py-2 fw-bold"
                  style={{ borderRadius: 8 }}
                >
                  <i className="bi bi-camera-video me-2" />AR Try-On Studio
                </Button>
                <a
                  href="#about-luxel"
                  className="btn btn-outline-secondary btn-lg px-4 py-2 fw-semibold"
                  style={{ borderRadius: 8 }}
                >
                  About Us
                </a>
              </div>
            </Col>

            <Col lg={5}>
              <div className="position-relative">
                <div
                  className="p-3 bg-white rounded-4 border shadow-sm"
                >
                  <img
                    src="https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=80"
                    alt="LUXEL Apparel Collection"
                    className="w-100 rounded-3"
                    style={{ height: 360, objectFit: 'cover' }}
                  />
                  <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top">
                    <div>
                      <h6 className="fw-bold mb-0">LUXEL Heavyweight Collection</h6>
                      <small className="text-muted">480 GSM French Terry Streetwear</small>
                    </div>
                    <Badge bg="dark" className="px-3 py-2">NEW DROP</Badge>
                  </div>
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* ─── Category Quick Filters ─────────────────────────────── */}
      <section className="py-3 border-bottom bg-white">
        <Container>
          <div className="d-flex gap-2 overflow-auto pb-1 align-items-center">
            <span className="fw-bold text-muted small text-uppercase me-2" style={{ letterSpacing: '0.05em' }}>
              Categories:
            </span>
            {quickCategories.map((cat) => (
              <button
                key={cat.label}
                className="category-chip"
                onClick={() => navigate(cat.link)}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </Container>
      </section>

      {/* ─── Featured Products ──────────────────────────────────── */}
      <section className="py-5 bg-white">
        <Container>
          <div className="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-2">
            <div>
              <span className="badge mb-2 text-uppercase" style={{ background: 'rgba(28, 195, 227, 0.15)', color: '#1cc3e3', fontWeight: 700 }}>
                Curated Drops
              </span>
              <h2 className="section-heading mb-1">Featured Products</h2>
              <p className="section-subheading mb-0">Discover our newest releases in apparel, streetwear, and footwear</p>
            </div>
            <Link to="/products" className="btn btn-outline-primary" style={{ borderRadius: 8 }}>
              View All Products <i className="bi bi-arrow-right ms-1" />
            </Link>
          </div>

          <Row className="g-4">
            {loading ? (
              Array(8).fill(null).map((_, i) => (
                <Col key={i} xl={3} lg={4} md={6}><ShimmerCard /></Col>
              ))
            ) : featured.length > 0 ? (
              featured.map((product) => (
                <Col key={product.id} xl={3} lg={4} md={6}>
                  <ProductCard product={product} onTryOn={setArProduct} />
                </Col>
              ))
            ) : (
              <Col xs={12} className="text-center py-5 text-muted">
                <p>No featured products at the moment. Browse our full catalog.</p>
                <Button as={Link} to="/products" variant="primary">Browse Catalog</Button>
              </Col>
            )}
          </Row>
        </Container>
      </section>

      {/* ─── About Us Section (LUXEL Store Fashionware) ─────────── */}
      <section id="about-luxel" className="py-5 border-top border-bottom" style={{ background: '#ffffff' }}>
        <Container className="py-4">
          <Row className="align-items-center g-5">
            <Col lg={6}>
              <span className="brand-badge mb-3">About LUXEL</span>
              <h2 className="display-6 fw-bold mb-3 text-dark">
                MORE THAN FOOTWEAR — <br />
                <span style={{ color: '#1cc3e3' }}>YOUR COMPLETE FASHION DESTINATION</span>
              </h2>
              <p className="text-secondary mb-3" style={{ lineHeight: 1.8 }}>
                At <strong>LUXEL Store</strong>, we believe contemporary style shouldn't be confined to a single wardrobe piece. While footwear is an essential component, our core focus spans the entire spectrum of <strong>fashionware</strong>: from minimalist luxury staples to bold urban streetwear.
              </p>
              <p className="text-secondary mb-4" style={{ lineHeight: 1.8 }}>
                Every garment is thoughtfully engineered—combining architectural silhouettes, premium organic textiles, ergonomic cuts, and durable construction designed to elevate your everyday presence.
              </p>
              <div className="d-flex gap-3">
                <Button
                  as={Link}
                  to="/products?category=apparel"
                  style={{ background: '#1cc3e3', borderColor: '#1cc3e3', color: '#ffffff', borderRadius: 8, fontWeight: 700 }}
                >
                  Explore Apparel
                </Button>
                <Button
                  as={Link}
                  to="/products"
                  variant="outline-dark"
                  style={{ borderRadius: 8, fontWeight: 700 }}
                >
                  Full Lookbook
                </Button>
              </div>
            </Col>

            <Col lg={6}>
              <Row className="g-3">
                <Col sm={6}>
                  <div className="p-4 rounded-3 border bg-white h-100 shadow-sm">
                    <div style={{ color: '#1cc3e3', fontSize: '1.8rem' }} className="mb-2">
                      <i className="bi bi-layers-half" />
                    </div>
                    <h6 className="fw-bold text-dark">Full Fashion Spectrum</h6>
                    <p className="text-muted small mb-0">
                      Oversized hoodies, structured tees, tactical pants, jackets, and accessories designed for layered style.
                    </p>
                  </div>
                </Col>
                <Col sm={6}>
                  <div className="p-4 rounded-3 border bg-white h-100 shadow-sm">
                    <div style={{ color: '#1cc3e3', fontSize: '1.8rem' }} className="mb-2">
                      <i className="bi bi-shield-check" />
                    </div>
                    <h6 className="fw-bold text-dark">Quality Uncompromised</h6>
                    <p className="text-muted small mb-0">
                      High-density cottons, non-shrink finishes, and reinforced seams that retain shape and color over time.
                    </p>
                  </div>
                </Col>
                <Col sm={6}>
                  <div className="p-4 rounded-3 border bg-white h-100 shadow-sm">
                    <div style={{ color: '#1cc3e3', fontSize: '1.8rem' }} className="mb-2">
                      <i className="bi bi-lightning-charge" />
                    </div>
                    <h6 className="fw-bold text-dark">Statement Footwear</h6>
                    <p className="text-muted small mb-0">
                      Cushioned sneakers, handcrafted loafers, and athletic runners engineered for aesthetics and comfort.
                    </p>
                  </div>
                </Col>
                <Col sm={6}>
                  <div className="p-4 rounded-3 border bg-white h-100 shadow-sm">
                    <div style={{ color: '#1cc3e3', fontSize: '1.8rem' }} className="mb-2">
                      <i className="bi bi-geo-alt" />
                    </div>
                    <h6 className="fw-bold text-dark">Nationwide Reach</h6>
                    <p className="text-muted small mb-0">
                      Prompt delivery to your doorstep across Pakistan with seamless returns and customer care.
                    </p>
                  </div>
                </Col>
              </Row>
            </Col>
          </Row>
        </Container>
      </section>

      {/* ─── Highlights / Value Props ───────────────────────────── */}
      <section className="py-5 bg-white">
        <Container>
          <Row className="g-4">
            {highlights.map((h) => (
              <Col key={h.title} lg={3} sm={6}>
                <div className="p-4 rounded-3 border bg-white h-100 text-center shadow-sm">
                  <div
                    className="mx-auto mb-3 d-flex align-items-center justify-content-center"
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: '50%',
                      background: 'rgba(28, 195, 227, 0.12)',
                      color: '#1cc3e3',
                      fontSize: '1.4rem',
                    }}
                  >
                    <i className={`bi ${h.icon}`} />
                  </div>
                  <h6 className="fw-bold text-dark mb-2">{h.title}</h6>
                  <p className="text-muted small mb-0" style={{ lineHeight: 1.6 }}>{h.desc}</p>
                </div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      <ARTryOnModal
        show={!!arProduct}
        onHide={() => setArProduct(null)}
        initialProduct={arProduct}
        products={featured}
      />
    </div>
  );
};

export default HomePage;
