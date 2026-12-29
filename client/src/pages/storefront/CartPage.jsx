import React, { useEffect } from 'react';
import { Container, Row, Col, Button, Alert } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { removeItem, updateQuantity, clearCart } from '../../features/cart/cartSlice';
import axios from 'axios';
import { API, authHeader } from '../../utils/api';

const CartPage = () => {
  const { items, totalQuantity, totalAmount } = useSelector((state) => state.cart);
  const { isAuthenticated } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const shipping = totalAmount >= 2000 ? 0 : 150;
  const grandTotal = totalAmount + shipping;

  const handleQtyChange = (item, qty) => {
    dispatch(updateQuantity({ id: item.id, quantity: qty }));
    if (isAuthenticated && qty >= 1) {
      axios.put(
        `${API}/cart/items/${item.cartItemId || item.id}`,
        { quantity: qty },
        { headers: authHeader() }
      ).catch(() => {});
    }
  };

  const handleRemove = (item) => {
    dispatch(removeItem(item.id));
    if (isAuthenticated) {
      axios.delete(`${API}/cart/items/${item.cartItemId || item.id}`, {
        headers: authHeader(),
      }).catch(() => {});
    }
  };

  const handleClearCart = () => {
    dispatch(clearCart());
    if (isAuthenticated) {
      axios.delete(`${API}/cart`, { headers: authHeader() }).catch(() => {});
    }
  };

  if (items.length === 0) {
    return (
      <Container className="py-5 text-center" style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: '5rem', marginBottom: '1.5rem' }}>🛒</div>
        <h3 className="fw-bold section-heading mb-2">Your cart is empty</h3>
        <p className="text-muted mb-4">Looks like you haven't added anything yet. Start exploring!</p>
        <Button as={Link} to="/products" size="lg" className="px-5" style={{ borderRadius: 999 }}>
          Browse Products
        </Button>
      </Container>
    );
  }

  return (
    <div className="py-4">
      <Container>
        <h3 className="section-heading mb-1">Shopping Cart</h3>
        <p className="text-muted mb-4" style={{ fontSize: '0.875rem' }}>
          {totalQuantity} item{totalQuantity !== 1 ? 's' : ''} in your cart
        </p>

        <Row className="g-4">
          {/* ─── Cart Items ─── */}
          <Col lg={8}>
            <div className="bg-white rounded-3 border overflow-hidden">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className={`p-4 d-flex gap-4 align-items-start ${idx < items.length - 1 ? 'border-bottom' : ''}`}
                >
                  {/* Product Image */}
                  <div
                    style={{
                      width: 96, height: 96, flexShrink: 0,
                      background: '#f8fafc', borderRadius: 12,
                      overflow: 'hidden', border: '1px solid #e2e8f0',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    {item.image ? (
                      <img src={item.image} alt={item.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <span style={{ fontSize: '2.5rem' }}>👟</span>
                    )}
                  </div>

                  {/* Product Info */}
                  <div className="flex-grow-1">
                    <div className="d-flex justify-content-between align-items-start gap-3">
                      <div>
                        {item.brand && (
                          <p className="text-muted mb-0" style={{ fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                            {item.brand}
                          </p>
                        )}
                        <h6 className="fw-semibold mb-1" style={{ fontSize: '0.95rem' }}>
                          <Link to={`/products/${item.slug || '#'}`} className="text-dark text-decoration-none">
                            {item.title}
                          </Link>
                        </h6>
                        <div className="d-flex gap-2 mb-2">
                          {item.size && (
                            <span
                              style={{ background: '#f1f5f9', borderRadius: 6, padding: '2px 8px', fontSize: '0.75rem', fontWeight: 500 }}
                            >
                              Size: {item.size}
                            </span>
                          )}
                          {item.color && (
                            <span
                              style={{ background: '#f1f5f9', borderRadius: 6, padding: '2px 8px', fontSize: '0.75rem', fontWeight: 500 }}
                            >
                              {item.color}
                            </span>
                          )}
                        </div>
                        <p className="price-main mb-0">PKR {(item.price * item.quantity).toLocaleString()}</p>
                        <p className="text-muted mb-0" style={{ fontSize: '0.775rem' }}>
                          PKR {item.price.toLocaleString()} each
                        </p>
                      </div>

                      {/* Remove Button */}
                      <button
                        className="btn btn-link text-danger p-0"
                        onClick={() => handleRemove(item)}
                        style={{ fontSize: '0.85rem' }}
                      >
                        <i className="bi bi-trash3" />
                      </button>
                    </div>

                    {/* Quantity Control */}
                    <div className="d-flex align-items-center gap-2 mt-3">
                      <div className="d-flex align-items-center border rounded-2 overflow-hidden" style={{ width: 'fit-content' }}>
                        <button
                          className="btn border-0 px-3 py-1"
                          style={{ background: '#f8fafc', fontSize: '1rem' }}
                          onClick={() => handleQtyChange(item, item.quantity - 1)}
                        >
                          −
                        </button>
                        <span style={{ minWidth: 36, textAlign: 'center', fontWeight: 700, fontSize: '0.9rem' }}>
                          {item.quantity}
                        </span>
                        <button
                          className="btn border-0 px-3 py-1"
                          style={{ background: '#f8fafc', fontSize: '1rem' }}
                          onClick={() => handleQtyChange(item, item.quantity + 1)}
                          disabled={item.stockQuantity && item.quantity >= item.stockQuantity}
                        >
                          +
                        </button>
                      </div>
                      {item.stockQuantity && item.quantity >= item.stockQuantity && (
                        <span style={{ fontSize: '0.75rem', color: '#f59e0b' }}>Max stock reached</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Clear Cart */}
            <div className="mt-3 d-flex justify-content-between align-items-center">
              <Link to="/products" className="text-muted" style={{ fontSize: '0.875rem' }}>
                <i className="bi bi-arrow-left me-1" />Continue Shopping
              </Link>
              <button
                className="btn btn-link text-danger p-0"
                style={{ fontSize: '0.85rem' }}
                onClick={handleClearCart}
              >
                <i className="bi bi-trash3 me-1" />Clear Cart
              </button>
            </div>
          </Col>

          {/* ─── Order Summary ─── */}
          <Col lg={4}>
            <div className="bg-white rounded-3 border p-4" style={{ position: 'sticky', top: 90 }}>
              <h5 className="fw-bold mb-4">Order Summary</h5>

              <div className="d-flex justify-content-between mb-2">
                <span className="text-muted" style={{ fontSize: '0.875rem' }}>Subtotal ({totalQuantity} items)</span>
                <span className="fw-semibold" style={{ fontSize: '0.875rem' }}>PKR {totalAmount.toLocaleString()}</span>
              </div>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-muted" style={{ fontSize: '0.875rem' }}>Shipping</span>
                <span className="fw-semibold" style={{ fontSize: '0.875rem', color: shipping === 0 ? '#10b981' : undefined }}>
                  {shipping === 0 ? 'FREE' : `PKR ${shipping}`}
                </span>
              </div>

              {totalAmount < 2000 && (
                <Alert variant="info" className="py-2 px-3 mb-3" style={{ fontSize: '0.8rem' }}>
                  Add PKR {(2000 - totalAmount).toLocaleString()} more for free shipping!
                </Alert>
              )}

              <hr />

              <div className="d-flex justify-content-between mb-4">
                <span className="fw-bold">Total</span>
                <span className="fw-bold" style={{ fontSize: '1.2rem', color: '#1cc3e3' }}>
                  PKR {grandTotal.toLocaleString()}
                </span>
              </div>

              <Button
                className="w-100 fw-bold"
                size="lg"
                style={{ borderRadius: 8, background: '#1cc3e3', border: 'none', color: '#ffffff' }}
                onClick={() => {
                  if (!isAuthenticated) navigate('/login');
                  else navigate('/checkout');
                }}
              >
                {isAuthenticated ? (
                  <><i className="bi bi-lock me-2" />Proceed to Checkout</>
                ) : (
                  <><i className="bi bi-person me-2" />Login to Checkout</>
                )}
              </Button>

              {/* Payment icons */}
              <div className="d-flex justify-content-center gap-2 mt-3">
                {['credit-card', 'paypal', 'cash-coin'].map((icon) => (
                  <div
                    key={icon}
                    style={{ background: '#f8fafc', borderRadius: 6, padding: '4px 10px', fontSize: '0.75rem', color: '#64748b' }}
                  >
                    <i className={`bi bi-${icon}`} />
                  </div>
                ))}
              </div>
              <p className="text-center text-muted mt-2 mb-0" style={{ fontSize: '0.75rem' }}>
                <i className="bi bi-shield-lock me-1" />Secure & encrypted checkout
              </p>
            </div>
          </Col>
        </Row>
      </Container>
    </div>
  );
};

export default CartPage;
