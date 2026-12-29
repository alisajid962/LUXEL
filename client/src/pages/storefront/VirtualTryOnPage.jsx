import React, { useEffect, useState } from 'react';
import { Alert, Container, Spinner } from 'react-bootstrap';
import { useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import { API } from '../../utils/api';
import ARTryOnModal from '../../components/ARTryOnModal';
import { classifyGarmentSlot } from '../../utils/arPose';

const VirtualTryOnPage = () => {
  const [searchParams] = useSearchParams();
  const initialSlug = searchParams.get('product');

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    axios
      .get(`${API}/products?limit=50`)
      .then((res) => {
        if (res.data?.success) {
          setProducts(res.data.products || []);
        } else {
          setProducts([]);
        }
      })
      .catch(() => {
        setError('Could not load products from server. Make sure the backend server is running.');
      })
      .finally(() => setLoading(false));
  }, []);

  const initialProduct = initialSlug
    ? products.find((p) => p.slug === initialSlug) || products[0] || null
    : products.find((p) => classifyGarmentSlot(p) === 'top') || products[0] || null;

  return (
    <div style={{ background: '#ffffff', minHeight: '85vh', padding: '28px 0 48px', color: '#111827' }}>
      <Container>
        <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
          <div>
            <span
              className="badge mb-2"
              style={{
                background: 'rgba(28, 195, 227, 0.14)',
                color: '#0891b2',
                fontWeight: 700,
                fontSize: '0.72rem',
                letterSpacing: '0.06em',
                padding: '6px 12px',
                borderRadius: 999,
              }}
            >
              LUXEL COMPUTER VISION AR STUDIO
            </span>
            <h2 className="fw-bold mb-1" style={{ color: '#111827' }}>
              Real-Time AR Fitting Studio
            </h2>
            <p className="text-muted mb-0" style={{ fontSize: '0.92rem' }}>
              Live webcam pose tracking &amp; uploaded-photo fitting with automatic transparent garment cutouts.
            </p>
          </div>
          <Link to="/products" className="btn btn-outline-dark" style={{ borderRadius: 999, fontWeight: 600 }}>
            <i className="bi bi-arrow-left me-1" />Back to Catalog
          </Link>
        </div>

        {error && <Alert variant="warning">{error}</Alert>}

        {loading ? (
          <div className="text-center py-5">
            <Spinner animation="border" style={{ color: '#1cc3e3' }} />
            <p className="text-muted mt-3 mb-0">Loading catalog garments for AR Try-On...</p>
          </div>
        ) : (
          <ARTryOnModal
            embedded
            initialProduct={initialProduct}
            products={products}
          />
        )}
      </Container>
    </div>
  );
};

export default VirtualTryOnPage;
