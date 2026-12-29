const express = require('express');
const router = express.Router();
const {
  placeOrder,
  validateCoupon,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
  getAllOrders,
  getDashboardStats,
} = require('../controllers/order.controller');
const { authMiddleware, requireRole } = require('../middleware/auth.middleware');

// Customer routes
router.post('/', authMiddleware, placeOrder);
router.post('/validate-coupon', authMiddleware, validateCoupon);
router.get('/my-orders', authMiddleware, getMyOrders);

// Admin routes (must be before /:id)
router.get('/admin/dashboard-stats', authMiddleware, requireRole(['admin']), getDashboardStats);
router.get('/', authMiddleware, requireRole(['admin']), getAllOrders);
router.put('/:id/status', authMiddleware, requireRole(['admin']), updateOrderStatus);

// Order detail (customer or admin)
router.get('/:id', authMiddleware, getOrderById);

module.exports = router;
