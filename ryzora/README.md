# RYZORA Store (standalone)

A self-contained RYZORA e-commerce site with a storefront and admin panel. It needs only Node.js — no database or external keys.

## Run

    cd ryzora
    node server.js

- Store: http://localhost:3000
- Admin: http://localhost:3000/admin

Default admin login: `admin` / `admin123` (change it from Admin → Settings).

## Data

Products, categories, orders and settings live in `data/db.json`. Product images are in `public/images/products`. The admin panel can upload images from the computer; unused uploaded images are deleted automatically.
