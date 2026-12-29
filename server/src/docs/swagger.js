const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'LUXEL Fashionware E-Commerce API',
    version: '1.0.0',
    description:
      'REST API documentation for the LUXEL Contemporary Fashionware E-Commerce Platform (COMSATS CSC337 Semester Project). Supports JWT authentication, product catalog filtering, cart management, coupon validation, and order processing.',
  },
  servers: [
    { url: 'http://localhost:5000', description: 'Local Development Server' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation error' },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', example: 'admin@luxel.com' },
          password: { type: 'string', example: 'Admin@1234' },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['first_name', 'last_name', 'email', 'password'],
        properties: {
          first_name: { type: 'string', example: 'Ali' },
          last_name: { type: 'string', example: 'Sajid' },
          email: { type: 'string', format: 'email', example: 'ali@luxel.com' },
          password: { type: 'string', minLength: 8, example: 'SecurePass123' },
          phone: { type: 'string', example: '+92-300-1234567' },
        },
      },
      AddToCartRequest: {
        type: 'object',
        required: ['variant_id', 'quantity'],
        properties: {
          variant_id: { type: 'integer', example: 101 },
          quantity: { type: 'integer', minimum: 1, example: 2 },
        },
      },
      CouponRequest: {
        type: 'object',
        required: ['code'],
        properties: {
          code: { type: 'string', example: 'LUXEL10' },
          subtotal: { type: 'number', example: 3500 },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'API Health Check',
        responses: {
          200: { description: 'Service is healthy' },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new customer account',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } },
        },
        responses: {
          201: { description: 'Account created with JWT tokens' },
          400: { description: 'Validation error (missing fields or weak password)' },
          409: { description: 'Email already registered' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Authenticate user and issue JWT tokens',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } },
        },
        responses: {
          200: { description: 'Login successful' },
          400: { description: 'Missing credentials' },
          401: { description: 'Invalid credentials' },
          403: { description: 'Account deactivated' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Authenticated user details' },
          401: { description: 'Missing or invalid Bearer token' },
        },
      },
    },
    '/api/products': {
      get: {
        tags: ['Products'],
        summary: 'List products with search, category, price, and pagination filters',
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'min_price', in: 'query', schema: { type: 'number' } },
          { name: 'max_price', in: 'query', schema: { type: 'number' } },
        ],
        responses: {
          200: { description: 'Paginated product catalog' },
        },
      },
      post: {
        tags: ['Products'],
        summary: 'Create a new product (Admin only)',
        security: [{ bearerAuth: [] }],
        responses: {
          201: { description: 'Product created' },
          401: { description: 'Unauthorized' },
          403: { description: 'Forbidden — Admin role required' },
        },
      },
    },
    '/api/cart': {
      get: {
        tags: ['Cart'],
        summary: 'Fetch authenticated user shopping cart',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Cart items and subtotal' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/api/cart/items': {
      post: {
        tags: ['Cart'],
        summary: 'Add product variant to cart',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/AddToCartRequest' } } },
        },
        responses: {
          200: { description: 'Item added to cart' },
          400: { description: 'Validation or insufficient stock error' },
          401: { description: 'Unauthorized' },
          404: { description: 'Variant not found' },
        },
      },
    },
    '/api/orders/validate-coupon': {
      post: {
        tags: ['Orders'],
        summary: 'Validate promotional discount coupon',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CouponRequest' } } },
        },
        responses: {
          200: { description: 'Coupon valid and discount calculated' },
          400: { description: 'Coupon minimum order value not met' },
          404: { description: 'Invalid or expired coupon' },
        },
      },
    },
    '/api/orders/admin/dashboard-stats': {
      get: {
        tags: ['Orders'],
        summary: 'Retrieve admin KPI statistics (Admin only)',
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: 'Revenue, orders, users, and stock metrics' },
          403: { description: 'Forbidden — Admin role required' },
        },
      },
    },
  },
};

module.exports = swaggerSpec;
