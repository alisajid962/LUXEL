const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./docs/swagger');
const routes = require('./routes');
const errorHandler = require('./middleware/error.middleware');
const { rateLimiter } = require('./middleware/cache.middleware');
const { isRedisReady } = require('./config/redis');

const app = express();

// Security and standard middlewares
app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health Check
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    redis: isRedisReady() ? 'connected' : 'fallback',
    timestamp: new Date().toISOString(),
  });
});
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    redis: isRedisReady() ? 'connected' : 'fallback',
    timestamp: new Date().toISOString(),
  });
});

// OpenAPI / Swagger UI Documentation
app.get('/api-docs.json', (req, res) => res.json(swaggerSpec));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { customSiteTitle: 'LUXEL API Docs' }));

// Redis-backed Rate Limiter & API Routes
app.use('/api', rateLimiter({ windowSeconds: 60, maxRequests: 120, keyPrefix: 'api' }), routes);

// Global Error Handler
app.use(errorHandler);

module.exports = app;
