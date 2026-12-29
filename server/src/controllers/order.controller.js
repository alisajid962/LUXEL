const db = require('../config/db');
const crypto = require('crypto');

// ─── Generate Order Number ────────────────────────────────────────────────────
const generateOrderNumber = () => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${timestamp}-${random}`;
};

// ─── Place Order ──────────────────────────────────────────────────────────────
const placeOrder = async (req, res, next) => {
  const client = await require('../config/db').pool.connect();
  try {
    await client.query('BEGIN');

    const {
      shipping_address,
      billing_address,
      payment_method,
      coupon_code,
      items: bodyItems,
    } = req.body;

    if (!shipping_address || !payment_method) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Shipping address and payment method are required' });
    }

    // Get user's DB cart
    const cartResult = await client.query(
      'SELECT id FROM carts WHERE user_id = $1',
      [req.user.id]
    );
    const cartId = cartResult.rows[0]?.id || null;

    let items = [];
    if (cartId) {
      const itemsResult = await client.query(
        `SELECT ci.quantity, pv.id AS variant_id, pv.stock_quantity,
                pv.additional_price, p.base_price, p.title, p.id AS product_id,
                pi.image_url AS primary_image, pv.size, pv.color, pv.sku
         FROM cart_items ci
         JOIN product_variants pv ON pv.id = ci.variant_id
         JOIN products p ON p.id = pv.product_id
         LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = true
         WHERE ci.cart_id = $1`,
        [cartId]
      );
      items = itemsResult.rows;
    }

    // Fallback: if DB cart is empty, resolve items passed from client cart
    if (items.length === 0 && Array.isArray(bodyItems) && bodyItems.length > 0) {
      for (const bi of bodyItems) {
        if (!bi.variant_id || !bi.quantity || bi.quantity < 1) continue;
        const vRes = await client.query(
          `SELECT pv.id AS variant_id, pv.stock_quantity, pv.additional_price,
                  pv.size, pv.color, pv.sku,
                  p.base_price, p.title, p.id AS product_id,
                  pi.image_url AS primary_image
           FROM product_variants pv
           JOIN products p ON p.id = pv.product_id
           LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = true
           WHERE pv.id::text = $1 AND p.is_active = true`,
          [String(bi.variant_id)]
        );
        if (vRes.rows.length > 0) {
          items.push({ ...vRes.rows[0], quantity: parseInt(bi.quantity) });
        }
      }
    }

    if (items.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Cart is empty' });
    }

    // Validate stock
    for (const item of items) {
      if (item.quantity > item.stock_quantity) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${item.title} (${item.size}/${item.color})`,
        });
      }
    }

    // Calculate totals
    let subtotal = items.reduce(
      (sum, item) => sum + (parseFloat(item.base_price) + parseFloat(item.additional_price)) * item.quantity,
      0
    );
    const shipping_fee = subtotal >= 2000 ? 0 : 150; // Free shipping over PKR 2000
    let discount_amount = 0;
    let appliedCouponId = null;

    // Apply coupon
    if (coupon_code) {
      const couponResult = await client.query(
        `SELECT * FROM coupons 
         WHERE code = $1 AND is_active = true 
         AND (expires_at IS NULL OR expires_at > NOW())
         AND (usage_limit IS NULL OR used_count < usage_limit)`,
        [coupon_code.toUpperCase()]
      );
      if (couponResult.rows.length > 0) {
        const coupon = couponResult.rows[0];
        if (subtotal >= parseFloat(coupon.min_order_value)) {
          appliedCouponId = coupon.id;
          if (coupon.discount_type === 'percentage') {
            discount_amount = (subtotal * parseFloat(coupon.discount_value)) / 100;
            if (coupon.max_discount_value) {
              discount_amount = Math.min(discount_amount, parseFloat(coupon.max_discount_value));
            }
          } else {
            discount_amount = parseFloat(coupon.discount_value);
          }
          discount_amount = Math.min(discount_amount, subtotal);
        }
      }
    }

    const total_amount = Math.max(0, subtotal + shipping_fee - discount_amount);

    // Create order
    const orderResult = await client.query(
      `INSERT INTO orders 
        (order_number, user_id, status, total_amount, discount_amount, shipping_fee, 
         shipping_address_snapshot, billing_address_snapshot, payment_method, payment_status)
       VALUES ($1,$2,'pending',$3,$4,$5,$6,$7,$8,'unpaid')
       RETURNING *`,
      [
        generateOrderNumber(),
        req.user.id,
        total_amount.toFixed(2),
        discount_amount.toFixed(2),
        shipping_fee.toFixed(2),
        JSON.stringify(shipping_address),
        JSON.stringify(billing_address || shipping_address),
        payment_method,
      ]
    );

    const order = orderResult.rows[0];

    // Create order items and deduct stock
    for (const item of items) {
      const unit_price = parseFloat(item.base_price) + parseFloat(item.additional_price);
      const product_snapshot = {
        id: item.product_id,
        title: item.title,
        image: item.primary_image,
        size: item.size,
        color: item.color,
        sku: item.sku,
      };

      await client.query(
        `INSERT INTO order_items (order_id, variant_id, product_snapshot, unit_price, quantity, total_price)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [order.id, item.variant_id, JSON.stringify(product_snapshot), unit_price, item.quantity, (unit_price * item.quantity).toFixed(2)]
      );

      // Deduct stock
      await client.query(
        'UPDATE product_variants SET stock_quantity = stock_quantity - $1 WHERE id = $2',
        [item.quantity, item.variant_id]
      );

      // Log inventory change
      await client.query(
        `INSERT INTO inventory_logs (variant_id, change_type, quantity_changed, new_quantity, reason)
         SELECT $1, 'sale', $2::int, stock_quantity, $3 FROM product_variants WHERE id = $1`,
        [item.variant_id, -Math.abs(parseInt(item.quantity, 10)), `Order ${order.order_number}`]
      );
    }

    // Track user behavior event
    await client.query(
      `INSERT INTO user_behavior_events (user_id, event_type, metadata)
       VALUES ($1, 'purchase', $2)`,
      [req.user.id, JSON.stringify({ order_id: order.id, total: total_amount })]
    );

    // Record coupon usage if applied
    if (appliedCouponId) {
      await client.query(
        'UPDATE coupons SET used_count = used_count + 1 WHERE id = $1',
        [appliedCouponId]
      );
      await client.query(
        'INSERT INTO coupon_usage (coupon_id, user_id, order_id) VALUES ($1, $2, $3)',
        [appliedCouponId, req.user.id, order.id]
      );
    }

    // Clear cart if exists
    if (cartId) {
      await client.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
    }

    // Status history
    await client.query(
      `INSERT INTO order_status_history (order_id, new_status, notes, changed_by)
       VALUES ($1, 'pending', 'Order placed', $2)`,
      [order.id, req.user.id]
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      order: {
        ...order,
        items: items.map((i) => ({
          title: i.title,
          size: i.size,
          color: i.color,
          quantity: i.quantity,
          unit_price: parseFloat(i.base_price) + parseFloat(i.additional_price),
        })),
      },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

// ─── Get User Orders ──────────────────────────────────────────────────────────
const getMyOrders = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const params = [req.user.id];
    let statusFilter = '';
    if (status) {
      params.push(status);
      statusFilter = `AND o.status = $${params.length}`;
    }

    const result = await db.query(
      `SELECT o.*, 
              COUNT(DISTINCT oi.id) AS item_count
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.user_id = $1 ${statusFilter}
       GROUP BY o.id
       ORDER BY o.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, parseInt(limit), offset]
    );

    const countResult = await db.query(
      `SELECT COUNT(*) FROM orders WHERE user_id = $1 ${status ? 'AND status = $2' : ''}`,
      status ? [req.user.id, status] : [req.user.id]
    );

    res.json({
      success: true,
      orders: result.rows,
      pagination: {
        total: parseInt(countResult.rows[0].count),
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(parseInt(countResult.rows[0].count) / parseInt(limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── Get Order by ID ──────────────────────────────────────────────────────────
const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const orderResult = await db.query(
      'SELECT * FROM orders WHERE id = $1 AND (user_id = $2 OR $3 = true)',
      [id, req.user.id, req.user.role === 'admin']
    );

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const order = orderResult.rows[0];

    const [itemsResult, statusHistoryResult] = await Promise.all([
      db.query('SELECT * FROM order_items WHERE order_id = $1', [id]),
      db.query(
        'SELECT * FROM order_status_history WHERE order_id = $1 ORDER BY created_at',
        [id]
      ),
    ]);

    order.items = itemsResult.rows;
    order.status_history = statusHistoryResult.rows;

    res.json({ success: true, order });
  } catch (err) {
    next(err);
  }
};

// ─── Update Order Status (Admin) ──────────────────────────────────────────────
const updateOrderStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const existing = await db.query('SELECT status FROM orders WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const old_status = existing.rows[0].status;

    await db.query(
      'UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2',
      [status, id]
    );

    await db.query(
      `INSERT INTO order_status_history (order_id, old_status, new_status, notes, changed_by)
       VALUES ($1,$2,$3,$4,$5)`,
      [id, old_status, status, notes || null, req.user.id]
    );

    // If payment method is COD and delivered, mark as paid
    if (status === 'delivered') {
      const order = await db.query(
        "SELECT payment_method FROM orders WHERE id = $1",
        [id]
      );
      if (order.rows[0].payment_method === 'cod') {
        await db.query(
          "UPDATE orders SET payment_status = 'paid' WHERE id = $1",
          [id]
        );
      }
    }

    res.json({ success: true, message: `Order status updated to ${status}` });
  } catch (err) {
    next(err);
  }
};

// ─── Admin: Get All Orders ────────────────────────────────────────────────────
const getAllOrders = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, payment_status } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = [];
    const params = [];

    if (status) {
      params.push(status);
      conditions.push(`o.status = $${params.length}`);
    }
    if (payment_status) {
      params.push(payment_status);
      conditions.push(`o.payment_status = $${params.length}`);
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    params.push(parseInt(limit), offset);

    const result = await db.query(
      `SELECT o.*, 
              u.first_name, u.last_name, u.email,
              COUNT(DISTINCT oi.id) AS item_count
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       LEFT JOIN order_items oi ON oi.order_id = o.id
       ${where}
       GROUP BY o.id, u.first_name, u.last_name, u.email
       ORDER BY o.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    const countResult = await db.query(
      `SELECT COUNT(*) FROM orders o ${where}`,
      params.slice(0, params.length - 2)
    );

    res.json({
      success: true,
      orders: result.rows,
      pagination: {
        total: parseInt(countResult.rows[0].count),
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(parseInt(countResult.rows[0].count) / parseInt(limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── Admin: Dashboard Stats ───────────────────────────────────────────────────
const getDashboardStats = async (req, res, next) => {
  try {
    const [revenueResult, ordersResult, productsResult, usersResult, recentOrders] = await Promise.all([
      db.query(`
        SELECT 
          SUM(total_amount) FILTER (WHERE payment_status = 'paid') AS total_revenue,
          SUM(total_amount) FILTER (WHERE payment_status = 'paid' AND created_at >= NOW() - INTERVAL '30 days') AS revenue_30d,
          SUM(total_amount) FILTER (WHERE payment_status = 'paid' AND created_at >= NOW() - INTERVAL '60 days' AND created_at < NOW() - INTERVAL '30 days') AS revenue_prev_30d
        FROM orders`),
      db.query(`
        SELECT 
          COUNT(*) AS total_orders,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') AS orders_30d,
          COUNT(*) FILTER (WHERE status = 'pending') AS pending_orders
        FROM orders`),
      db.query(`
        SELECT 
          COUNT(*) FILTER (WHERE is_active = true) AS active_products,
          COUNT(*) FILTER (WHERE is_featured = true AND is_active = true) AS featured_products
        FROM products`),
      db.query(`
        SELECT 
          COUNT(*) AS total_users,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days') AS new_users_30d
        FROM users WHERE role = 'customer'`),
      db.query(`
        SELECT o.order_number, o.total_amount, o.status, o.payment_status, o.created_at,
               u.first_name, u.last_name
        FROM orders o LEFT JOIN users u ON u.id = o.user_id
        ORDER BY o.created_at DESC LIMIT 5`),
    ]);

    const stats = {
      revenue: revenueResult.rows[0],
      orders: ordersResult.rows[0],
      products: productsResult.rows[0],
      users: usersResult.rows[0],
      recent_orders: recentOrders.rows,
    };

    res.json({ success: true, stats });
  } catch (err) {
    next(err);
  }
};

// ─── Validate Coupon ──────────────────────────────────────────────────────────
const validateCoupon = async (req, res, next) => {
  try {
    const { code, subtotal = 0 } = req.body;
    if (!code || !code.trim()) {
      return res.status(400).json({ success: false, message: 'Coupon code is required' });
    }
    const result = await db.query(
      `SELECT * FROM coupons
       WHERE code = $1 AND is_active = true
         AND (expires_at IS NULL OR expires_at > NOW())
         AND (usage_limit IS NULL OR used_count < usage_limit)`,
      [code.trim().toUpperCase()]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Invalid or expired coupon code' });
    }
    const coupon = result.rows[0];
    if (parseFloat(subtotal) < parseFloat(coupon.min_order_value || 0)) {
      return res.status(400).json({
        success: false,
        message: `Minimum order of PKR ${Number(coupon.min_order_value).toLocaleString()} required for this coupon`,
      });
    }
    let discount = 0;
    if (coupon.discount_type === 'percentage') {
      discount = (parseFloat(subtotal) * parseFloat(coupon.discount_value)) / 100;
      if (coupon.max_discount_value) {
        discount = Math.min(discount, parseFloat(coupon.max_discount_value));
      }
    } else {
      discount = parseFloat(coupon.discount_value);
    }
    discount = Math.min(discount, parseFloat(subtotal));
    res.json({
      success: true,
      code: coupon.code,
      discount_amount: Number(discount.toFixed(2)),
      discount_type: coupon.discount_type,
      discount_value: parseFloat(coupon.discount_value),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  placeOrder,
  validateCoupon,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
  getAllOrders,
  getDashboardStats,
};
