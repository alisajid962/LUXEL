require('dotenv').config();
const app = require('./src/app');
const { testDbConnection } = require('./src/config/db');
const { connectMongo } = require('./src/config/mongo');
const { testRedisConnection } = require('./src/config/redis');

// Support both PORT and SERVER_PORT for flexibility
const PORT = process.env.PORT || process.env.SERVER_PORT || 5000;

// Initialize MongoDB & Redis Cache (non-blocking graceful fallback)
connectMongo();
testRedisConnection();

// Verify DB connection then start listening
testDbConnection()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
    });
  })
  .catch((err) => {
    console.error('❌ Failed to connect to database:', err.message);
    process.exit(1);
  });
