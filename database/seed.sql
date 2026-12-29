-- ==============================================================
-- AI-Powered Fashion & Footwear E-Commerce Platform
-- Database Seed Data
-- ==============================================================

-- ─── 1. Admin Users ────────────────────────────────────────────────────────────
-- Ali Sajid   → password: ali12345678
-- Khan Bhai   → password: Password123!
-- NOTE: The password_hash column MUST store a bcrypt hash, never plain text.

-- Admin 1: Ali Sajid (SP24-BSE-040)
INSERT INTO users (id, first_name, last_name, email, password_hash, role, is_verified, is_active)
VALUES (
    'a0000000-0000-0000-0000-000000000001',
    'Ali',
    'Sajid',
    'alisajid.tech@gmail.com',
    '$2a$12$DaoesuTw6Us7ws6qsmJGLe1Bkr0qgLBvRnEdB4KR8lCY7UTOJ89lK',
    'admin',
    TRUE,
    TRUE
) ON CONFLICT (email) DO NOTHING;

-- Admin 2: Khan Bhai (SP24-BSE-047)
INSERT INTO users (id, first_name, last_name, email, password_hash, role, is_verified, is_active)
VALUES (
    'a0000000-0000-0000-0000-000000000002',
    'Khan',
    'Bhai',
    'khanbhai@gmail.com',
    '$2b$10$wT8B1cR0gHnF/M2fL7rVNuYI7kPnO3X1rP6kL0gBvY6Vl0UjX.2ey',
    'admin',
    TRUE,
    TRUE
) ON CONFLICT (email) DO NOTHING;

-- ─── 2. Sample Categories ──────────────────────────────────────────────────────
INSERT INTO categories (id, name, slug, description)
VALUES
    ('c0000000-0000-0000-0000-000000000001', 'Footwear', 'footwear', 'Athletic, formal, and casual shoes'),
    ('c0000000-0000-0000-0000-000000000002', 'Apparel', 'apparel', 'Men and women fashion clothing'),
    ('c0000000-0000-0000-0000-000000000003', 'Sneakers', 'sneakers', 'Streetwear and running sneakers')
ON CONFLICT (slug) DO NOTHING;

-- ─── 3. Sample Brands ──────────────────────────────────────────────────────────
INSERT INTO brands (id, name, slug, description)
VALUES
    ('b0000000-0000-0000-0000-000000000001', 'AeroStride', 'aerostride', 'Premium footwear and athletic shoes'),
    ('b0000000-0000-0000-0000-000000000002', 'UrbanVogue', 'urbanvogue', 'Contemporary street fashion and apparel')
ON CONFLICT (slug) DO NOTHING;

-- ─── 4. Sample Homepage Banner ─────────────────────────────────────────────────
INSERT INTO banners (title, subtitle, image_url, cta_link, display_order)
VALUES
    ('Step Into the Future', 'Discover our AI-Curated Footwear Collection', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff', '/products?category=footwear', 1);

-- ─── 5. Sample Products ─────────────────────────────────────────────────────────
INSERT INTO products (id, brand_id, category_id, title, slug, description, base_price, compare_price, gender, is_featured, is_active)
VALUES
    ('d0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003', 'AeroStride Velocity X Nitro', 'aerostride-velocity-x-nitro', 'Engineered with responsive nitrogen-infused foam and breathable engineered mesh, the Velocity X Nitro delivers unmatched cushioning and propulsion for high-mileage runs and all-day street style.', 8499.00, 11999.00, 'unisex', TRUE, TRUE),
    ('d0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003', 'AeroStride Pulse Retro 90s', 'aerostride-pulse-retro-90s', 'A nostalgic tribute to 90s streetwear culture with modern comfort. Features chunky silhouette, premium suede overlays, and an impact-absorbing EVA midsole.', 6999.00, 8999.00, 'unisex', TRUE, TRUE),
    ('d0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'UrbanVogue Heavyweight Oversized Hoodie', 'urbanvogue-heavyweight-oversized-hoodie', 'Crafted from 480 GSM organic cotton french terry. Features double-layered hood, dropped shoulders, and ribbed cuffs for the ultimate relaxed luxury streetwear drape.', 4799.00, 5999.00, 'unisex', TRUE, TRUE),
    ('d0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'UrbanVogue Tactical Cargo Pant', 'urbanvogue-tactical-cargo-pant', 'Ripstop water-resistant cotton-nylon blend with 8 functional pockets, adjustable toggle cuffs, and ergonomic knee darts for unrestricted movement.', 3899.00, 4500.00, 'men', TRUE, TRUE),
    ('d0000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'AeroStride CloudWalk Loafers', 'aerostride-cloudwalk-loafers', 'Handcrafted full-grain leather loafers featuring memory foam insoles and anti-slip rubber outsoles. Formal aesthetics with sneaker comfort.', 7200.00, 9000.00, 'men', TRUE, TRUE),
    ('d0000000-0000-0000-0000-000000000006', 'b0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'UrbanVogue Acid-Wash Boxy Tee', 'urbanvogue-acid-wash-boxy-tee', 'Vintage mineral washed 240 GSM combed cotton tee. Ribbed thick collar, reinforced stitching, and boxy streetwear fit.', 2499.00, 3200.00, 'unisex', TRUE, TRUE),
    ('d0000000-0000-0000-0000-000000000007', 'b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000003', 'AeroStride AeroAir High-Top', 'aerostride-aeroair-high-top', 'Iconic basketball silhouette with padded high-cut collar, perforated leather toe box, and air-cushioned unit in the heel.', 9500.00, 13000.00, 'unisex', TRUE, TRUE),
    ('d0000000-0000-0000-0000-000000000008', 'b0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000002', 'UrbanVogue Reflective Windbreaker', 'urbanvogue-reflective-windbreaker', 'Lightweight weather-resistant technical fabric with high-vis reflective piping, storm hood, and packable pocket design.', 6299.00, 7999.00, 'unisex', TRUE, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- ─── 6. Product Images ──────────────────────────────────────────────────────────
INSERT INTO product_images (product_id, image_url, alt_text, display_order, is_primary)
VALUES
    ('d0000000-0000-0000-0000-000000000001', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80', 'AeroStride Velocity X Nitro Red', 0, TRUE),
    ('d0000000-0000-0000-0000-000000000001', 'https://images.unsplash.com/photo-1608231387042-66d1773070a5?auto=format&fit=crop&w=800&q=80', 'AeroStride Velocity X Nitro Side', 1, FALSE),
    ('d0000000-0000-0000-0000-000000000002', 'https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?auto=format&fit=crop&w=800&q=80', 'AeroStride Pulse Retro 90s', 0, TRUE),
    ('d0000000-0000-0000-0000-000000000003', 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=80', 'UrbanVogue Oversized Hoodie Grey', 0, TRUE),
    ('d0000000-0000-0000-0000-000000000004', 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=800&q=80', 'Tactical Cargo Pant', 0, TRUE),
    ('d0000000-0000-0000-0000-000000000005', 'https://images.unsplash.com/photo-1533867617858-e7b97e060509?auto=format&fit=crop&w=800&q=80', 'CloudWalk Loafers Tan', 0, TRUE),
    ('d0000000-0000-0000-0000-000000000006', 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80', 'Acid Wash Boxy Tee', 0, TRUE),
    ('d0000000-0000-0000-0000-000000000007', 'https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111?auto=format&fit=crop&w=800&q=80', 'AeroAir High-Top', 0, TRUE),
    ('d0000000-0000-0000-0000-000000000008', 'https://images.unsplash.com/photo-1548883354-7622d03aca27?auto=format&fit=crop&w=800&q=80', 'Reflective Windbreaker', 0, TRUE)
ON CONFLICT DO NOTHING;

-- ─── 7. Product Variants ────────────────────────────────────────────────────────
INSERT INTO product_variants (product_id, sku, size, color, color_code, stock_quantity)
VALUES
    ('d0000000-0000-0000-0000-000000000001', 'AS-VXN-BLK-41', '41', 'Crimson Red', '#dc2626', 25),
    ('d0000000-0000-0000-0000-000000000001', 'AS-VXN-BLK-42', '42', 'Crimson Red', '#dc2626', 30),
    ('d0000000-0000-0000-0000-000000000001', 'AS-VXN-BLK-43', '43', 'Crimson Red', '#dc2626', 18),
    ('d0000000-0000-0000-0000-000000000002', 'AS-PR9-WHT-41', '41', 'Vintage White', '#f8fafc', 20),
    ('d0000000-0000-0000-0000-000000000002', 'AS-PR9-WHT-42', '42', 'Vintage White', '#f8fafc', 35),
    ('d0000000-0000-0000-0000-000000000003', 'UV-HOH-GRY-M', 'M', 'Heather Grey', '#9ca3af', 25),
    ('d0000000-0000-0000-0000-000000000003', 'UV-HOH-GRY-L', 'L', 'Heather Grey', '#9ca3af', 30),
    ('d0000000-0000-0000-0000-000000000004', 'UV-TCP-BLK-32', '32', 'Matte Black', '#18181b', 22),
    ('d0000000-0000-0000-0000-000000000005', 'AS-CWL-BRN-42', '42', 'Cognac Brown', '#78350f', 20),
    ('d0000000-0000-0000-0000-000000000006', 'UV-AWT-CHAR-L', 'L', 'Washed Charcoal', '#374151', 40),
    ('d0000000-0000-0000-0000-000000000007', 'AS-AAH-BLU-42', '42', 'Royal Blue & White', '#1d4ed8', 28),
    ('d0000000-0000-0000-0000-000000000008', 'UV-RWB-SIL-M', 'M', 'Reflective Silver', '#cbd5e1', 15)
ON CONFLICT (sku) DO NOTHING;

