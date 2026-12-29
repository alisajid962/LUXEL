# 🛍️ LUXEL | Contemporary Fashionware E-Commerce Platform

> A full-stack contemporary fashionware e-commerce web platform — built with **React**, **Node.js (JavaScript)**, and **MongoDB / PostgreSQL**.

**Course:** Advanced Web Technologies (AWT)  
**Team:** Ali Sajid (SP24-BSE-040) & Shah Jalal (SP24-BSE-047)  
**University:** COMSATS University Islamabad, Sahiwal Campus  

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                 React Frontend (Vite)                       │
│     Customer Storefront       │      Admin Portal           │
└──────────────┬───────────────────────────────┬──────────────┘
               │ HTTPS                         │ HTTPS
┌──────────────▼───────────────────────────────▼──────────────┐
│           Node.js + Express REST API (JavaScript)           │
│   Auth   │   Products   │   Categories   │  Orders  │  Cart │
└──────────────┬───────────────────────────────┬──────────────┘
               │                               │
┌──────────────▼────────────────────────┐ ┌────▼──────────────┐
│            Database Layer             │ │     ML Engine     │
│  - MongoDB (Mongoose Models / JSON)   │ │  (Python FastAPI) │
│  - PostgreSQL Database (Supabase)     │ └───────────────────┘
└───────────────────────────────────────┘
```

## 📁 Project Structure

```
PROJECT/
├── client/                 → React 18 + Vite frontend (Components, Redux, Storefront, Admin)
│   ├── src/
│   │   ├── components/     → Header, Footer, Layout
│   │   ├── features/       → Redux Auth & Cart slices
│   │   ├── pages/          → Storefront (Home, Products, Detail, Cart, Checkout) & Admin
│   │   └── styles/         → Global styles, #1cc3e3 LUXEL theme
│   └── package.json
│
├── server/                 → Node.js + Express REST API (JavaScript)
│   ├── src/
│   │   ├── config/         → db.js (PostgreSQL) & mongo.js (MongoDB Mongoose connection)
│   │   ├── controllers/    → auth, product, order, cart controllers
│   │   ├── models/         → MongoDB Mongoose Schemas (User, Product, Category, Brand, Order, Cart)
│   │   ├── routes/         → API route definitions
│   │   └── middleware/     → Auth & error handling
│   ├── server.js           → Application entry point
│   └── package.json
│
├── database/
│   ├── mongo/              → MongoDB collections (categories.json, products.json, users.json) & seed script
│   ├── schema.sql          → SQL schema definition
│   └── seed.sql            → SQL seed data
│
└── DOCS/                   → Scope, SRS, and Assignment documents
```

## 🛠️ Tech Stack

| Component | Technology |
|-----------|-----------|
| **Frontend** | React 18, Vite, Bootstrap 5, Redux Toolkit |
| **Backend** | JavaScript, Node.js v20, Express.js |
| **Database (NoSQL)** | MongoDB (Mongoose Schemas & Collection Exports) |
| **Database (Relational)**| PostgreSQL 15 |
| **Auth** | JWT (JSON Web Tokens) + bcryptjs |
| **Styling** | LUXEL Fashionware Theme (`#1cc3e3` Navbar, White Canvas, Black Typography) |

---

## 🚀 Quick Start Guide

### 1. Install Dependencies
From the project root:
```bash
# Install all dependencies (Client + Server)
npm install
```

### 2. Run Application (Frontend + Backend)
```bash
npm run dev
```
* **Frontend Storefront:** http://localhost:5173 (or http://localhost:3000)
* **Backend API:** http://localhost:5000 (Health: http://localhost:5000/health)

### 3. MongoDB Database (Optional Seeding)
MongoDB Mongoose models are located in `server/src/models/`.  
To seed sample data directly into a local or Atlas MongoDB:
```bash
node database/mongo/seed-mongo.js
```
Pre-generated JSON collections are also available inside `database/mongo/` (`categories.json`, `products.json`, `users.json`).

---

## 🔑 Demo & Admin Credentials

* **Admin 1:** `alisajid.tech@gmail.com` / `ali12345678`
* **Admin 2:** `khanbhai@gmail.com` / `Password123!`
