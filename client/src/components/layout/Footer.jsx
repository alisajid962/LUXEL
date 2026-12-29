import React from 'react';
import { Container, Row, Col } from 'react-bootstrap';
import { Link } from 'react-router-dom';

const Footer = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="main-footer pt-5 pb-4 mt-auto">
      <Container>
        <Row className="g-4 mb-4">
          {/* Brand Column */}
          <Col lg={4} md={6}>
            <div className="footer-brand mb-3 d-flex align-items-center gap-2">
              <span style={{ color: '#1cc3e3', fontWeight: 900, letterSpacing: '0.12em', fontSize: '1.5rem' }}>
                LUXEL
              </span>
              <span style={{ fontSize: '0.72rem', color: '#9ca3af', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
                FASHIONWARE
              </span>
            </div>
            <p style={{ fontSize: '0.875rem', lineHeight: 1.7, maxWidth: 320, color: '#9ca3af' }}>
              Your destination for complete contemporary fashionware. We craft and curate premium apparel, luxury streetwear, relaxed tailoring, and iconic footwear.
            </p>
            <div className="d-flex gap-2 mt-3">
              {[
                { icon: 'bi-instagram', href: '#' },
                { icon: 'bi-facebook', href: '#' },
                { icon: 'bi-twitter-x', href: '#' },
                { icon: 'bi-tiktok', href: '#' },
              ].map(({ icon, href }) => (
                <a
                  key={icon}
                  href={href}
                  aria-label={icon}
                  style={{
                    width: 36, height: 36,
                    background: 'rgba(255,255,255,0.08)',
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    transition: 'all 0.2s ease',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = '#1cc3e3'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; }}
                >
                  <i className={`bi ${icon}`} />
                </a>
              ))}
            </div>
          </Col>

          {/* Collections */}
          <Col lg={2} md={6} sm={6}>
            <h6 className="text-white fw-bold mb-3" style={{ fontSize: '0.85rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              Fashionware
            </h6>
            <ul className="list-unstyled mb-0" style={{ lineHeight: 2.3 }}>
              {[
                ['All Collections', '/products'],
                ['AR Try-On Studio', '/try-on'],
                ['Apparel & Tops', '/products?category=apparel'],
                ['Footwear & Shoes', '/products?category=footwear'],
                ['New Arrivals', '/products?sort=created_at_desc'],
              ].map(([label, to]) => (
                <li key={label}><Link to={to} style={{ fontSize: '0.875rem' }}>{label}</Link></li>
              ))}
            </ul>
          </Col>

          {/* About & Store */}
          <Col lg={3} md={6} sm={6}>
            <h6 className="text-white fw-bold mb-3" style={{ fontSize: '0.85rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              About LUXEL
            </h6>
            <ul className="list-unstyled mb-0" style={{ lineHeight: 2.3 }}>
              {[
                ['About Our Store', '/#about-luxel'],
                ['Quality Guarantee', '/#about-luxel'],
                ['Track Orders', '/account/orders'],
                ['Customer Support', 'mailto:support@luxel.pk'],
                ['Returns & Exchanges', '/account/orders'],
              ].map(([label, to]) => (
                <li key={label}>
                  {to.startsWith('#') || to.startsWith('/#') ? (
                    <a href={to} style={{ fontSize: '0.875rem' }}>{label}</a>
                  ) : to.startsWith('mailto:') ? (
                    <a href={to} style={{ fontSize: '0.875rem' }}>{label}</a>
                  ) : (
                    <Link to={to} style={{ fontSize: '0.875rem' }}>{label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </Col>

          {/* Contact */}
          <Col lg={3} md={6} sm={6}>
            <h6 className="text-white fw-bold mb-3" style={{ fontSize: '0.85rem', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              Store Contact
            </h6>
            <ul className="list-unstyled mb-0" style={{ lineHeight: 2.4, color: '#9ca3af' }}>
              <li style={{ fontSize: '0.875rem' }}>
                <i className="bi bi-geo-alt me-2 text-primary" />Sahiwal, Pakistan
              </li>
              <li style={{ fontSize: '0.875rem' }}>
                <i className="bi bi-envelope me-2 text-primary" />
                <a href="mailto:support@luxel.pk" className="text-white">support@luxel.pk</a>
              </li>
              <li style={{ fontSize: '0.875rem' }}>
                <i className="bi bi-telephone me-2 text-primary" />+92 300 1234567
              </li>
              <li style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                Mon – Sat: 9:00 AM – 9:00 PM PKT
              </li>
            </ul>
          </Col>
        </Row>

        <hr style={{ borderColor: 'rgba(255,255,255,0.1)', margin: '1.5rem 0 1.2rem' }} />

        {/* Bottom Bar */}
        <div className="d-flex flex-column flex-md-row align-items-center justify-content-between gap-3">
          <p className="mb-0 text-muted" style={{ fontSize: '0.82rem' }}>
            © {year} <strong>LUXEL Store</strong>. All rights reserved. Contemporary Fashionware.
          </p>
          <div className="d-flex align-items-center gap-2">
            {['COD Available', 'Debit / Credit Cards', 'Fast Dispatch'].map((text) => (
              <span
                key={text}
                className="badge bg-dark border border-secondary text-secondary"
                style={{ fontSize: '0.72rem', padding: '5px 10px' }}
              >
                {text}
              </span>
            ))}
          </div>
        </div>
      </Container>
    </footer>
  );
};

export default Footer;
