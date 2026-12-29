import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Button, Badge, Spinner, Alert, Form } from 'react-bootstrap';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { addItem } from '../../features/cart/cartSlice';
import axios from 'axios';
import { API, authHeader } from '../../utils/api';
import ARTryOnModal from '../../components/ARTryOnModal';

const ProductDetailPage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isAuthenticated, user } = useSelector((state) => state.auth);

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [mainImage, setMainImage] = useState(0);
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartMessage, setCartMessage] = useState(null);
  const [similarProducts, setSimilarProducts] = useState([]);
  const [showARModal, setShowARModal] = useState(false);
  const [arCatalog, setArCatalog] = useState([]);
  const [inWishlist, setInWishlist] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMsg, setReviewMsg] = useState(null);

  useEffect(() => {
    setLoading(true);
    setProduct(null);
    axios.get(`${API}/products/${slug}`)
      .then((res) => {
        if (res.data.success) {
          const p = res.data.product;
          setProduct(p);
          if (p.images?.length > 0) setMainImage(0);
          if (p.variants?.length > 0) {
            const first = p.variants.find((v) => v.stock_quantity > 0) || p.variants[0];
            setSelectedColor(first.color);
            setSelectedSize(first.size);
          }
          // Track view event silently
          axios.post(`${API}/ml/events/track`, { event_type: 'view_product', product_id: p.id }, { headers: authHeader() }).catch(() => {});
        }
      })
      .catch(() => {
        setProduct(null);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (isAuthenticated && product?.id) {
      axios.get(`${API}/cart/wishlist`, { headers: authHeader() })
        .then((res) => {
          if (res.data.success) {
            setInWishlist((res.data.wishlist || []).some((w) => w.product_id === product.id));
          }
        })
        .catch(() => {});
    }
  }, [isAuthenticated, product]);

  useEffect(() => {
    if (product) {
      const variant = product.variants?.find(
        (v) => v.size === selectedSize && v.color === selectedColor
      );
      setSelectedVariant(variant || null);
      setQuantity(1);
    }
  }, [selectedSize, selectedColor, product]);

  // Fetch similar products
  useEffect(() => {
    if (product?.id) {
      axios.get(`${API}/ml/recommendations/similar/${product.id}?limit=4`)
        .then((res) => {
          if (res.data.success) setSimilarProducts(res.data.similar_products || []);
        })
        .catch(() => {});
    }
  }, [product]);

  const getUniqueColors = () => [...new Set(product?.variants?.map((v) => v.color) || [])];
  const getUniquesSizes = () => [...new Set(product?.variants?.map((v) => v.size) || [])];

  const isSizeAvailable = (size) =>
    product?.variants?.some((v) => v.color === selectedColor && v.size === size && v.stock_quantity > 0);

  const handleToggleWishlist = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      if (inWishlist) {
        await axios.delete(`${API}/cart/wishlist/${product.id}`, { headers: authHeader() });
        setInWishlist(false);
      } else {
        await axios.post(`${API}/cart/wishlist`, { product_id: product.id }, { headers: authHeader() });
        setInWishlist(true);
      }
    } catch {
      // ignore
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setSubmittingReview(true);
    setReviewMsg(null);
    try {
      const res = await axios.post(
        `${API}/products/${product.id}/reviews`,
        reviewForm,
        { headers: authHeader() }
      );
      if (res.data.success) {
        const newRev = {
          ...res.data.review,
          first_name: user?.first_name || 'You',
          last_name: user?.last_name || '',
        };
        setProduct((prev) => ({
          ...prev,
          reviews: [newRev, ...(prev.reviews || [])],
        }));
        setReviewForm({ rating: 5, title: '', comment: '' });
        setReviewMsg({ type: 'success', text: 'Thank you! Your review has been published.' });
      }
    } catch (err) {
      setReviewMsg({ type: 'danger', text: err.response?.data?.message || 'Could not submit review.' });
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleAddToCart = async () => {
    if (!selectedVariant) return;

    setAddingToCart(true);
    let cartItemId = null;
    if (isAuthenticated) {
      try {
        const res = await axios.post(
          `${API}/cart/items`,
          { variant_id: selectedVariant.id, quantity },
          { headers: authHeader() }
        );
        cartItemId = res.data?.cart_item_id || null;
      } catch (err) {
        if (err.response?.data?.message) {
          setCartMessage({ type: 'danger', text: err.response.data.message });
          setAddingToCart(false);
          return;
        }
      }
    }

    dispatch(addItem({
      id: selectedVariant.id,
      cartItemId,
      title: product.title,
      slug: product.slug,
      brand: product.brand_name,
      price: parseFloat(product.base_price) + parseFloat(selectedVariant.additional_price || 0),
      quantity,
      image: product.images?.[0]?.image_url || null,
      size: selectedSize,
      color: selectedColor,
      stockQuantity: selectedVariant.stock_quantity,
    }));
    setCartMessage({ type: 'success', text: 'Added to cart successfully!' });
    setAddingToCart(false);
    setTimeout(() => setCartMessage(null), 3000);
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <Spinner animation="border" style={{ color: '#1cc3e3' }} />
      </div>
    );
  }

  if (!product) {
    return (
      <Container className="py-5 text-center">
        <div style={{ fontSize: '4rem' }}>😕</div>
        <h4>Product Not Found</h4>
        <Button as={Link} to="/products" variant="primary" className="mt-3">Browse Products</Button>
      </Container>
    );
  }

  const discountPercent = product.compare_price
    ? Math.round((1 - product.base_price / product.compare_price) * 100)
    : null;

  const currentPrice = selectedVariant
    ? parseFloat(product.base_price) + parseFloat(selectedVariant.additional_price || 0)
    : parseFloat(product.base_price);

  return (
    <div className="py-4">
      <Container>
        {/* Breadcrumb */}
        <nav aria-label="breadcrumb" className="mb-4">
          <ol className="breadcrumb" style={{ fontSize: '0.8rem' }}>
            <li className="breadcrumb-item"><Link to="/">Home</Link></li>
            <li className="breadcrumb-item"><Link to="/products">Products</Link></li>
            {product.category_name && <li className="breadcrumb-item"><Link to={`/products?category=${product.category_slug}`}>{product.category_name}</Link></li>}
            <li className="breadcrumb-item active">{product.title}</li>
          </ol>
        </nav>

        <Row className="g-5">
          {/* ─── Images ─── */}
          <Col lg={6}>
            {/* Main Image */}
            <div
              className="rounded-3 overflow-hidden mb-3"
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0', aspectRatio: '1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {product.images?.[mainImage]?.image_url ? (
                <img src={product.images[mainImage].image_url} alt={product.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <div style={{ fontSize: '8rem', color: '#cbd5e1' }}>👟</div>
              )}
            </div>

            {/* Thumbnail Strip */}
            {product.images?.length > 1 && (
              <div className="d-flex gap-2">
                {product.images.map((img, idx) => (
                  <div
                    key={idx}
                    onClick={() => setMainImage(idx)}
                    className="rounded-2 overflow-hidden"
                    style={{
                      width: 72, height: 72,
                      border: mainImage === idx ? '2px solid #1cc3e3' : '1px solid #e2e8f0',
                      cursor: 'pointer', flexShrink: 0,
                    }}
                  >
                    <img src={img.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ))}
              </div>
            )}
          </Col>

          {/* ─── Product Info ─── */}
          <Col lg={6}>
            {product.brand_name && (
              <p className="text-muted mb-1 fw-semibold" style={{ fontSize: '0.75rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                {product.brand_name}
              </p>
            )}
            <h1 style={{ fontSize: '1.7rem', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
              {product.title}
            </h1>

            {/* Rating */}
            {parseFloat(product.avg_rating) > 0 && (
              <div className="d-flex align-items-center gap-2 my-2">
                <span className="rating-stars">
                  {'★'.repeat(Math.round(parseFloat(product.avg_rating)))}
                  {'☆'.repeat(5 - Math.round(parseFloat(product.avg_rating)))}
                </span>
                <span className="text-muted" style={{ fontSize: '0.85rem' }}>
                  {parseFloat(product.avg_rating).toFixed(1)} ({product.review_count} reviews)
                </span>
              </div>
            )}

            {/* Price */}
            <div className="d-flex align-items-center gap-3 my-3">
              <span style={{ fontSize: '2rem', fontWeight: 800, color: '#0f172a' }}>
                PKR {currentPrice.toLocaleString()}
              </span>
              {product.compare_price && (
                <span className="price-compare" style={{ fontSize: '1.1rem' }}>
                  PKR {Number(product.compare_price).toLocaleString()}
                </span>
              )}
              {discountPercent && <span className="price-badge">{discountPercent}% OFF</span>}
            </div>

            {/* Description */}
            <p style={{ fontSize: '0.9rem', lineHeight: 1.8, color: '#475569' }} className="mb-4">
              {product.description}
            </p>

            {/* Color Selector */}
            <div className="mb-4">
              <p className="fw-semibold mb-2" style={{ fontSize: '0.875rem' }}>
                Color: <span style={{ color: '#1cc3e3' }}>{selectedColor}</span>
              </p>
              <div className="d-flex gap-2 flex-wrap">
                {getUniqueColors().map((color) => {
                  const variant = product.variants?.find((v) => v.color === color);
                  return (
                    <button
                      key={color}
                      title={color}
                      onClick={() => setSelectedColor(color)}
                      style={{
                        width: 32, height: 32, borderRadius: '50%',
                        background: variant?.color_code || color,
                        border: selectedColor === color ? '3px solid #1cc3e3' : '2px solid #e2e8f0',
                        cursor: 'pointer', outline: 'none',
                        boxShadow: selectedColor === color ? '0 0 0 2px #fff, 0 0 0 4px #1cc3e3' : 'none',
                        transition: 'all 0.2s',
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Size Selector */}
            <div className="mb-4">
              <p className="fw-semibold mb-2" style={{ fontSize: '0.875rem' }}>
                Size: <span style={{ color: '#1cc3e3' }}>{selectedSize}</span>
              </p>
              <div className="d-flex gap-2 flex-wrap">
                {getUniquesSizes().map((size) => {
                  const available = isSizeAvailable(size);
                  return (
                    <button
                      key={size}
                      onClick={() => available && setSelectedSize(size)}
                      disabled={!available}
                      style={{
                        minWidth: 48, padding: '8px 12px', borderRadius: 8,
                        border: selectedSize === size ? '2px solid #1cc3e3' : '1.5px solid #e2e8f0',
                        background: selectedSize === size ? 'rgba(28, 195, 227, 0.1)' : available ? '#fff' : '#f8fafc',
                        color: selectedSize === size ? '#149bb5' : available ? '#1e293b' : '#cbd5e1',
                        cursor: available ? 'pointer' : 'not-allowed',
                        fontSize: '0.875rem', fontWeight: selectedSize === size ? 700 : 400,
                        textDecoration: !available ? 'line-through' : 'none',
                        transition: 'all 0.2s',
                      }}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
              {selectedVariant && (
                <p style={{ fontSize: '0.8rem', marginTop: 8 }} className={selectedVariant.stock_quantity <= 3 ? 'text-warning' : 'text-muted'}>
                  {selectedVariant.stock_quantity === 0
                    ? '❌ Out of stock'
                    : selectedVariant.stock_quantity <= 3
                    ? `⚠️ Only ${selectedVariant.stock_quantity} left in stock!`
                    : `✅ ${selectedVariant.stock_quantity} in stock`}
                </p>
              )}
            </div>

            {/* Quantity */}
            <div className="mb-4">
              <p className="fw-semibold mb-2" style={{ fontSize: '0.875rem' }}>Quantity</p>
              <div className="d-flex align-items-center gap-3">
                <div className="d-flex align-items-center border rounded-2 overflow-hidden">
                  <button
                    className="btn border-0 px-3 py-2"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    style={{ background: '#f8fafc' }}
                  >-</button>
                  <span style={{ minWidth: 40, textAlign: 'center', fontWeight: 700 }}>{quantity}</span>
                  <button
                    className="btn border-0 px-3 py-2"
                    onClick={() => setQuantity((q) => Math.min(selectedVariant?.stock_quantity || 10, q + 1))}
                    style={{ background: '#f8fafc' }}
                  >+</button>
                </div>
              </div>
            </div>

            {/* Cart Message */}
            {cartMessage && (
              <Alert variant={cartMessage.type === 'success' ? 'success' : 'danger'} className="py-2 px-3" style={{ fontSize: '0.875rem' }}>
                {cartMessage.text}
              </Alert>
            )}

            {/* Add to Cart + AR Try-On + Wishlist */}
            <div className="d-flex gap-2 flex-wrap">
              <Button
                id="add-to-cart-btn"
                onClick={handleAddToCart}
                disabled={!selectedVariant || selectedVariant.stock_quantity === 0 || addingToCart}
                size="lg"
                className="flex-grow-1 fw-semibold"
                style={{ borderRadius: 999 }}
              >
                {addingToCart ? (
                  <><Spinner size="sm" className="me-2" />Adding...</>
                ) : selectedVariant?.stock_quantity === 0 ? (
                  'Out of Stock'
                ) : (
                  <><i className="bi bi-bag-plus me-2" />Add to Cart</>
                )}
              </Button>
              <Button
                id="product-tryon-ar-btn"
                onClick={() => {
                  if (arCatalog.length === 0) {
                    axios.get(`${API}/products?limit=24`)
                      .then((res) => {
                        if (res.data?.success) setArCatalog(res.data.products || []);
                      })
                      .catch(() => {});
                  }
                  setShowARModal(true);
                }}
                variant="dark"
                size="lg"
                title="Try On in AR Studio"
                style={{ borderRadius: 999, paddingLeft: 18, paddingRight: 18, fontSize: '0.92rem' }}
              >
                <i className="bi bi-camera-video me-2" />Try On in AR
              </Button>
              <Button
                variant={inWishlist ? 'danger' : 'outline-secondary'}
                size="lg"
                title={inWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
                style={{ borderRadius: 999, width: 52 }}
                onClick={handleToggleWishlist}
              >
                <i className={`bi ${inWishlist ? 'bi-heart-fill' : 'bi-heart'}`} />
              </Button>
              <Button
                variant="outline-primary"
                size="lg"
                title="View Cart"
                style={{ borderRadius: 999, width: 52 }}
                onClick={() => navigate('/cart')}
              >
                <i className="bi bi-bag" />
              </Button>
            </div>

            {/* Shipping Info */}
            <div className="mt-4 pt-4 border-top">
              <div className="d-flex flex-column gap-2">
                {[
                  { icon: 'bi-truck', text: 'Free shipping on orders above PKR 2,000' },
                  { icon: 'bi-shield-check', text: '100% Authentic Products Guaranteed' },
                  { icon: 'bi-arrow-counterclockwise', text: '14-day hassle-free returns' },
                ].map(({ icon, text }) => (
                  <div key={text} className="d-flex align-items-center gap-2 text-muted" style={{ fontSize: '0.8rem' }}>
                    <i className={`bi ${icon} text-primary`} />
                    {text}
                  </div>
                ))}
              </div>
            </div>
          </Col>
        </Row>

        {/* ─── Reviews & Write Review ─── */}
        <section className="mt-5 pt-4 border-top">
          <Row className="g-4">
            <Col lg={7}>
              <h4 className="section-heading mb-4">Customer Reviews ({product.reviews?.length || 0})</h4>
              {(!product.reviews || product.reviews.length === 0) ? (
                <div className="bg-white rounded-3 p-4 border text-muted">
                  No reviews yet. Be the first to review this item!
                </div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {product.reviews.map((review) => (
                    <div key={review.id} className="bg-white rounded-3 p-4 border">
                      <div className="d-flex align-items-center justify-content-between mb-2">
                        <div className="d-flex align-items-center gap-2">
                          <div
                            style={{
                              width: 36, height: 36, borderRadius: '50%',
                              background: '#1cc3e3',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              color: '#fff', fontWeight: 700, fontSize: '0.8rem',
                            }}
                          >
                            {review.first_name?.[0]}
                          </div>
                          <div>
                            <p className="mb-0 fw-semibold" style={{ fontSize: '0.875rem' }}>
                              {review.first_name} {review.last_name}
                            </p>
                            {review.is_verified_purchase && (
                              <span style={{ fontSize: '0.7rem', color: '#10b981' }}>✓ Verified Purchase</span>
                            )}
                          </div>
                        </div>
                        <span className="rating-stars" style={{ fontSize: '0.875rem' }}>
                          {'★'.repeat(review.rating)}
                        </span>
                      </div>
                      {review.title && <p className="fw-semibold mb-1" style={{ fontSize: '0.875rem' }}>{review.title}</p>}
                      <p className="text-muted mb-0" style={{ fontSize: '0.85rem', lineHeight: 1.6 }}>{review.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </Col>

            <Col lg={5}>
              <div className="bg-white rounded-3 p-4 border">
                <h5 className="fw-bold mb-3">Write a Review</h5>
                {reviewMsg && (
                  <Alert variant={reviewMsg.type} className="py-2 small">{reviewMsg.text}</Alert>
                )}
                <Form onSubmit={handleSubmitReview}>
                  <Form.Group className="mb-3">
                    <Form.Label className="small fw-semibold">Rating</Form.Label>
                    <Form.Select
                      value={reviewForm.rating}
                      onChange={(e) => setReviewForm({ ...reviewForm, rating: parseInt(e.target.value) })}
                    >
                      {[5, 4, 3, 2, 1].map((r) => (
                        <option key={r} value={r}>{'★'.repeat(r)} ({r}/5)</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Label className="small fw-semibold">Review Title</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="Summary of your experience"
                      value={reviewForm.title}
                      onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                    />
                  </Form.Group>
                  <Form.Group className="mb-3">
                    <Form.Label className="small fw-semibold">Comment</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={3}
                      placeholder="Share details about fit, fabric, and quality..."
                      value={reviewForm.comment}
                      onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                      required
                    />
                  </Form.Group>
                  <Button type="submit" disabled={submittingReview} className="w-100">
                    {submittingReview ? 'Submitting...' : isAuthenticated ? 'Submit Review' : 'Sign In to Review'}
                  </Button>
                </Form>
              </div>
            </Col>
          </Row>
        </section>

        {/* ─── Similar Products ─── */}
        {similarProducts.length > 0 && (
          <section className="mt-5 pt-4 border-top">
            <h4 className="section-heading mb-4">You May Also Like</h4>
            <Row className="g-4">
              {similarProducts.map((sp) => (
                <Col key={sp.id} md={3} sm={6}>
                  <div className="product-card h-100" onClick={() => navigate(`/products/${sp.slug}`)}>
                    <div className="overflow-hidden" style={{ borderRadius: '12px 12px 0 0' }}>
                      {sp.primary_image ? (
                        <img src={sp.primary_image} alt={sp.title} className="card-img-top" style={{ height: 210, objectFit: 'cover' }} />
                      ) : (
                        <div className="product-card-img-placeholder" style={{ height: 210 }}>
                          <i className="bi bi-tag" />
                        </div>
                      )}
                    </div>
                    <div className="p-3">
                      {sp.brand_name && <p className="text-muted small mb-1 text-uppercase fw-semibold">{sp.brand_name}</p>}
                      <h6 className="fw-bold mb-2 text-dark" style={{ fontSize: '0.9rem' }}>{sp.title}</h6>
                      <span className="price-main">PKR {Number(sp.base_price).toLocaleString()}</span>
                    </div>
                  </div>
                </Col>
              ))}
            </Row>
          </section>
        )}
      </Container>

      <ARTryOnModal
        show={showARModal}
        onHide={() => setShowARModal(false)}
        initialProduct={{
          ...product,
          primary_image:
            product.primary_image ||
            product.images?.[mainImage]?.image_url ||
            product.images?.[0]?.image_url ||
            null,
        }}
        products={
          arCatalog.length > 0
            ? arCatalog
            : [
                {
                  ...product,
                  primary_image:
                    product.primary_image ||
                    product.images?.[mainImage]?.image_url ||
                    product.images?.[0]?.image_url ||
                    null,
                },
                ...similarProducts,
              ]
        }
      />
    </div>
  );
};

export default ProductDetailPage;
