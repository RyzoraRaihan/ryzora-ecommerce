/* RYZORA store server — zero dependencies. Run: node server.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

/* ---------- storage ---------- */
function loadDb() {
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}
function saveDb(db) {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
  fs.renameSync(tmp, DB_FILE);
}
function newId(prefix) {
  return prefix + '_' + crypto.randomBytes(5).toString('hex');
}
function hashPassword(salt, pass) {
  return crypto.createHash('sha256').update(salt + pass).digest('hex');
}
function slugify(text) {
  return String(text).toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');
}
function publicSettings(s) {
  const { adminUser, adminSalt, adminPass, adminName, ...rest } = s;
  return rest;
}

/* ---------- http helpers ---------- */
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}
function readJson(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('Body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (e) { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}
function getToken(req) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) return h.slice(7).trim();
  const c = req.headers.cookie || '';
  const m = c.match(/(?:^|;\s*)ryz_admin=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}
function requireAdmin(req, res, db) {
  const token = getToken(req);
  const sess = token && db.sessions[token];
  if (!sess || sess.expires < Date.now()) {
    sendJson(res, 401, { error: 'Please log in again.' });
    return null;
  }
  return sess;
}

/* Remove a product image file from disk when no product uses it any more. */
const PRODUCT_IMG_DIR = path.join(PUBLIC_DIR, 'images', 'products');
function removeImageIfUnused(db, imagePath) {
  if (!imagePath || typeof imagePath !== 'string') return false;
  if (!imagePath.startsWith('/images/products/')) return false;
  const file = path.resolve(PUBLIC_DIR, '.' + imagePath);
  if (!file.startsWith(PRODUCT_IMG_DIR + path.sep)) return false;
  if (db.products.some((p) => p.image === imagePath)) return false;
  try {
    if (fs.existsSync(file)) { fs.unlinkSync(file); return true; }
  } catch (e) { /* ignore file errors, the product change still succeeds */ }
  return false;
}

/* ---------- validation ---------- */
const clean = (v, max = 200) => String(v == null ? '' : v).trim().slice(0, max);
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const PHONE_RE = /^(?:\+?880|0)1[3-9]\d{8}$/;
const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

function normalPhone(p) {
  let s = String(p || '').replace(/[\s-]/g, '');
  if (s.startsWith('+880')) s = '0' + s.slice(4);
  else if (s.startsWith('880')) s = '0' + s.slice(3);
  return s;
}

function computeShipping(subtotal, zone, s) {
  if (subtotal >= num(s.freeShippingThreshold)) return 0;
  return zone === 'dhaka' ? num(s.shippingFeeDhaka) : num(s.shippingFeeOutside);
}

function orderView(o) {
  return { ...o };
}

/* ---------- API ---------- */
async function handleApi(req, res, url) {
  const db = loadDb();
  const pathname = url.pathname;
  const method = req.method;

  /* ----- public ----- */
  if (method === 'GET' && pathname === '/api/store') {
    return sendJson(res, 200, {
      settings: publicSettings(db.settings),
      categories: db.categories.slice().sort((a, b) => a.sort - b.sort),
      products: db.products.filter((p) => p.active),
    });
  }

  if (method === 'POST' && pathname === '/api/orders') {
    let body;
    try { body = await readJson(req); } catch (e) { return sendJson(res, 400, { error: 'Invalid request.' }); }
    const c = body.customer || {};
    const name = clean(c.name, 80);
    const phone = normalPhone(c.phone);
    const address = clean(c.address, 400);
    const city = clean(c.city, 60);
    const zone = body.zone === 'outside' ? 'outside' : 'dhaka';
    const paymentMethod = ['cod', 'bkash', 'nagad'].includes(body.paymentMethod) ? body.paymentMethod : 'cod';
    const note = clean(body.note, 300);

    if (name.length < 2) return sendJson(res, 400, { error: 'Please enter your full name.' });
    if (!PHONE_RE.test(phone)) return sendJson(res, 400, { error: 'Please enter a valid mobile number (e.g. 01886996632).' });
    if (address.length < 5) return sendJson(res, 400, { error: 'Please enter your delivery address.' });
    if (city.length < 2) return sendJson(res, 400, { error: 'Please enter your city or district.' });
    if (!Array.isArray(body.items) || !body.items.length) return sendJson(res, 400, { error: 'Your cart is empty.' });

    const items = [];
    let subtotal = 0;
    for (const line of body.items.slice(0, 50)) {
      const p = db.products.find((x) => x.id === line.id);
      const qty = Math.floor(num(line.qty));
      if (!p || !p.active) return sendJson(res, 400, { error: 'An item in your cart is no longer available.' });
      if (qty < 1) continue;
      if (qty > p.stock) return sendJson(res, 400, { error: `Only ${p.stock} pcs of "${p.name}" are in stock.` });
      items.push({ productId: p.id, name: p.name, price: p.price, qty, image: p.image });
      subtotal += p.price * qty;
    }
    if (!items.length) return sendJson(res, 400, { error: 'Your cart is empty.' });

    const shipping = computeShipping(subtotal, zone, db.settings);
    const total = subtotal + shipping;
    const now = Date.now();
    const rand = String(Math.floor(1000 + Math.random() * 9000));
    const d = new Date(now);
    const ymd = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    const code = `RYZ-${ymd}-${rand}`;
    const order = {
      id: newId('o'), code, items,
      customer: { name, phone, address, city, zone },
      paymentMethod, subtotal, shipping, total,
      status: 'pending', note, createdAt: now, updatedAt: now,
      timeline: [{ status: 'pending', at: now }],
    };
    for (const it of items) {
      const p = db.products.find((x) => x.id === it.productId);
      if (p) { p.stock = Math.max(0, p.stock - it.qty); p.sold = num(p.sold) + it.qty; }
    }
    db.orders.push(order);
    saveDb(db);
    return sendJson(res, 201, { ok: true, code, total });
  }

  if (method === 'GET' && pathname === '/api/track') {
    const code = clean(url.searchParams.get('code'), 40).toUpperCase();
    const phone = normalPhone(url.searchParams.get('phone'));
    if (!code || !phone) return sendJson(res, 400, { error: 'Enter your order ID and mobile number.' });
    const order = db.orders.find((o) => o.code.toUpperCase() === code && o.customer.phone === phone);
    if (!order) return sendJson(res, 404, { error: 'No order found. Check your order ID and mobile number.' });
    return sendJson(res, 200, {
      order: {
        code: order.code, status: order.status, total: order.total, subtotal: order.subtotal,
        shipping: order.shipping, paymentMethod: order.paymentMethod, createdAt: order.createdAt,
        timeline: order.timeline || [{ status: order.status, at: order.createdAt }],
        customer: { name: order.customer.name, city: order.customer.city, address: order.customer.address, zone: order.customer.zone },
        items: order.items.map((i) => ({ name: i.name, qty: i.qty, price: i.price, image: i.image })),
      },
    });
  }

  /* ----- auth ----- */
  if (method === 'POST' && pathname === '/api/admin/login') {
    let body;
    try { body = await readJson(req); } catch (e) { return sendJson(res, 400, { error: 'Invalid request.' }); }
    const user = clean(body.username, 60);
    const pass = String(body.password || '');
    const s = db.settings;
    if (user !== s.adminUser || hashPassword(s.adminSalt, pass) !== s.adminPass) {
      return sendJson(res, 401, { error: 'Wrong username or password.' });
    }
    const token = crypto.randomBytes(24).toString('hex');
    db.sessions[token] = { user, name: s.adminName, created: Date.now(), expires: Date.now() + 7 * 86400000 };
    // prune expired sessions
    for (const k of Object.keys(db.sessions)) if (db.sessions[k].expires < Date.now()) delete db.sessions[k];
    saveDb(db);
    res.setHeader('Set-Cookie', `ryz_admin=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 86400}`);
    return sendJson(res, 200, { ok: true, token, name: s.adminName, user });
  }

  if (method === 'POST' && pathname === '/api/admin/logout') {
    const token = getToken(req);
    if (token && db.sessions[token]) { delete db.sessions[token]; saveDb(db); }
    res.setHeader('Set-Cookie', 'ryz_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    return sendJson(res, 200, { ok: true });
  }

  if (method === 'GET' && pathname === '/api/admin/me') {
    const sess = requireAdmin(req, res, db);
    if (!sess) return;
    return sendJson(res, 200, { name: sess.name, user: sess.user });
  }

  /* ----- admin (protected) ----- */
  if (pathname.startsWith('/api/admin/')) {
    const sess = requireAdmin(req, res, db);
    if (!sess) return;

    if (method === 'GET' && pathname === '/api/admin/data') {
      return sendJson(res, 200, {
        settings: db.settings,
        categories: db.categories.slice().sort((a, b) => a.sort - b.sort),
        products: db.products.slice().sort((a, b) => b.createdAt - a.createdAt),
        orders: db.orders.slice().sort((a, b) => b.createdAt - a.createdAt),
        stats: buildStats(db),
      });
    }

    if (method === 'POST' && pathname === '/api/admin/upload') {
      let body;
      try { body = await readJson(req, 8 * 1024 * 1024); } catch (e) { return sendJson(res, 400, { error: 'Image is too large. Use an image under 5 MB.' }); }
      const m = String(body.data || '').match(/^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
      if (!m) return sendJson(res, 400, { error: 'Choose a JPG, PNG, WebP or GIF image.' });
      const buf = Buffer.from(m[2], 'base64');
      if (!buf.length) return sendJson(res, 400, { error: 'The image file is empty.' });
      if (buf.length > 5 * 1024 * 1024) return sendJson(res, 400, { error: 'Image is too large. Use an image under 5 MB.' });
      const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
      const base = slugify(String(body.name || '').replace(/\.[a-z0-9]+$/i, '')).slice(0, 40) || 'product';
      const dir = path.join(PUBLIC_DIR, 'images', 'products');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const fileName = `${base}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
      fs.writeFileSync(path.join(dir, fileName), buf);
      return sendJson(res, 201, { ok: true, url: `/images/products/${fileName}` });
    }

    if (method === 'POST' && pathname === '/api/admin/products') {
      let b; try { b = await readJson(req); } catch (e) { return sendJson(res, 400, { error: 'Invalid request.' }); }
      const err = validateProduct(b, db, null);
      if (err) return sendJson(res, 400, { error: err });
      const p = buildProduct(b, db);
      p.id = newId('p'); p.sold = 0; p.createdAt = Date.now();
      db.products.push(p); saveDb(db);
      return sendJson(res, 201, { ok: true, product: p });
    }

    let m = pathname.match(/^\/api\/admin\/products\/([\w-]+)$/);
    if (m) {
      const p = db.products.find((x) => x.id === m[1]);
      if (!p) return sendJson(res, 404, { error: 'Product not found.' });
      if (method === 'PUT') {
        let b; try { b = await readJson(req); } catch (e) { return sendJson(res, 400, { error: 'Invalid request.' }); }
        const err = validateProduct(b, db, p.id);
        if (err) return sendJson(res, 400, { error: err });
        const oldImage = p.image;
        Object.assign(p, buildProduct(b, db, p));
        saveDb(db);
        if (p.image !== oldImage) removeImageIfUnused(db, oldImage);
        return sendJson(res, 200, { ok: true, product: p });
      }
      if (method === 'DELETE') {
        const oldImage = p.image;
        db.products = db.products.filter((x) => x.id !== p.id);
        saveDb(db);
        removeImageIfUnused(db, oldImage);
        return sendJson(res, 200, { ok: true });
      }
    }

    if (method === 'POST' && pathname === '/api/admin/categories') {
      let b; try { b = await readJson(req); } catch (e) { return sendJson(res, 400, { error: 'Invalid request.' }); }
      const name = clean(b.name, 40), title = clean(b.title, 60) || name, icon = clean(b.icon, 20) || 'box';
      if (name.length < 2) return sendJson(res, 400, { error: 'Category name is required.' });
      if (db.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) return sendJson(res, 400, { error: 'This category already exists.' });
      const c = { id: newId('c'), name, title, slug: slugify(name), icon, sort: db.categories.length + 1 };
      db.categories.push(c); saveDb(db);
      return sendJson(res, 201, { ok: true, category: c });
    }

    m = pathname.match(/^\/api\/admin\/categories\/([\w-]+)$/);
    if (m) {
      const c = db.categories.find((x) => x.id === m[1]);
      if (!c) return sendJson(res, 404, { error: 'Category not found.' });
      if (method === 'PUT') {
        let b; try { b = await readJson(req); } catch (e) { return sendJson(res, 400, { error: 'Invalid request.' }); }
        const name = clean(b.name, 40), title = clean(b.title, 60) || name, icon = clean(b.icon, 20) || c.icon;
        if (name.length < 2) return sendJson(res, 400, { error: 'Category name is required.' });
        if (db.categories.some((x) => x.id !== c.id && x.name.toLowerCase() === name.toLowerCase())) return sendJson(res, 400, { error: 'This category already exists.' });
        const old = c.name;
        c.name = name; c.title = title; c.slug = slugify(name); c.icon = icon;
        if (old !== name) db.products.forEach((p) => { if (p.category === old) p.category = name; });
        saveDb(db);
        return sendJson(res, 200, { ok: true, category: c });
      }
      if (method === 'DELETE') {
        const count = db.products.filter((p) => p.category === c.name).length;
        if (count) return sendJson(res, 400, { error: `Move or delete the ${count} product(s) in this category first.` });
        db.categories = db.categories.filter((x) => x.id !== c.id);
        saveDb(db);
        return sendJson(res, 200, { ok: true });
      }
    }

    m = pathname.match(/^\/api\/admin\/orders\/([\w-]+)$/);
    if (m) {
      const o = db.orders.find((x) => x.id === m[1]);
      if (!o) return sendJson(res, 404, { error: 'Order not found.' });
      if (method === 'PUT') {
        let b; try { b = await readJson(req); } catch (e) { return sendJson(res, 400, { error: 'Invalid request.' }); }
        const status = clean(b.status, 20);
        if (!STATUSES.includes(status)) return sendJson(res, 400, { error: 'Unknown order status.' });
        if (o.status !== status) {
          o.timeline = o.timeline || [];
          if (status === 'cancelled' && o.status !== 'cancelled') {
            // restock
            for (const it of o.items) {
              const p = db.products.find((x) => x.id === it.productId);
              if (p) { p.stock += it.qty; p.sold = Math.max(0, num(p.sold) - it.qty); }
            }
          }
          o.status = status;
          o.updatedAt = Date.now();
          o.timeline.push({ status, at: o.updatedAt });
          saveDb(db);
        }
        return sendJson(res, 200, { ok: true, order: o });
      }
      if (method === 'DELETE') {
        db.orders = db.orders.filter((x) => x.id !== o.id);
        saveDb(db);
        return sendJson(res, 200, { ok: true });
      }
    }

    if (method === 'PUT' && pathname === '/api/admin/settings') {
      let b; try { b = await readJson(req); } catch (e) { return sendJson(res, 400, { error: 'Invalid request.' }); }
      const s = db.settings;
      const textFields = ['storeName', 'tagline', 'announcement', 'phone', 'hotline', 'email', 'whatsapp', 'address', 'facebook', 'instagram', 'tiktok', 'youtube', 'bkashNumber', 'nagadNumber', 'adminName'];
      for (const f of textFields) if (b[f] !== undefined) s[f] = clean(b[f], f === 'address' || f === 'announcement' ? 400 : 200);
      for (const f of ['freeShippingThreshold', 'shippingFeeDhaka', 'shippingFeeOutside']) {
        if (b[f] !== undefined) { const v = num(b[f]); if (v < 0) return sendJson(res, 400, { error: 'Fees cannot be negative.' }); s[f] = v; }
      }
      if (b.adminUser !== undefined) {
        const u = clean(b.adminUser, 40);
        if (u.length < 3) return sendJson(res, 400, { error: 'Username must be at least 3 characters.' });
        s.adminUser = u;
      }
      saveDb(db);
      return sendJson(res, 200, { ok: true, settings: s });
    }

    if (method === 'POST' && pathname === '/api/admin/password') {
      let b; try { b = await readJson(req); } catch (e) { return sendJson(res, 400, { error: 'Invalid request.' }); }
      const s = db.settings;
      if (hashPassword(s.adminSalt, String(b.current || '')) !== s.adminPass) return sendJson(res, 400, { error: 'Current password is wrong.' });
      const next = String(b.next || '');
      if (next.length < 6) return sendJson(res, 400, { error: 'New password must be at least 6 characters.' });
      s.adminSalt = crypto.randomBytes(8).toString('hex');
      s.adminPass = hashPassword(s.adminSalt, next);
      // keep current session, drop others
      const token = getToken(req);
      db.sessions = { [token]: db.sessions[token] };
      saveDb(db);
      return sendJson(res, 200, { ok: true });
    }
  }

  return sendJson(res, 404, { error: 'Not found.' });
}

function validateProduct(b, db, currentId) {
  const name = clean(b.name, 140);
  if (name.length < 3) return 'Product name is required.';
  const slug = slugify(b.slug || name);
  if (!slug) return 'Product URL slug is invalid.';
  if (db.products.some((p) => p.slug === slug && p.id !== currentId)) return 'Another product already uses this name/slug.';
  if (!clean(b.category, 40)) return 'Category is required.';
  if (!db.categories.some((c) => c.name === clean(b.category, 40))) return 'Choose a valid category.';
  const price = num(b.price);
  if (price <= 0) return 'Price must be greater than 0.';
  if (num(b.oldPrice) > 0 && num(b.oldPrice) < price) return 'Old price cannot be lower than the selling price.';
  if (num(b.stock) < 0) return 'Stock cannot be negative.';
  const sku = clean(b.sku, 40);
  if (sku && db.products.some((p) => p.sku.toLowerCase() === sku.toLowerCase() && p.id !== currentId)) return 'Another product already uses this SKU.';
  return null;
}
function buildProduct(b, db, existing) {
  const name = clean(b.name, 140);
  const p = {
    name,
    sku: clean(b.sku, 40) || (existing ? existing.sku : 'RYZ-' + String(db.products.length + 1).padStart(3, '0')),
    slug: slugify(b.slug || name),
    brand: clean(b.brand, 40) || 'RYZORA',
    category: clean(b.category, 40),
    price: Math.round(num(b.price)),
    oldPrice: Math.round(num(b.oldPrice)),
    stock: Math.floor(num(b.stock)),
    description: clean(b.description, 2000),
    image: clean(b.image, 500) || '/images/placeholder.svg',
    featured: !!b.featured,
    flashSale: !!b.flashSale,
    active: b.active !== false,
  };
  return p;
}

function buildStats(db) {
  const orders = db.orders;
  const paid = orders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = paid.reduce((s, o) => s + num(o.total), 0);
  const statusCounts = {};
  STATUSES.forEach((s) => { statusCounts[s] = 0; });
  orders.forEach((o) => { statusCounts[o.status] = (statusCounts[o.status] || 0) + 1; });
  const days = [];
  const dayMs = 86400000;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (let i = 6; i >= 0; i--) {
    const start = today.getTime() - i * dayMs;
    const end = start + dayMs;
    const dayOrders = paid.filter((o) => o.createdAt >= start && o.createdAt < end);
    days.push({
      label: new Date(start).toLocaleDateString('en-US', { weekday: 'short' }),
      date: new Date(start).toISOString().slice(0, 10),
      revenue: dayOrders.reduce((s, o) => s + num(o.total), 0),
      orders: dayOrders.length,
    });
  }
  const productSales = {};
  paid.forEach((o) => o.items.forEach((it) => {
    const row = productSales[it.productId] || { name: it.name, image: it.image, qty: 0, revenue: 0 };
    row.qty += it.qty; row.revenue += it.price * it.qty;
    productSales[it.productId] = row;
  }));
  const topProducts = Object.values(productSales).sort((a, b) => b.qty - a.qty).slice(0, 5);
  const lowStock = db.products.filter((p) => p.active && p.stock <= 5).map((p) => ({ id: p.id, name: p.name, stock: p.stock, image: p.image }));
  return {
    totalRevenue,
    totalOrders: orders.length,
    pendingOrders: statusCounts.pending || 0,
    deliveredOrders: statusCounts.delivered || 0,
    totalProducts: db.products.length,
    activeProducts: db.products.filter((p) => p.active).length,
    customers: new Set(orders.map((o) => o.customer.phone)).size,
    avgOrder: paid.length ? Math.round(totalRevenue / paid.length) : 0,
    statusCounts,
    days,
    topProducts,
    lowStock,
  };
}

/* ---------- static files ---------- */
function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/') p = '/index.html';
  else if (p === '/admin' || p === '/admin/') p = '/admin.html';
  const file = path.normalize(path.join(PUBLIC_DIR, p));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      // SPA fallback for extension-less routes
      if (!path.extname(p)) {
        const fallback = path.join(PUBLIC_DIR, p.startsWith('/admin') ? 'admin.html' : 'index.html');
        return fs.readFile(fallback, (e2, buf) => {
          if (e2) { res.writeHead(404); return res.end('Not found'); }
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(buf);
        });
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    const ext = path.extname(file).toLowerCase();
    const isImg = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico'].includes(ext);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': isImg ? 'public, max-age=86400' : 'no-cache',
    });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return serveStatic(req, res, url);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJson(res, 500, { error: 'Server error. Please try again.' });
    else res.end();
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`RYZORA store running at http://localhost:${PORT}`);
  console.log(`Admin panel: http://localhost:${PORT}/admin`);
});
