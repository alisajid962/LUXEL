const express = require('express');
const router = express.Router();
const {
  getRecommendations,
  getSimilarProducts,
  semanticSearch,
  getDemandForecast,
  getCustomerSegments,
  trackEvent,
} = require('../controllers/ml.controller');
const { authMiddleware, requireRole } = require('../middleware/auth.middleware');

router.get('/recommendations/user/:userId', getRecommendations);
router.get('/recommendations/similar/:productId', getSimilarProducts);
router.post('/search/semantic', semanticSearch);
router.post('/events/track', trackEvent);

// Admin only
router.get('/forecasting/demand', authMiddleware, requireRole(['admin']), getDemandForecast);
router.get('/segmentation/customers', authMiddleware, requireRole(['admin']), getCustomerSegments);

module.exports = router;
