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


