const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const { pool } = require('../src/config/db');

const AR_APPAREL_PRODUCTS = [
  {
    title: 'LUXEL Sky Oxford Button-Down Shirt',
    slug: 'luxel-sky-oxford-shirt',
    description:
      'Crisp 100% combed cotton Oxford button-down shirt in sky blue. Tailored contemporary fit with structured collar and clean cuffs—designed for seamless AR Try-On fitting.',
    base_price: 4499.0,
    compare_price: 5600.0,
    gender: 'men',
    is_featured: true,
    image_url: '/ar-assets/luxel-sky-oxford-shirt_cutout.png',
    color: 'Sky Blue',
    color_code: '#93c5fd',
    sizes: ['S', 'M', 'L', 'XL'],
    skuPrefix: 'LXL-OXF-SKY',
  },
  {
    title: 'LUXEL Signature Black Polo Shirt',
    slug: 'luxel-signature-black-polo',
    description:
      'Heavyweight breathable pique cotton polo shirt in matte jet black featuring a ribbed collar, two-button placket, and tailored sleeve profile.',
    base_price: 3299.0,
    compare_price: 4200.0,
    gender: 'unisex',
    is_featured: true,
    image_url: '/ar-assets/luxel-signature-black-polo_cutout.png',
    color: 'Jet Black',
    color_code: '#111827',
    sizes: ['S', 'M', 'L', 'XL'],
    skuPrefix: 'LXL-PLO-BLK',
  },
  {
    title: 'LUXEL Tailored Charcoal Chino Pants',
    slug: 'luxel-tailored-charcoal-chinos',
    description:
      'Slim-tapered stretch cotton twill chino trousers in deep charcoal. Engineered for sharp drape from hip to ankle with full AR Try-On leg calibration.',
    base_price: 4899.0,
    compare_price: 6200.0,
    gender: 'men',
    is_featured: true,
    image_url: '/ar-assets/luxel-tailored-charcoal-chinos_cutout.png',
    color: 'Charcoal',
    color_code: '#374151',
    sizes: ['30', '32', '34', '36'],
    skuPrefix: 'LXL-CHN-CHR',
  },
  {
    title: 'LUXEL Vintage Indigo Denim Jeans',
    slug: 'luxel-vintage-indigo-jeans',
    description:
      'Classic mid-weight 13oz washed indigo denim jeans with straight-tapered cut, contrast stitching, and reinforced belt loops.',
    base_price: 5299.0,
    compare_price: 6800.0,
    gender: 'unisex',
    is_featured: true,
    image_url: '/ar-assets/luxel-vintage-indigo-jeans_cutout.png',
    color: 'Vintage Indigo',
    color_code: '#1d4ed8',
    sizes: ['30', '32', '34', '36'],
    skuPrefix: 'LXL-JNS-IND',
  },
];

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Locate Apparel category
    let catRes = await client.query(
      "SELECT id FROM categories WHERE slug = 'apparel' LIMIT 1"
    );
    if (catRes.rows.length === 0) {
      catRes = await client.query(
        `INSERT INTO categories (name, slug, description, is_active)
         VALUES ('Apparel', 'apparel', 'Shirts, hoodies, pants, and streetwear', true)
         RETURNING id`
      );
    }
    const categoryId = catRes.rows[0].id;

    // Locate UrbanVogue or first brand
    const brandRes = await client.query(
      "SELECT id FROM brands WHERE slug = 'urbanvogue' OR is_active = true ORDER BY slug DESC LIMIT 1"
    );
    const brandId = brandRes.rows[0]?.id || null;

    for (const item of AR_APPAREL_PRODUCTS) {
      const prodRes = await client.query(
        `INSERT INTO products (brand_id, category_id, title, slug, description, base_price, compare_price, gender, is_featured, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true)
         ON CONFLICT (slug) DO UPDATE SET
           title = EXCLUDED.title,
           description = EXCLUDED.description,
           base_price = EXCLUDED.base_price,
           compare_price = EXCLUDED.compare_price,
           is_featured = EXCLUDED.is_featured,
           is_active = true
         RETURNING id`,
        [
          brandId,
          categoryId,
          item.title,
          item.slug,
          item.description,
          item.base_price,
          item.compare_price,
          item.gender,
          item.is_featured,
        ]
      );
      const productId = prodRes.rows[0].id;

      // Replace primary image cleanly
      await client.query('DELETE FROM product_images WHERE product_id = $1 AND is_primary = true', [productId]);
      await client.query(
        `INSERT INTO product_images (product_id, image_url, alt_text, display_order, is_primary)
         VALUES ($1, $2, $3, 0, true)`,
        [productId, item.image_url, item.title]
      );

      // Upsert size variants
      for (const size of item.sizes) {
        const sku = `${item.skuPrefix}-${size}`;
        await client.query(
          `INSERT INTO product_variants (product_id, sku, size, color, color_code, additional_price, stock_quantity)
           VALUES ($1, $2, $3, $4, $5, 0, 25)
           ON CONFLICT (sku) DO UPDATE SET
             stock_quantity = GREATEST(product_variants.stock_quantity, 25)`,
          [productId, sku, size, item.color, item.color_code]
        );
      }

      console.log(`✅ Upserted AR Apparel: ${item.title} (${item.slug})`);
    }

    await client.query('COMMIT');
    console.log('🎉 All AR shirts & pants seeded cleanly.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seed failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
