# Entity Relationship Documentation (ERD)

This document outlines the entity relationships of the 20 PostgreSQL tables for the AI-Powered Fashion & Footwear E-Commerce Platform.

```mermaid
erDiagram
    users ||--o{ addresses : "has"
    users ||--o{ orders : "places"
    users ||--o{ reviews : "writes"
    users ||--o{ wishlists : "saves"
    users ||--o| carts : "owns"
    users ||--o{ user_behavior_events : "generates"
    
    categories ||--o{ categories : "sub-category"
    categories ||--o{ products : "categorizes"
    brands ||--o{ products : "manufactures"
    
    products ||--o{ product_images : "contains"
    products ||--o{ product_variants : "has"
    products ||--o{ reviews : "receives"
    products ||--o{ wishlists : "in"
    products ||--o{ user_behavior_events : "tracked in"
    
    carts ||--o{ cart_items : "contains"
    product_variants ||--o{ cart_items : "added as"
    product_variants ||--o{ inventory_logs : "audits"
    product_variants ||--o{ order_items : "ordered as"
    
    orders ||--o{ order_items : "contains"
    orders ||--o{ order_status_history : "logs"
    orders ||--o{ payments : "paid via"
    orders ||--o{ coupon_usage : "applies"
    
    coupons ||--o{ coupon_usage : "redeemed in"
```
