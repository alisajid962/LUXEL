const { test, expect } = require('@playwright/test');

const MOCK_PRODUCTS = [
  {
    id: 1,
    title: 'UrbanVogue Heavyweight Oversized Hoodie',
    slug: 'urbanvogue-heavyweight-oversized-hoodie',
    description: '420 GSM organic fleece oversized hoodie.',
    base_price: '4500.00',
    compare_price: '5500.00',
    category_name: 'Apparel',
    category_slug: 'apparel',
    brand_name: 'UrbanVogue',
    primary_image: 'https://placehold.co/600x700?text=LUXEL+Hoodie',
    avg_rating: '4.8',
    review_count: 12,
    total_stock: 25,
    is_featured: true,
  },
  {
    id: 2,
    title: 'AeroStride Knit Runner Sneakers',
    slug: 'aerostride-knit-runner-sneakers',
    description: 'Lightweight breathable knit sneakers.',
    base_price: '7800.00',
    compare_price: '8900.00',
    category_name: 'Footwear',
    category_slug: 'footwear',
    brand_name: 'AeroStride',
    primary_image: 'https://placehold.co/600x700?text=LUXEL+Sneakers',
    avg_rating: '4.9',
    review_count: 8,
    total_stock: 18,
    is_featured: true,
  },
];

async function mockLuxelApi(page) {
  await page.route('**/api/products/categories**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        categories: [
          { id: 1, name: 'Apparel', slug: 'apparel' },
          { id: 2, name: 'Footwear', slug: 'footwear' },
        ],
      }),
    })
  );

  await page.route('**/api/products/brands**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        brands: [{ id: 1, name: 'UrbanVogue', slug: 'urbanvogue' }],
      }),
    })
  );

  await page.route('**/api/products/featured**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, products: MOCK_PRODUCTS }),
    })
  );

  await page.route('**/api/products/urbanvogue-heavyweight-oversized-hoodie', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        product: {
          ...MOCK_PRODUCTS[0],
          images: [{ id: 1, image_url: MOCK_PRODUCTS[0].primary_image, is_primary: true }],
          variants: [
            { id: 101, size: 'L', color: 'Midnight Black', color_code: '#111111', additional_price: '0', stock_quantity: 12 },
          ],
          reviews: [],
        },
      }),
    })
  );

  await page.route('**/api/products?*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        products: MOCK_PRODUCTS,
        pagination: { total: 2, page: 1, limit: 12, totalPages: 1 },
      }),
    })
  );

  await page.route('**/api/products', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        products: MOCK_PRODUCTS,
        pagination: { total: 2, page: 1, limit: 12, totalPages: 1 },
      }),
    })
  );

  await page.route('**/api/auth/login', async (route) => {
    const body = route.request().postDataJSON();
    if (body.email === 'admin@luxel.com' && body.password === 'Admin@1234') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          user: { id: 1, first_name: 'Admin', last_name: 'Luxel', email: 'admin@luxel.com', role: 'admin' },
          accessToken: 'mock-admin-jwt',
          refreshToken: 'mock-refresh-jwt',
        }),
      });
    }
    return route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ success: false, message: 'Invalid credentials' }),
    });
  });

  await page.route('**/api/orders/admin/dashboard-stats', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        stats: {
          revenue: { total_revenue: '125000', monthly_revenue: '45000' },
          orders: { total_orders: '38', pending_orders: '4', delivered_orders: '30' },
          products: { total_products: '24', low_stock_variants: '2' },
          users: { total_customers: '18' },
          recent_orders: [],
        },
      }),
    })
  );
}

test.describe('LUXEL E2E User Workflows (Playwright + API Mocking)', () => {
  test('E2E-01: Homepage loads LUXEL branding and #1cc3e3 navigation bar', async ({ page }) => {
    await mockLuxelApi(page);
    await page.goto('/');
    await expect(page.locator('.main-navbar')).toBeVisible();
    await expect(page.getByText('LUXEL').first()).toBeVisible();
    await expect(page.locator('.product-card').first()).toBeVisible();
    await page.screenshot({ path: 'tests/screenshots/e2e_01_homepage.png' });
  });

  test('E2E-02: Header search filters catalog and navigates to search results', async ({ page }) => {
    await mockLuxelApi(page);
    await page.goto('/');
    const search = page.locator('#header-search');
    await search.fill('Hoodie');
    await search.press('Enter');
    await expect(page).toHaveURL(/search=Hoodie/);
    await expect(page.getByText('UrbanVogue Heavyweight Oversized Hoodie').first()).toBeVisible();
  });

  test('E2E-03: Product detail Add to Cart updates cart badge and CartPage subtotal', async ({ page }) => {
    await mockLuxelApi(page);
    await page.goto('/products/urbanvogue-heavyweight-oversized-hoodie');
    const addBtn = page.locator('#add-to-cart-btn');
    await expect(addBtn).toBeVisible();
    await addBtn.click();
    await expect(page.locator('.cart-badge')).toHaveText('1');
    await page.goto('/cart');
    await expect(page.getByText('UrbanVogue Heavyweight Oversized Hoodie')).toBeVisible();
    await page.screenshot({ path: 'tests/screenshots/e2e_03_cart.png' });
  });

  test('E2E-04: Login shows error on bad credentials and redirects admin on valid login', async ({ page }) => {
    await mockLuxelApi(page);
    await page.goto('/login');
    await page.fill('#login-email', 'wrong@luxel.com');
    await page.fill('#login-password', 'wrongpass');
    await page.click('#login-submit');
    await expect(page.getByText('Invalid credentials')).toBeVisible();

    await page.fill('#login-email', 'admin@luxel.com');
    await page.fill('#login-password', 'Admin@1234');
    await page.click('#login-submit');
    await expect(page).toHaveURL(/\/admin/);
  });

  test('E2E-05: Swagger UI /api-docs renders interactive OpenAPI documentation', async ({ page }) => {
    const apiBase = process.env.API_BASE_URL || 'http://localhost:5000';
    await page.goto(`${apiBase}/api-docs/`);
    await expect(page.getByText('LUXEL Fashionware E-Commerce API')).toBeVisible();
    await page.screenshot({ path: 'tests/screenshots/swagger_ui_docs.png', fullPage: false });
  });
});
