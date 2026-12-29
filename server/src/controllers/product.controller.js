const db = require('../config/db');
const cloudinary = require('../config/cloudinary');
const { delCache, delCacheByPattern } = require('../config/redis');

const invalidateCatalogCache = async () => {
  await Promise.all([
    delCacheByPattern('product:*'),
    delCache('categories:list', 'brands:list'),
  ]);
};

// Helper to auto-generate URL-friendly slugs
const generateSlug = (text) => {
  return (text || '')
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[\s\W-]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

// ─── List Products (with filters, pagination, search) ─────────────────────────
const getProducts = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 12,
      category,
      brand,
      gender,
      min_price,
      max_price,
      search,
      featured,
      sort = 'created_at_desc',
    } = req.query;

    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = ['p.is_active = true'];
    const params = [];

    if (category) {
      params.push(category);
      conditions.push(`c.slug = $${params.length}`);
    }
    if (brand) {
      params.push(brand);
      conditions.push(`b.slug = $${params.length}`);
    }
    if (gender) {
      params.push(gender);
      conditions.push(`p.gender = $${params.length}`);
    }
    if (min_price) {
      params.push(parseFloat(min_price));
      conditions.push(`p.base_price >= $${params.length}`);
    }
    if (max_price) {
      params.push(parseFloat(max_price));
      conditions.push(`p.base_price <= $${params.length}`);
    }
    if (featured === 'true') {
      conditions.push('p.is_featured = true');
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(p.title ILIKE $${params.length} OR p.description ILIKE $${params.length})`);
    }

    const sortMap = {
      price_asc: 'p.base_price ASC',
      price_desc: 'p.base_price DESC',
      created_at_desc: 'p.created_at DESC',
      created_at_asc: 'p.created_at ASC',
      name_asc: 'p.title ASC',
    };
    const orderBy = sortMap[sort] || 'p.created_at DESC';
    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    params.push(parseInt(limit));
    params.push(offset);

    const queryText = `
      SELECT 
        p.id, p.title, p.slug, p.description, p.base_price, p.compare_price, p.gender,
        p.brand_id, p.category_id, p.is_featured, p.is_active, p.created_at,
        b.name AS brand_name, b.slug AS brand_slug,
        c.name AS category_name, c.slug AS category_slug,
        pi.image_url AS primary_image,
        COALESCE(AVG(r.rating), 0)::NUMERIC(3,1) AS avg_rating,
        COUNT(DISTINCT r.id) AS review_count,
        COALESCE(SUM(pv.stock_quantity), 0)::int AS total_stock
      FROM products p
      LEFT JOIN brands b ON b.id = p.brand_id
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = true
      LEFT JOIN reviews r ON r.product_id = p.id AND r.is_approved = true
      LEFT JOIN product_variants pv ON pv.product_id = p.id
      ${where}
      GROUP BY p.id, b.name, b.slug, c.name, c.slug, pi.image_url
      ORDER BY ${orderBy}
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `;

    const countParams = params.slice(0, params.length - 2);
    const countQuery = `
      SELECT COUNT(DISTINCT p.id) AS total
      FROM products p
      LEFT JOIN brands b ON b.id = p.brand_id
      LEFT JOIN categories c ON c.id = p.category_id
      ${where}
    `;

    const [productsResult, countResult] = await Promise.all([
      db.query(queryText, params),
      db.query(countQuery, countParams),
    ]);

    const total = parseInt(countResult.rows[0]?.total || 0);

    res.json({
      success: true,
      products: productsResult.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(total / parseInt(limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── Get Single Product by Slug ───────────────────────────────────────────────
const getProductBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;

    const productResult = await db.query(
      `SELECT 
        p.*, 
        b.name AS brand_name, b.slug AS brand_slug, b.logo_url AS brand_logo,
        c.name AS category_name, c.slug AS category_slug,
        COALESCE(AVG(r.rating), 0)::NUMERIC(3,1) AS avg_rating,
        COUNT(DISTINCT r.id) AS review_count
       FROM products p
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN reviews r ON r.product_id = p.id AND r.is_approved = true
       WHERE p.slug = $1 AND p.is_active = true
       GROUP BY p.id, b.name, b.slug, b.logo_url, c.name, c.slug`,
      [slug]
    );

    if (productResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    const product = productResult.rows[0];

    const [imagesResult, variantsResult, reviewsResult] = await Promise.all([
      db.query(
        'SELECT * FROM product_images WHERE product_id = $1 ORDER BY display_order, is_primary DESC',
        [product.id]
      ),
      db.query(
        'SELECT * FROM product_variants WHERE product_id = $1 ORDER BY size, color',
        [product.id]
      ),
      db.query(
        `SELECT r.*, u.first_name, u.last_name, u.avatar_url
         FROM reviews r JOIN users u ON u.id = r.user_id
         WHERE r.product_id = $1 AND r.is_approved = true
         ORDER BY r.created_at DESC LIMIT 10`,
        [product.id]
      ),
    ]);

    product.images = imagesResult.rows;
    product.variants = variantsResult.rows;
    product.reviews = reviewsResult.rows;

    await invalidateCatalogCache();
    res.json({ success: true, product });
  } catch (err) {
    next(err);
  }
};

// ─── Create Product (Admin - Category First) ───────────────────────────────────
const createProduct = async (req, res, next) => {
  try {
    let {
      title, slug, description, base_price, compare_price,
      brand_id, category_id, gender, is_featured,
      image_url, variants,
    } = req.body;

    if (!title || !description || !base_price || !category_id) {
      return res.status(400).json({
        success: false,
        message: 'title, description, base_price, and category_id are required'
      });
    }

    // Verify category exists
    const catCheck = await db.query('SELECT id, name FROM categories WHERE id = $1', [category_id]);
    if (catCheck.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Selected category does not exist' });
    }

    if (!slug) {
      slug = generateSlug(title);
    }

    // Check slug uniqueness, append timestamp if duplicate
    const existing = await db.query('SELECT id FROM products WHERE slug = $1', [slug]);
    if (existing.rows.length > 0) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const result = await db.query(
      `INSERT INTO products (title, slug, description, base_price, compare_price, brand_id, category_id, gender, is_featured)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [title, slug, description, base_price, compare_price || null, brand_id || null, category_id, gender || 'unisex', is_featured || false]
    );

    const product = result.rows[0];

    // Insert primary image if provided
    if (image_url) {
      await db.query(
        `INSERT INTO product_images (product_id, image_url, alt_text, display_order, is_primary)
         VALUES ($1, $2, $3, 0, true)`,
        [product.id, image_url, title]
      );
    }

    // Insert variants if provided, or default variant
    if (Array.isArray(variants) && variants.length > 0) {
      for (const v of variants) {
        if (v.size && v.color) {
          const sku = v.sku || `${slug.toUpperCase().slice(0, 8)}-${v.size}-${v.color.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
          await db.query(
            `INSERT INTO product_variants (product_id, sku, size, color, color_code, additional_price, stock_quantity)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT (sku) DO NOTHING`,
            [product.id, sku, v.size, v.color, v.color_code || '#000000', v.additional_price || 0, v.stock_quantity || 10]
          );
        }
      }
    } else {
      // Default variant so product is immediately in stock
      const defaultSku = `${slug.toUpperCase().slice(0, 8)}-STD-${Math.floor(100 + Math.random() * 900)}`;
      await db.query(
        `INSERT INTO product_variants (product_id, sku, size, color, color_code, additional_price, stock_quantity)
         VALUES ($1, $2, 'Standard', 'Default', '#000000', 0, 20)
         ON CONFLICT (sku) DO NOTHING`,
        [product.id, defaultSku]
      );
    }

    await invalidateCatalogCache();
    res.status(201).json({ success: true, product });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'Product slug already exists' });
    }
    next(err);
  }
};

// ─── Update Product (Admin) ───────────────────────────────────────────────────
const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const fields = ['title', 'slug', 'description', 'base_price', 'compare_price', 'brand_id', 'category_id', 'gender', 'is_featured', 'is_active'];
    const updates = [];
    const params = [];

    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        params.push(req.body[f] === '' ? null : req.body[f]);
        updates.push(`${f} = $${params.length}`);
      }
    });

    if (updates.length === 0 && !req.body.image_url) {
      return res.status(400).json({ success: false, message: 'No fields to update' });
    }

    let product;
    if (updates.length > 0) {
      params.push(new Date(), id);
      updates.push(`updated_at = $${params.length - 1}`);

      const result = await db.query(
        `UPDATE products SET ${updates.join(', ')} WHERE id = $${params.length} RETURNING *`,
        params
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Product not found' });
      }
      product = result.rows[0];
    } else {
      const existing = await db.query('SELECT * FROM products WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Product not found' });
      }
      product = existing.rows[0];
    }

    // Update or insert primary image if image_url is provided
    if (req.body.image_url) {
      const imgCheck = await db.query(
        'SELECT id FROM product_images WHERE product_id = $1 AND is_primary = true',
        [id]
      );
      if (imgCheck.rows.length > 0) {
        await db.query(
          'UPDATE product_images SET image_url = $1, alt_text = $2 WHERE id = $3',
          [req.body.image_url, product.title, imgCheck.rows[0].id]
        );
      } else {
        await db.query(
          `INSERT INTO product_images (product_id, image_url, alt_text, display_order, is_primary)
           VALUES ($1, $2, $3, 0, true)`,
          [id, req.body.image_url, product.title]
        );
      }
    }

    await invalidateCatalogCache();
    res.json({ success: true, product });
  } catch (err) {
    next(err);
  }
};

// ─── Delete Product (Admin) ───────────────────────────────────────────────────
const deleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    await db.query('UPDATE products SET is_active = false WHERE id = $1', [id]);
    await invalidateCatalogCache();
    res.json({ success: true, message: 'Product deactivated' });
  } catch (err) {
    next(err);
  }
};

// ─── Get Featured Products ────────────────────────────────────────────────────
const getFeaturedProducts = async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT p.id, p.title, p.slug, p.base_price, p.compare_price, p.gender,
              b.name AS brand_name, c.name AS category_name,
              pi.image_url AS primary_image,
              COALESCE(AVG(r.rating), 0)::NUMERIC(3,1) AS avg_rating,
              COUNT(DISTINCT r.id) AS review_count
       FROM products p
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_primary = true
       LEFT JOIN reviews r ON r.product_id = p.id AND r.is_approved = true
       WHERE p.is_active = true AND p.is_featured = true
       GROUP BY p.id, b.name, c.name, pi.image_url
       ORDER BY p.created_at DESC
       LIMIT 8`
    );
    res.json({ success: true, products: result.rows });
  } catch (err) {
    next(err);
  }
};

// ─── Get Categories (with product count) ───────────────────────────────────────
const getCategories = async (req, res, next) => {
  try {
    const result = await db.query(`
      SELECT c.*, COUNT(p.id)::int AS product_count
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id AND p.is_active = true
      WHERE c.is_active = true
      GROUP BY c.id
      ORDER BY c.name
    `);
    res.json({ success: true, categories: result.rows });
  } catch (err) {
    next(err);
  }
};

// ─── Create Category (Admin) ───────────────────────────────────────────────────
const createCategory = async (req, res, next) => {
  try {
    let { name, slug, description, image_url, parent_id } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required' });
    }

    if (!slug || !slug.trim()) {
      slug = generateSlug(name);
    } else {
      slug = generateSlug(slug);
    }

    // Check slug uniqueness
    const existing = await db.query('SELECT id FROM categories WHERE slug = $1', [slug]);
    if (existing.rows.length > 0) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const result = await db.query(
      `INSERT INTO categories (name, slug, description, image_url, parent_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name.trim(), slug, description || null, image_url || null, parent_id || null]
    );

    await delCache('categories:list');
    res.status(201).json({ success: true, category: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// ─── Update Category (Admin) ───────────────────────────────────────────────────
const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, slug, description, image_url, is_active } = req.body;
    const result = await db.query(
      `UPDATE categories 
       SET name = COALESCE($1, name),
           slug = COALESCE($2, slug),
           description = COALESCE($3, description),
           image_url = COALESCE($4, image_url),
           is_active = COALESCE($5, is_active),
           updated_at = NOW()
       WHERE id = $6 RETURNING *`,
      [name, slug ? generateSlug(slug) : null, description, image_url, is_active, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }
    await invalidateCatalogCache();
    res.json({ success: true, category: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// ─── Delete / Deactivate Category (Admin) ───────────────────────────────────────
const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    await db.query('UPDATE categories SET is_active = false WHERE id = $1', [id]);
    await invalidateCatalogCache();
    res.json({ success: true, message: 'Category deactivated' });
  } catch (err) {
    next(err);
  }
};

// ─── Create Brand (Admin) ───────────────────────────────────────────────────────
const createBrand = async (req, res, next) => {
  try {
    let { name, slug, description, logo_url, website } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Brand name is required' });
    }

    if (!slug || !slug.trim()) {
      slug = generateSlug(name);
    } else {
      slug = generateSlug(slug);
    }

    const existing = await db.query('SELECT id FROM brands WHERE slug = $1', [slug]);
    if (existing.rows.length > 0) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const result = await db.query(
      `INSERT INTO brands (name, slug, description, logo_url, website)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name.trim(), slug, description || null, logo_url || null, website || null]
    );

    await delCache('brands:list');
    res.status(201).json({ success: true, brand: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// ─── Get Brands ───────────────────────────────────────────────────────────────
const getBrands = async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT * FROM brands WHERE is_active = true ORDER BY name'
    );
    res.json({ success: true, brands: result.rows });
  } catch (err) {
    next(err);
  }
};

// ─── Add Review ───────────────────────────────────────────────────────────────
const addReview = async (req, res, next) => {
  try {
    const { product_id } = req.params;
    const { rating, title, comment } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be 1-5' });
    }

    // Check for existing review
    const existing = await db.query(
      'SELECT id FROM reviews WHERE product_id = $1 AND user_id = $2',
      [product_id, req.user.id]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'You already reviewed this product' });
    }

    // Check if verified purchase
    const purchase = await db.query(
      `SELECT oi.id FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN product_variants pv ON pv.id = oi.variant_id
       WHERE pv.product_id = $1 AND o.user_id = $2 AND o.status = 'delivered'
       LIMIT 1`,
      [product_id, req.user.id]
    );

    const result = await db.query(
      `INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [product_id, req.user.id, rating, title || null, comment || null, purchase.rows.length > 0]
    );

    await delCacheByPattern('product:*');
    res.status(201).json({ success: true, review: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

// ─── Safe Image CORS Proxy (for client-side AR Canvas & bg-removal) ──────────
const proxyProductImage = async (req, res, next) => {
  try {
    const rawUrl = req.query.url;
    if (!rawUrl || typeof rawUrl !== 'string') {
      return res.status(400).json({ success: false, message: 'Missing url query parameter' });
    }
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).json({ success: false, message: 'Invalid image URL' });
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(400).json({ success: false, message: 'Unsupported protocol' });
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.')
    ) {
      return res.status(403).json({ success: false, message: 'Blocked host' });
    }

    const upstream = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'LUXEL-AR-Studio/1.0' },
    });
    if (!upstream.ok) {
      return res.status(502).json({ success: false, message: `Upstream error (${upstream.status})` });
    }
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    if (!contentType.startsWith('image/')) {
      return res.status(415).json({ success: false, message: 'Target is not an image' });
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(buffer);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProducts,
  getProductBySlug,
  createProduct,
  updateProduct,
  deleteProduct,
  getFeaturedProducts,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getBrands,
  createBrand,
  addReview,
  proxyProductImage,
};
