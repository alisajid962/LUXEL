const db = require('../config/db');
const { getCache, setCache, delCache } = require('../config/redis');

const CART_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const cartCacheKey = (userId) => `cart:${userId}`;

// ─── Get or Create Cart ───────────────────────────────────────────────────────
const getOrCreateCart = async (userId) => {
  let cart = await db.query('SELECT id FROM carts WHERE user_id = $1', [userId]);
  if (cart.rows.length === 0) {
    cart = await db.query(
      'INSERT INTO carts (user_id) VALUES ($1) RETURNING id',
      [userId]
    );
  }
  return cart.rows[0].id;
};

// ─── Get Cart ─────────────────────────────────────────────────────────────────
const getCart = async (req, res, next) => {
  try {
    const cacheKey = cartCacheKey(req.user.id);
    const cachedCart = await getCache(cacheKey);
    if (cachedCart) {
      res.setHeader('X-Cache', 'HIT');
      return res.json(cachedCart);
    }

    const cartId = await getOrCreateCart(req.user.id);

    const result = await db.query(
      `SELECT 
        ci.id AS cart_item_id,
        ci.quantity,
        pv.id AS variant_id,
        pv.size,
        pv.color,
        pv.color_code,
        pv.additional_price,
        pv.stock_quantity,
        p.id AS product_id,
        p.title,
        p.slug,
        p.base_price,
        p.compare_price,
        pi.image_url AS primary_image,
        b.name AS brand_name,
        (p.base_price + pv.additional_price) * ci.quantity AS line_total
       FROM cart_items ci
       JOIN product_variants pv ON pv.id = ci.variant_id
       JOIN products p ON p.id = pv.product_id
       LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = true
       LEFT JOIN brands b ON b.id = p.brand_id
       WHERE ci.cart_id = $1
       ORDER BY ci.created_at DESC`,
      [cartId]
    );

    const items = result.rows;
    const subtotal = items.reduce((sum, item) => sum + parseFloat(item.line_total), 0);
    const total_qty = items.reduce((sum, item) => sum + item.quantity, 0);

    const payload = {
      success: true,
      cart: {
        id: cartId,
        items,
        subtotal: subtotal.toFixed(2),
        total_quantity: total_qty,
      },
    };
    await setCache(cacheKey, payload, CART_TTL_SECONDS);
    res.setHeader('X-Cache', 'MISS');
    res.json(payload);
  } catch (err) {
    next(err);
  }
};

// ─── Add Item to Cart ─────────────────────────────────────────────────────────
const addToCart = async (req, res, next) => {
  try {
    const { variant_id, quantity = 1 } = req.body;

    if (!variant_id) {
      return res.status(400).json({ success: false, message: 'variant_id is required' });
    }
    if (quantity < 1) {
      return res.status(400).json({ success: false, message: 'Quantity must be at least 1' });
    }

    // Check stock
    const variant = await db.query(
      'SELECT id, stock_quantity FROM product_variants WHERE id = $1',
      [variant_id]
    );
    if (variant.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Variant not found' });
    }
    if (variant.rows[0].stock_quantity < quantity) {
      return res.status(400).json({ success: false, message: 'Insufficient stock' });
    }

    const cartId = await getOrCreateCart(req.user.id);

    // Check if item already in cart
    const existing = await db.query(
      'SELECT id, quantity FROM cart_items WHERE cart_id = $1 AND variant_id = $2',
      [cartId, variant_id]
    );

    let cartItemId;
    if (existing.rows.length > 0) {
      const newQty = existing.rows[0].quantity + quantity;
      if (newQty > variant.rows[0].stock_quantity) {
        return res.status(400).json({ success: false, message: 'Insufficient stock' });
      }
      await db.query(
        'UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE id = $2',
        [newQty, existing.rows[0].id]
      );
      cartItemId = existing.rows[0].id;
    } else {
      const inserted = await db.query(
        'INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES ($1, $2, $3) RETURNING id',
        [cartId, variant_id, quantity]
      );
      cartItemId = inserted.rows[0].id;
    }

    await delCache(cartCacheKey(req.user.id));
    res.json({ success: true, message: 'Item added to cart', cart_item_id: cartItemId });
  } catch (err) {
    next(err);
  }
};

// ─── Update Cart Item Quantity ────────────────────────────────────────────────
const updateCartItem = async (req, res, next) => {
  try {
    const { item_id } = req.params;
    const { quantity } = req.body;

    if (!quantity || quantity < 1) {
      return res.status(400).json({ success: false, message: 'Quantity must be at least 1' });
    }

    const cartId = await getOrCreateCart(req.user.id);

    const itemResult = await db.query(
      `SELECT ci.id, pv.stock_quantity 
       FROM cart_items ci
       JOIN product_variants pv ON pv.id = ci.variant_id
       WHERE (ci.id::text = $1 OR ci.variant_id::text = $1) AND ci.cart_id = $2`,
      [item_id, cartId]
    );

    if (itemResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Cart item not found' });
    }

    if (quantity > itemResult.rows[0].stock_quantity) {
      return res.status(400).json({ success: false, message: 'Insufficient stock' });
    }

    await db.query(
      'UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE id = $2',
      [quantity, itemResult.rows[0].id]
    );

    await delCache(cartCacheKey(req.user.id));
    res.json({ success: true, message: 'Cart updated' });
  } catch (err) {
    next(err);
  }
};

// ─── Remove Item from Cart ────────────────────────────────────────────────────
const removeFromCart = async (req, res, next) => {
  try {
    const { item_id } = req.params;
    const cartId = await getOrCreateCart(req.user.id);

    const result = await db.query(
      'DELETE FROM cart_items WHERE (id::text = $1 OR variant_id::text = $1) AND cart_id = $2 RETURNING id',
      [item_id, cartId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Cart item not found' });
    }

    await delCache(cartCacheKey(req.user.id));
    res.json({ success: true, message: 'Item removed from cart' });
  } catch (err) {
    next(err);
  }
};

// ─── Clear Cart ───────────────────────────────────────────────────────────────
const clearCart = async (req, res, next) => {
  try {
    const cartId = await getOrCreateCart(req.user.id);
    await db.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId]);
    await delCache(cartCacheKey(req.user.id));
    res.json({ success: true, message: 'Cart cleared' });
  } catch (err) {
    next(err);
  }
};

// ─── Wishlist ─────────────────────────────────────────────────────────────────
const getWishlist = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT w.id, w.created_at,
              p.id AS product_id, p.title, p.slug, p.base_price, p.compare_price,
              pi.image_url AS primary_image, b.name AS brand_name
       FROM wishlists w
       JOIN products p ON p.id = w.product_id
       LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = true
       LEFT JOIN brands b ON b.id = p.brand_id
       WHERE w.user_id = $1
       ORDER BY w.created_at DESC`,
      [req.user.id]
    );
    res.json({ success: true, wishlist: result.rows });
  } catch (err) {
    next(err);
  }
};

const addToWishlist = async (req, res, next) => {
  try {
    const { product_id } = req.body;
    if (!product_id) {
      return res.status(400).json({ success: false, message: 'product_id required' });
    }
    await db.query(
      'INSERT INTO wishlists (user_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.user.id, product_id]
    );
    res.json({ success: true, message: 'Added to wishlist' });
  } catch (err) {
    next(err);
  }
};

const removeFromWishlist = async (req, res, next) => {
  try {
    const { product_id } = req.params;
    await db.query(
      'DELETE FROM wishlists WHERE user_id = $1 AND product_id = $2',
      [req.user.id, product_id]
    );
    res.json({ success: true, message: 'Removed from wishlist' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
  getWishlist,
  addToWishlist,
  removeFromWishlist,
};
