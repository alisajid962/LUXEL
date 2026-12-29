const axios = require('axios');
const db = require('../config/db');
const { getCache, setCache } = require('../config/redis');

const ML_REC_TTL_SECONDS = 3600; // 1 hour

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || '';

// ─── Helper to forward to ML service ─────────────────────────────────────────
const forwardToML = async (path, method = 'GET', data = null) => {
  if (!ML_SERVICE_URL) {
    const err = new Error('ML service URL not configured');
    err.code = 'ECONNREFUSED';
    throw err;
  }
  const response = await axios({
    method,
    url: `${ML_SERVICE_URL}${path}`,
    data,
    timeout: 5000,
  });
  return response.data;
};

// ─── Recommendations (with SQL fallback) ──────────────────────────────────────
const getRecommendations = async (req, res, next) => {
  const { userId } = req.params;
  const { limit = 8, strategy } = req.query;
  const cacheKey = `rec:${userId}:${limit}:${strategy || 'default'}`;

  const cached = await getCache(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    return res.json(cached);
  }

  try {
    const data = await forwardToML(
      `/api/ml/recommendations/user/${userId}?limit=${limit}${strategy ? `&strategy=${strategy}` : ''}`
    );
    const payload = { success: true, ...data };
    await setCache(cacheKey, payload, ML_REC_TTL_SECONDS);
    res.setHeader('X-Cache', 'MISS');
    return res.json(payload);
  } catch {
    try {
      const result = await db.query(
        `SELECT p.id, p.title, p.slug, p.base_price, p.compare_price,
                b.name AS brand_name, c.name AS category_name,
                pi.image_url AS primary_image
         FROM products p
         LEFT JOIN brands b ON b.id = p.brand_id
         LEFT JOIN categories c ON c.id = p.category_id
         LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = true
         WHERE p.is_active = true
         ORDER BY p.is_featured DESC, p.created_at DESC
         LIMIT $1`,
        [parseInt(limit) || 8]
      );
      const payload = { success: true, recommendations: result.rows, source: 'sql-fallback' };
      await setCache(cacheKey, payload, ML_REC_TTL_SECONDS);
      res.setHeader('X-Cache', 'MISS');
      return res.json(payload);
    } catch (dbErr) {
      return res.json({ success: true, recommendations: [] });
    }
  }
};

// ─── Similar Products (with SQL fallback) ────────────────────────────────────
const getSimilarProducts = async (req, res, next) => {
  const { productId } = req.params;
  const { limit = 4 } = req.query;

  try {
    const data = await forwardToML(
      `/api/ml/recommendations/similar/${productId}?limit=${limit}`
    );
    return res.json({ success: true, ...data });
  } catch {
    try {
      const current = await db.query('SELECT category_id, brand_id FROM products WHERE id::text = $1', [productId]);
      const categoryId = current.rows[0]?.category_id || null;
      const result = await db.query(
        `SELECT p.id, p.title, p.slug, p.base_price, p.compare_price,
                b.name AS brand_name, c.name AS category_name,
                pi.image_url AS primary_image
         FROM products p
         LEFT JOIN brands b ON b.id = p.brand_id
         LEFT JOIN categories c ON c.id = p.category_id
         LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = true
         WHERE p.is_active = true AND p.id::text != $1
         ORDER BY (CASE WHEN p.category_id = $2 THEN 0 ELSE 1 END), p.is_featured DESC, p.created_at DESC
         LIMIT $3`,
        [productId, categoryId, parseInt(limit) || 4]
      );
      return res.json({ success: true, similar_products: result.rows, source: 'sql-fallback' });
    } catch {
      return res.json({ success: true, similar_products: [] });
    }
  }
};

// ─── Semantic Search (with SQL fallback) ─────────────────────────────────────
const semanticSearch = async (req, res, next) => {
  const { query, limit = 10 } = req.body;
  if (!query) {
    return res.status(400).json({ success: false, message: 'Query is required' });
  }

  try {
    const data = await forwardToML('/api/ml/search/semantic', 'POST', { query, limit });
    return res.json({ success: true, ...data });
  } catch {
    try {
      const result = await db.query(
        `SELECT p.id, p.title, p.slug, p.base_price, p.compare_price,
                b.name AS brand_name, c.name AS category_name,
                pi.image_url AS primary_image
         FROM products p
         LEFT JOIN brands b ON b.id = p.brand_id
         LEFT JOIN categories c ON c.id = p.category_id
         LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = true
         WHERE p.is_active = true
           AND (p.title ILIKE $1 OR p.description ILIKE $1 OR c.name ILIKE $1 OR b.name ILIKE $1)
         ORDER BY p.is_featured DESC, p.created_at DESC
         LIMIT $2`,
        [`%${query}%`, parseInt(limit) || 10]
      );
      return res.json({ success: true, results: result.rows, source: 'sql-fallback' });
    } catch {
      return res.json({ success: true, results: [] });
    }
  }
};

// ─── Demand Forecast (with SQL fallback) ──────────────────────────────────────
const getDemandForecast = async (req, res, next) => {
  const { product_id, days = 14 } = req.query;

  try {
    const data = await forwardToML(
      `/api/ml/forecasting/demand?product_id=${product_id || ''}&days=${days}`
    );
    return res.json({ success: true, ...data });
  } catch {
    try {
      const hist = await db.query(
        `SELECT COALESCE(COUNT(*), 0)::int AS recent_orders
         FROM orders WHERE created_at >= NOW() - INTERVAL '30 days'`
      );
      const dailyAvg = Math.max(1, Math.round((hist.rows[0]?.recent_orders || 0) / 30));
      const today = new Date();
      const forecast = Array.from({ length: Math.min(parseInt(days) || 14, 30) }, (_, i) => {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        const weekendBoost = d.getDay() === 0 || d.getDay() === 6 ? 1.25 : 1;
        return {
          date: d.toISOString().split('T')[0],
          predicted_demand: Math.max(1, Math.round(dailyAvg * weekendBoost)),
        };
      });
      return res.json({ success: true, forecast, source: 'sql-fallback' });
    } catch {
      return res.json({ success: true, forecast: [] });
    }
  }
};

// ─── Customer Segmentation (with SQL fallback) ────────────────────────────────
const getCustomerSegments = async (req, res, next) => {
  try {
    const data = await forwardToML('/api/ml/segmentation/clusters');
    return res.json({ success: true, ...data });
  } catch {
    try {
      const rfm = await db.query(`
        SELECT 
          u.id,
          COUNT(o.id)::int AS order_count,
          COALESCE(AVG(o.total_amount), 0)::numeric AS avg_order,
          COALESCE(EXTRACT(DAY FROM NOW() - MAX(o.created_at)), 999)::int AS days_since
        FROM users u
        LEFT JOIN orders o ON o.user_id = u.id
        WHERE u.role = 'customer'
        GROUP BY u.id
      `);

      const buckets = {
        Champions: { label: 'Champions', customer_count: 0, total_aov: 0, color: '#1cc3e3', churn_risk: 'LOW', recommended_action: 'Reward & upsell exclusive drops' },
        Loyal: { label: 'Loyal Customers', customer_count: 0, total_aov: 0, color: '#10b981', churn_risk: 'LOW', recommended_action: 'Loyalty perks & early access' },
        New: { label: 'New Customers', customer_count: 0, total_aov: 0, color: '#3b82f6', churn_risk: 'MEDIUM', recommended_action: 'Welcome series & onboarding' },
        AtRisk: { label: 'At Risk', customer_count: 0, total_aov: 0, color: '#f59e0b', churn_risk: 'HIGH', recommended_action: 'Win-back campaign with coupon' },
      };

      for (const row of rfm.rows) {
        const aov = parseFloat(row.avg_order) || 0;
        if (row.order_count >= 3 && row.days_since <= 30) {
          buckets.Champions.customer_count++;
          buckets.Champions.total_aov += aov;
        } else if (row.order_count >= 2) {
          buckets.Loyal.customer_count++;
          buckets.Loyal.total_aov += aov;
        } else if (row.order_count === 1 && row.days_since > 45) {
          buckets.AtRisk.customer_count++;
          buckets.AtRisk.total_aov += aov;
        } else {
          buckets.New.customer_count++;
          buckets.New.total_aov += aov;
        }
      }

      const segments = Object.values(buckets).map((b) => ({
        label: b.label,
        customer_count: b.customer_count,
        avg_order_value: b.customer_count > 0 ? Math.round(b.total_aov / b.customer_count) : 0,
        color: b.color,
        churn_risk: b.churn_risk,
        recommended_action: b.recommended_action,
      }));

      return res.json({ success: true, segments, source: 'sql-fallback' });
    } catch {
      return res.json({ success: true, segments: [] });
    }
  }
};

// ─── Track Behavior Event ─────────────────────────────────────────────────────
const trackEvent = async (req, res, next) => {
  try {
    const { event_type, product_id, metadata } = req.body;

    if (!event_type) {
      return res.status(400).json({ success: false, message: 'event_type required' });
    }

    const validEvents = ['view_product', 'add_to_cart', 'search', 'purchase', 'wishlist'];
    if (!validEvents.includes(event_type)) {
      return res.status(400).json({ success: false, message: 'Invalid event_type' });
    }

    await db.query(
      `INSERT INTO user_behavior_events (user_id, session_id, event_type, product_id, metadata)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        req.user?.id || null,
        req.body.session_id || null,
        event_type,
        product_id || null,
        metadata ? JSON.stringify(metadata) : null,
      ]
    );

    res.json({ success: true, message: 'Event tracked' });
  } catch {
    res.json({ success: true, message: 'Event skipped' });
  }
};

module.exports = {
  getRecommendations,
  getSimilarProducts,
  semanticSearch,
  getDemandForecast,
  getCustomerSegments,
  trackEvent,
};
