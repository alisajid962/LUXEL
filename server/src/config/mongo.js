const mongoose = require('mongoose');

const connectMongo = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/luxel_fashion_db';
  try {
    await mongoose.connect(uri);
    console.log(`🍃 Connected to MongoDB [${uri}]`);
  } catch (err) {
    console.warn(`⚠️ MongoDB connection skipped or failed: ${err.message}`);
  }
};

module.exports = { connectMongo, mongoose };

