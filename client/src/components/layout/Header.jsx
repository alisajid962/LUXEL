import React, { useState } from 'react';
import { Navbar, Nav, Container, Badge, Form, Dropdown } from 'react-bootstrap';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { logout } from '../../features/auth/authSlice';

const Header = () => {
  const { totalQuantity } = useSelector((state) => state.cart);
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');

  const handleAboutClick = (e) => {
    e.preventDefault();
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.getElementById('about-luxel')?.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    } else {
      document.getElementById('about-luxel')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
    }
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate('/');
  };

  return (
    <Navbar className="main-navbar py-2 shadow-sm" expand="lg" sticky="top">
      <Container>
        {/* LUXEL Brand */}
        <Navbar.Brand as={Link} to="/" className="d-flex align-items-center gap-2 me-2">
          <span style={{ fontWeight: 900, letterSpacing: '0.12em', color: '#ffffff', fontSize: '1.35rem' }}>
            LUXEL
          </span>
          <span
            className="d-none d-xl-inline text-white-50"
            style={{ fontSize: '0.7rem', letterSpacing: '0.14em', fontWeight: 600, borderLeft: '1px solid rgba(255,255,255,0.4)', paddingLeft: '8px' }}
          >
            FASHIONWARE
          </span>
        </Navbar.Brand>

        <Navbar.Toggle aria-controls="main-navbar-nav" className="border-0 text-white" />

        <Navbar.Collapse id="main-navbar-nav">
          {/* Main Navigation */}
          <Nav className="me-auto ms-lg-2 align-items-lg-center">
            <Nav.Link as={Link} to="/">Home</Nav.Link>
            <Nav.Link as={Link} to="/products">Shop</Nav.Link>
            <Nav.Link as={Link} to="/products?category=apparel">Apparel</Nav.Link>
            <Nav.Link as={Link} to="/products?category=footwear">Footwear</Nav.Link>
            <Nav.Link as={Link} to="/try-on">
              <i className="bi bi-camera-video me-1" />AR Try-On
            </Nav.Link>
            <Nav.Link href="/#about-luxel" onClick={handleAboutClick}>About</Nav.Link>
          </Nav>

          {/* Search Bar */}
          <Form onSubmit={handleSearch} className="d-flex me-lg-2 my-2 my-lg-0 flex-shrink-0">
            <div className="position-relative w-100">
              <Form.Control
                id="header-search"
                type="search"
                placeholder="Search apparel, fashion, shoes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="header-search-input"
              />
              <button
                type="submit"
                aria-label="Search"
                className="btn btn-sm position-absolute end-0 top-50 translate-middle-y pe-2 bg-transparent border-0"
                style={{ color: '#1cc3e3' }}
              >
                <i className="bi bi-search" />
              </button>
            </div>
          </Form>

          {/* User & Cart Actions */}
          <Nav className="align-items-center gap-1 flex-shrink-0">
            {/* Wishlist */}
            {isAuthenticated && (
              <Nav.Link as={Link} to="/account/wishlist" title="Wishlist">
                <i className="bi bi-heart fs-5 text-white" />
              </Nav.Link>
            )}

            {/* Cart */}
            <Nav.Link as={Link} to="/cart" className="position-relative me-2" title="Cart">
              <i className="bi bi-bag fs-5 text-white" />
              {totalQuantity > 0 && (
                <Badge
                  className="cart-badge position-absolute top-0 start-100 translate-middle"
                  pill
                >
                  {totalQuantity > 99 ? '99+' : totalQuantity}
                </Badge>
              )}
            </Nav.Link>

            {/* Account Controls */}
            {isAuthenticated ? (
              <Dropdown align="end">
                <Dropdown.Toggle
                  variant="link"
                  className="text-white text-decoration-none p-0 d-flex align-items-center gap-2"
                  id="user-dropdown"
                >
                  {user?.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt="avatar"
                      style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover', border: '2px solid #ffffff' }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 32, height: 32, borderRadius: '50%',
                        background: '#ffffff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#1cc3e3', fontWeight: 800, fontSize: '0.85rem',
                      }}
                    >
                      {user?.first_name?.[0]?.toUpperCase() || 'U'}
                    </div>
                  )}
                  <span className="d-none d-lg-inline text-white fw-semibold" style={{ fontSize: '0.875rem' }}>
                    {user?.first_name || 'Account'}
                  </span>
                </Dropdown.Toggle>
                <Dropdown.Menu className="shadow border-0 mt-2" style={{ borderRadius: 12, minWidth: 200 }}>
                  <Dropdown.Header style={{ fontSize: '0.78rem', color: '#6b7280' }}>
                    Signed in as <br /><strong className="text-dark">{user?.email}</strong>
                  </Dropdown.Header>
                  <Dropdown.Item as={Link} to="/account/profile">
                    <i className="bi bi-person me-2 text-primary" />Profile
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/orders">
                    <i className="bi bi-bag-check me-2 text-primary" />My Orders
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/wishlist">
                    <i className="bi bi-heart me-2 text-primary" />Wishlist
                  </Dropdown.Item>
                  {user?.role === 'admin' && (
                    <>
                      <Dropdown.Divider />
                      <Dropdown.Item as={Link} to="/admin" className="fw-semibold text-primary">
                        <i className="bi bi-speedometer2 me-2" />Admin Dashboard
                      </Dropdown.Item>
                    </>
                  )}
                  <Dropdown.Divider />
                  <Dropdown.Item onClick={handleLogout} className="text-danger">
                    <i className="bi bi-box-arrow-right me-2" />Logout
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            ) : (
              <div className="d-flex align-items-center gap-2 flex-shrink-0">
                <Nav.Link
                  as={Link}
                  to="/login"
                  className="text-white text-nowrap"
                  style={{ fontSize: '0.85rem', fontWeight: 600 }}
                >
                  Sign In
                </Nav.Link>
                <Link
                  to="/register"
                  className="btn btn-sm px-3 fw-bold shadow-sm text-nowrap"
                  style={{ borderRadius: 999, background: '#ffffff', color: '#1cc3e3', border: 'none' }}
                >
                  Join
                </Link>
              </div>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default Header;
