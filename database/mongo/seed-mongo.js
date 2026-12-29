/**
 * LUXEL Fashionware E-Commerce Platform
 * MongoDB Database Seeder
 * Run via: node database/mongo/seed-mongo.js
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../server/.env') });
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/luxel_fashion_db';

const loadJSON = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, file), 'utf8'));

async function seed() {
  try {
    console.log(`Connecting to MongoDB at: ${uri}`);
    await mongoose.connect(uri);
    console.log('✅ Connected to MongoDB.');

    const db = mongoose.connection.db;

    // Load Collections
    const categories = loadJSON('categories.json');
    const users = loadJSON('users.json');
    const products = loadJSON('products.json');

    // Clean & Insert
    await db.collection('categories').deleteMany({});
    await db.collection('categories').insertMany(categories);
    console.log(`✅ Seeded ${categories.length} Categories.`);

    await db.collection('users').deleteMany({});
    await db.collection('users').insertMany(users);
    console.log(`✅ Seeded ${users.length} Users.`);

    await db.collection('products').deleteMany({});
    await db.collection('products').insertMany(products);
    console.log(`✅ Seeded ${products.length} Products.`);

    console.log('🎉 MongoDB seeding completed successfully!');
  } catch (err) {
    console.error('❌ MongoDB seed error:', err);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

seed();

