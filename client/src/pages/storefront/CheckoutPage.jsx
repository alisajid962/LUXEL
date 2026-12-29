import React, { useState, useEffect, useRef } from 'react';
import { Container, Row, Col, Form, Button, Alert, Spinner, InputGroup } from 'react-bootstrap';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate, Navigate } from 'react-router-dom';
import { clearCart } from '../../features/cart/cartSlice';
import axios from 'axios';
import { API, authHeader } from '../../utils/api';

const CheckoutPage = () => {
  const { items, totalAmount } = useSelector((state) => state.cart);
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1=Address, 2=Payment, 3=Review
  const [loading, setLoading] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const orderPlacedRef = useRef(false);
  const [error, setError] = useState('');
  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState(null);

  const [address, setAddress] = useState({
    full_name: `${user?.first_name || ''} ${user?.last_name || ''}`.trim(),
    phone: user?.phone || '',
    address_line1: '',
    address_line2: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'Pakistan',
  });

  const [payment, setPayment] = useState('cod');

  useEffect(() => {
    axios.get(`${API}/auth/addresses`, { headers: authHeader() })
      .then((res) => {
        const def = res.data?.addresses?.[0];
        if (def) {
          setAddress((prev) => ({
            ...prev,
            address_line1: prev.address_line1 || def.address_line1 || '',
            address_line2: prev.address_line2 || def.address_line2 || '',
            city: prev.city || def.city || '',
            state: prev.state || def.state || '',
            postal_code: prev.postal_code || def.postal_code || '',
            country: def.country || 'Pakistan',
          }));
        }
      })
      .catch(() => {});
  }, []);

  const shipping = totalAmount >= 2000 ? 0 : 150;
  const grandTotal = Math.max(0, totalAmount + shipping - couponDiscount);

  const handleAddressChange = (e) => setAddress({ ...address, [e.target.name]: e.target.value });

  const handleApplyCoupon = async () => {
    if (!coupon.trim()) return;
    setCouponMsg(null);
    try {
      const res = await axios.post(
        `${API}/orders/validate-coupon`,
        { code: coupon.trim(), subtotal: totalAmount },
        { headers: authHeader() }
      );
      if (res.data.success) {
        setCouponApplied(true);
        setCouponDiscount(res.data.discount_amount);
        setCouponMsg({ type: 'success', text: `Coupon ${res.data.code} applied (-PKR ${res.data.discount_amount.toLocaleString()})` });
      }
    } catch (err) {
      setCouponApplied(false);
      setCouponDiscount(0);
      setCouponMsg({ type: 'danger', text: err.response?.data?.message || 'Invalid coupon code' });
    }
  };

  const handlePlaceOrder = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await axios.post(
        `${API}/orders`,
        {
          shipping_address: address,
          payment_method: payment,
          coupon_code: couponApplied ? coupon.trim() : undefined,
          items: items.map((i) => ({ variant_id: i.id, quantity: i.quantity })),
        },
        { headers: authHeader() }
      );

      if (res.data.success) {
        orderPlacedRef.current = true;
        setOrderPlaced(true);
        const orderNumber = res.data.order.order_number;
        navigate(`/account/orders?success=${orderNumber}`, { replace: true });
        setTimeout(() => dispatch(clearCart()), 0);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to place order. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0 && !orderPlaced && !orderPlacedRef.current) {
    return <Navigate to="/cart" replace />;
  }

  return (
    <div className="py-4" style={{ background: '#f8fafc', minHeight: '100vh' }}>
      <Container>
        {/* Progress Steps */}
        <div className="d-flex align-items-center justify-content-center gap-4 mb-5">
          {[
            { n: 1, label: 'Shipping' },
            { n: 2, label: 'Payment' },
            { n: 3, label: 'Review' },
          ].map(({ n, label }) => (
            <div key={n} className="d-flex align-items-center gap-2">
              <div
                style={{
                  width: 36, height: 36, borderRadius: '50%',
                  background: step >= n ? '#1cc3e3' : '#e2e8f0',
                  color: step >= n ? '#fff' : '#94a3b8',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 700, fontSize: '0.9rem',
                  transition: 'all 0.3s',
                }}
              >
                {step > n ? <i className="bi bi-check-lg" /> : n}
              </div>
              <span style={{ fontWeight: step === n ? 700 : 400, color: step >= n ? '#1e293b' : '#94a3b8', fontSize: '0.875rem' }}>
                {label}
              </span>
              {n < 3 && <i className="bi bi-chevron-right text-muted" style={{ fontSize: '0.75rem' }} />}
            </div>
          ))}
        </div>

        <Row className="g-4">
          {/* ─── Left: Steps ─── */}
          <Col lg={8}>

            {/* Step 1: Shipping Address */}
            {step === 1 && (
              <div className="bg-white rounded-3 border p-4 animate-fade">
                <h5 className="fw-bold mb-4">
                  <i className="bi bi-geo-alt me-2 text-primary" />Shipping Address
                </h5>
                <Row className="g-3">
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Full Name</Form.Label>
                      <Form.Control id="checkout-name" name="full_name" value={address.full_name} onChange={handleAddressChange} placeholder="Ali Khan" />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Phone Number</Form.Label>
                      <Form.Control id="checkout-phone" name="phone" value={address.phone} onChange={handleAddressChange} placeholder="+92 300 1234567" />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group>
                      <Form.Label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Address Line 1</Form.Label>
                      <Form.Control id="checkout-address1" name="address_line1" value={address.address_line1} onChange={handleAddressChange} placeholder="House #12, Street 5" required />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group>
                      <Form.Label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Address Line 2 (Optional)</Form.Label>
                      <Form.Control id="checkout-address2" name="address_line2" value={address.address_line2} onChange={handleAddressChange} placeholder="Apartment, suite, etc." />
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group>
                      <Form.Label style={{ fontSize: '0.875rem', fontWeight: 500 }}>City</Form.Label>
                      <Form.Control id="checkout-city" name="city" value={address.city} onChange={handleAddressChange} placeholder="Lahore" required />
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group>
                      <Form.Label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Province</Form.Label>
                      <Form.Select id="checkout-state" name="state" value={address.state} onChange={handleAddressChange}>
                        <option value="">Select Province</option>
                        {['Punjab', 'Sindh', 'KPK', 'Balochistan', 'AJK', 'Gilgit-Baltistan'].map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group>
                      <Form.Label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Postal Code</Form.Label>
                      <Form.Control id="checkout-postal" name="postal_code" value={address.postal_code} onChange={handleAddressChange} placeholder="54000" />
                    </Form.Group>
                  </Col>
                </Row>
                <div className="d-flex justify-content-end mt-4">
                  <Button
                    style={{ borderRadius: 8, background: '#1cc3e3', border: 'none', color: '#ffffff', fontWeight: 700 }}
                    onClick={() => {
                      if (!address.address_line1 || !address.city || !address.state) {
                        setError('Please fill in all required address fields.');
                        return;
                      }
                      setError('');
                      setStep(2);
                    }}
                  >
                    Continue to Payment <i className="bi bi-arrow-right ms-2" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Payment */}
            {step === 2 && (
              <div className="bg-white rounded-3 border p-4 animate-fade">
                <h5 className="fw-bold mb-4">
                  <i className="bi bi-credit-card me-2 text-primary" />Payment Method
                </h5>

                {[
                  { value: 'cod', label: 'Cash on Delivery', icon: 'bi-cash-coin', desc: 'Pay when your order arrives. Available across Pakistan.' },
                  { value: 'stripe', label: 'Credit / Debit Card', icon: 'bi-credit-card', desc: 'Visa, Mastercard, American Express accepted.' },
                  { value: 'paypal', label: 'PayPal', icon: 'bi-paypal', desc: 'Pay securely via your PayPal account.' },
                ].map(({ value, label, icon, desc }) => (
                  <label
                    key={value}
                    className="d-flex align-items-start gap-3 p-3 mb-3 rounded-3"
                    style={{
                      border: payment === value ? '2px solid #1cc3e3' : '1.5px solid #e2e8f0',
                      background: payment === value ? 'rgba(28, 195, 227, 0.08)' : '#fff',
                      cursor: 'pointer', transition: 'all 0.2s',
                    }}
                  >
                    <input type="radio" name="payment" value={value} checked={payment === value} onChange={() => setPayment(value)} className="mt-1" />
                    <div>
                      <div className="d-flex align-items-center gap-2">
                        <i className={`bi ${icon} text-primary`} />
                        <span className="fw-semibold" style={{ fontSize: '0.9rem' }}>{label}</span>
                      </div>
                      <p className="text-muted mb-0 mt-1" style={{ fontSize: '0.8rem' }}>{desc}</p>
                    </div>
                  </label>
                ))}

                {/* Coupon */}
                <div className="mt-4 pt-4 border-top">
                  <h6 className="fw-semibold mb-3">Have a coupon?</h6>
                  <div className="d-flex gap-2">
                    <Form.Control
                      id="coupon-code"
                      placeholder="Enter coupon code"
                      value={coupon}
                      onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                      style={{ fontSize: '0.875rem' }}
                      disabled={couponApplied}
                    />
                    <Button
                      variant={couponApplied ? 'success' : 'outline-primary'}
                      style={{ whiteSpace: 'nowrap', borderRadius: 8, fontSize: '0.875rem' }}
                      onClick={() => {
                        if (coupon.trim()) setCouponApplied(true);
                      }}
                      disabled={couponApplied}
                    >
                      {couponApplied ? <><i className="bi bi-check me-1" />Applied</> : 'Apply'}
                    </Button>
                  </div>
                </div>

                <div className="d-flex justify-content-between mt-4">
                  <Button variant="outline-secondary" style={{ borderRadius: 999 }} onClick={() => setStep(1)}>
                    <i className="bi bi-arrow-left me-2" />Back
                  </Button>
                  <Button
                    style={{ borderRadius: 8, background: '#1cc3e3', border: 'none', color: '#ffffff', fontWeight: 700 }}
                    onClick={() => setStep(3)}
                  >
                    Review Order <i className="bi bi-arrow-right ms-2" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Review */}
            {step === 3 && (
              <div className="bg-white rounded-3 border p-4 animate-fade">
                <h5 className="fw-bold mb-4">
                  <i className="bi bi-check2-circle me-2 text-primary" />Review Your Order
                </h5>

                {error && (
                  <Alert variant="danger" className="py-2 px-3" style={{ fontSize: '0.875rem' }}>
                    <i className="bi bi-exclamation-circle me-2" />{error}
                  </Alert>
                )}

                {/* Address Review */}
                <div className="mb-4 p-3 rounded-3" style={{ background: '#f8fafc' }}>
                  <div className="d-flex justify-content-between mb-2">
                    <span className="fw-semibold" style={{ fontSize: '0.875rem' }}>Shipping To</span>
                    <button className="btn btn-link p-0" style={{ fontSize: '0.8rem' }} onClick={() => setStep(1)}>Edit</button>
                  </div>
                  <p className="text-muted mb-0" style={{ fontSize: '0.875rem', lineHeight: 1.7 }}>
                    {address.full_name} • {address.phone}<br />
                    {address.address_line1}{address.address_line2 ? `, ${address.address_line2}` : ''}<br />
                    {address.city}, {address.state} {address.postal_code}, {address.country}
                  </p>
                </div>

                {/* Payment Review */}
                <div className="mb-4 p-3 rounded-3" style={{ background: '#f8fafc' }}>
                  <div className="d-flex justify-content-between mb-2">
                    <span className="fw-semibold" style={{ fontSize: '0.875rem' }}>Payment Method</span>
                    <button className="btn btn-link p-0" style={{ fontSize: '0.8rem' }} onClick={() => setStep(2)}>Edit</button>
                  </div>
                  <p className="text-muted mb-0" style={{ fontSize: '0.875rem' }}>
                    {payment === 'cod' ? '💵 Cash on Delivery' : payment === 'stripe' ? '💳 Credit/Debit Card' : '💙 PayPal'}
                  </p>
                </div>

                {/* Items Review */}
                <div className="mb-4">
                  <span className="fw-semibold" style={{ fontSize: '0.875rem' }}>Items ({items.length})</span>
                  <div className="mt-2">
                    {items.map((item) => (
                      <div key={item.id} className="d-flex justify-content-between align-items-center py-2 border-bottom">
                        <div>
                          <p className="mb-0 fw-semibold" style={{ fontSize: '0.875rem' }}>{item.title}</p>
                          <p className="text-muted mb-0" style={{ fontSize: '0.775rem' }}>
                            {item.size && `Size: ${item.size}`} {item.color && `• ${item.color}`} • Qty: {item.quantity}
                          </p>
                        </div>
                        <span className="fw-semibold" style={{ fontSize: '0.875rem' }}>
                          PKR {(item.price * item.quantity).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="d-flex justify-content-between mt-4">
                  <Button variant="outline-secondary" style={{ borderRadius: 999 }} onClick={() => setStep(2)}>
                    <i className="bi bi-arrow-left me-2" />Back
                  </Button>
                  <Button
                    style={{ borderRadius: 8, background: '#1cc3e3', border: 'none', color: '#ffffff', minWidth: 180, fontWeight: 700 }}
                    onClick={handlePlaceOrder}
                    disabled={loading}
                    id="place-order-btn"
                  >
                    {loading ? (
                      <><Spinner size="sm" className="me-2" />Placing Order...</>
                    ) : (
                      <><i className="bi bi-bag-check me-2" />Place Order</>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </Col>

          {/* ─── Right: Summary ─── */}
          <Col lg={4}>
            <div className="bg-white rounded-3 border p-4" style={{ position: 'sticky', top: 90 }}>
              <h6 className="fw-bold mb-3">Order Summary</h6>
              <div className="d-flex justify-content-between mb-2">
                <span className="text-muted" style={{ fontSize: '0.875rem' }}>Subtotal</span>
                <span className="fw-semibold" style={{ fontSize: '0.875rem' }}>PKR {totalAmount.toLocaleString()}</span>
              </div>
              <div className="d-flex justify-content-between mb-3">
                <span className="text-muted" style={{ fontSize: '0.875rem' }}>Shipping</span>
                <span style={{ fontSize: '0.875rem', color: shipping === 0 ? '#10b981' : undefined, fontWeight: 600 }}>
                  {shipping === 0 ? 'FREE' : `PKR ${shipping}`}
                </span>
              </div>
              {couponDiscount > 0 && (
                <div className="d-flex justify-content-between mb-3">
                  <span className="text-muted" style={{ fontSize: '0.875rem' }}>Discount</span>
                  <span style={{ fontSize: '0.875rem', color: '#10b981', fontWeight: 600 }}>
                    -PKR {couponDiscount.toLocaleString()}
                  </span>
                </div>
              )}

              {/* Coupon Input */}
              <div className="mb-3">
                <InputGroup size="sm">
                  <Form.Control
                    placeholder="Promo code"
                    value={coupon}
                    onChange={(e) => setCoupon(e.target.value)}
                    disabled={couponApplied}
                  />
                  <Button variant="outline-primary" onClick={handleApplyCoupon} disabled={couponApplied || !coupon.trim()}>
                    {couponApplied ? 'Applied' : 'Apply'}
                  </Button>
                </InputGroup>
                {couponMsg && (
                  <small className={couponMsg.type === 'success' ? 'text-success' : 'text-danger'}>
                    {couponMsg.text}
                  </small>
                )}
              </div>
              <hr />
              <div className="d-flex justify-content-between">
                <span className="fw-bold">Total</span>
                <span className="fw-bold" style={{ fontSize: '1.15rem', color: '#1cc3e3' }}>
                  PKR {grandTotal.toLocaleString()}
                </span>
              </div>

              <div className="mt-4 pt-3 border-top">
                {items.slice(0, 3).map((item) => (
                  <div key={item.id} className="d-flex align-items-center gap-2 mb-2">
                    <div style={{ width: 40, height: 40, background: '#f8fafc', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {item.image ? <img src={item.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }} /> : '👟'}
                    </div>
                    <div className="flex-grow-1">
                      <p className="mb-0 fw-semibold" style={{ fontSize: '0.78rem' }}>{item.title}</p>
                      <p className="text-muted mb-0" style={{ fontSize: '0.72rem' }}>Qty: {item.quantity}</p>
                    </div>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>PKR {(item.price * item.quantity).toLocaleString()}</span>
                  </div>
                ))}
                {items.length > 3 && (
                  <p className="text-muted mb-0" style={{ fontSize: '0.775rem' }}>+{items.length - 3} more items</p>
                )}
              </div>
            </div>
          </Col>
        </Row>
      </Container>
    </div>
  );
};

export default CheckoutPage;
