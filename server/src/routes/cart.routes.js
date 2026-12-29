const express = require('express');
const router = express.Router();
const {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} = require('../controllers/cart.controller');
const { authMiddleware } = require('../middleware/auth.middleware');

// All cart routes require authentication
router.use(authMiddleware);

router.get('/', getCart);
router.post('/items', addToCart);
router.put('/items/:item_id', updateCartItem);
router.delete('/items/:item_id', removeFromCart);
router.delete('/', clearCart);

// Wishlist
router.get('/wishlist', getWishlist);
router.post('/wishlist', addToWishlist);
router.delete('/wishlist/:product_id', removeFromWishlist);

module.exports = router;
