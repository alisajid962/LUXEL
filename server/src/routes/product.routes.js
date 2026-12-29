const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/product.controller');
const { authMiddleware, requireRole } = require('../middleware/auth.middleware');
const { cacheResponse } = require('../middleware/cache.middleware');

// Public routes (cached via Redis Cache-Aside middleware)
router.get('/', cacheResponse((req) => `product:list:${req.originalUrl}`, 300), getProducts);
router.get('/featured', cacheResponse('product:featured', 300), getFeaturedProducts);
router.get('/categories', cacheResponse('categories:list', 600), getCategories);
router.get('/brands', cacheResponse('brands:list', 600), getBrands);
router.get('/image-proxy', proxyProductImage);

// Admin-only Category routes (must be before /:slug)
router.post('/categories', authMiddleware, requireRole(['admin']), createCategory);
router.put('/categories/:id', authMiddleware, requireRole(['admin']), updateCategory);
router.delete('/categories/:id', authMiddleware, requireRole(['admin']), deleteCategory);

// Admin-only Brand routes
router.post('/brands', authMiddleware, requireRole(['admin']), createBrand);

// Public product detail route
router.get('/:slug', cacheResponse((req) => `product:slug:${req.params.slug}`, 600), getProductBySlug);

// Authenticated user routes
router.post('/:product_id/reviews', authMiddleware, addReview);

// Admin-only Product routes
router.post('/', authMiddleware, requireRole(['admin']), createProduct);
router.put('/:id', authMiddleware, requireRole(['admin']), updateProduct);
router.delete('/:id', authMiddleware, requireRole(['admin']), deleteProduct);

module.exports = router;
