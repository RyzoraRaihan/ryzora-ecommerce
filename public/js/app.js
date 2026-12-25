/* RYZORA storefront app */
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '৳' + Number(n || 0).toLocaleString('en-IN');
  const icon = window.icon;
  const CART_KEY = 'ryzora_cart_v1';

  const store = { settings: {}, categories: [], products: [] };
  let cart = readCart();
  let cdTimer = null;
  let orderCtx = null;

  function readCart() {
    try { const v = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => x && x.id && x.qty > 0) : []; } catch (e) { return []; }
  }
  function saveCart() { localStorage.setItem(CART_KEY, JSON.stringify(cart)); syncCartUI(); }

  async function api(path, opts) {
    const o = Object.assign({ headers: {} }, opts || {});
    if (o.body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(o.body); }
    const res = await fetch(path, o);
    let data = {};
    try { data = await res.json(); } catch (e) { /* ignore */ }
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }

  function toast(msg, type) {
    const wrap = $('#toast-wrap');
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' error' : '');
    el.innerHTML = icon(type === 'error' ? 'alert' : 'check') + '<span>' + esc(msg) + '</span>';
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, 2600);
  }

  const discountPct = (p) => (p.oldPrice > p.price ? Math.round(((p.oldPrice - p.price) / p.oldPrice) * 100) : 0);
  const findProduct = (id) => store.products.find((p) => p.id === id);
  const catTitle = (name) => { const c = store.categories.find((x) => x.name === name); return c ? (c.title || c.name) : name; };

  /* ---------- cart ---------- */
  function cartLines() {
    return cart.map((l) => ({ line: l, product: findProduct(l.id) })).filter((x) => x.product);
  }
  function cartCount() { return cart.reduce((s, l) => s + l.qty, 0); }
  function cartSubtotal() { return cartLines().reduce((s, x) => s + x.product.price * x.line.qty, 0); }
  function addToCart(id, qty, silent) {
    const p = findProduct(id);
    if (!p) return;
    qty = qty || 1;
    const line = cart.find((l) => l.id === id);
    const next = (line ? line.qty : 0) + qty;
    if (next > p.stock) { toast('Only ' + p.stock + ' pcs available in stock.', 'error'); return; }
    if (line) line.qty = next; else cart.push({ id, qty });
    saveCart();
    if (!silent) { toast('Added to cart'); openDrawer(); }
  }
  function setQty(id, qty) {
    const p = findProduct(id);
    const line = cart.find((l) => l.id === id);
    if (!p || !line) return;
    if (qty <= 0) { cart = cart.filter((l) => l.id !== id); }
    else if (qty > p.stock) { toast('Only ' + p.stock + ' pcs available in stock.', 'error'); return; }
    else line.qty = qty;
    saveCart();
  }
  function removeLine(id) { cart = cart.filter((l) => l.id !== id); saveCart(); }
  function clearCart() { cart = []; saveCart(); }

  function syncCartUI() {
    const n = cartCount();
    $('#cart-count').textContent = n;
    $('#drawer-count').textContent = n + (n === 1 ? ' item' : ' items');
    renderDrawer();
    const r = currentRoute();
    if (r.parts[0] === 'cart' || r.parts[0] === 'checkout') render();
  }

  function renderDrawer() {
    const lines = cartLines();
    const body = $('#drawer-body'), foot = $('#drawer-foot');
    if (!lines.length) {
      body.innerHTML = '<div class="empty-box"><div class="e-ico">' + icon('bag') + '</div><b>Your cart is empty</b><p>Add your favourite gadgets and they will show up here.</p><a href="#/shop" class="btn btn-dark btn-sm" data-close-drawer>Start shopping</a></div>';
      foot.innerHTML = '';
      return;
    }
    body.innerHTML = lines.map(({ line, product: p }) => `
      <div class="mini-item">
        <img src="${esc(p.image)}" alt="${esc(p.name)}">
        <div class="mini-info">
          <b>${esc(p.name)}</b>
          <div class="mini-row">
            <span class="price">${money(p.price * line.qty)}</span>
            <span style="display:flex;align-items:center">
              <span class="qty"><button data-dec="${p.id}" aria-label="Decrease">${icon('minus')}</button><span>${line.qty}</span><button data-inc="${p.id}" aria-label="Increase">${icon('plus')}</button></span>
              <button class="mini-del" data-remove="${p.id}" aria-label="Remove">${icon('trash')}</button>
            </span>
          </div>
        </div>
      </div>`).join('');
    const sub = cartSubtotal();
    const freeAt = Number(store.settings.freeShippingThreshold || 0);
    const left = freeAt - sub;
    const pct = freeAt > 0 ? Math.min(100, Math.round((sub / freeAt) * 100)) : 100;
    foot.innerHTML = `
      ${freeAt > 0 ? `<div class="free-bar">${left > 0 ? 'Add <b>' + money(left) + '</b> more to get <b>free delivery</b>' : '🎉 You unlocked <b>free delivery</b>'}<div class="track"><i style="width:${pct}%"></i></div></div>` : ''}
      <div class="drawer-sub"><span>Subtotal</span><b>${money(sub)}</b></div>
      <a href="#/checkout" class="btn btn-primary btn-block" data-close-drawer>Checkout ${icon('arrow-right')}</a>
      <a href="#/cart" class="btn btn-ghost btn-block btn-sm" data-close-drawer>View full cart</a>`;
  }

  function openDrawer() { $('#cart-drawer').classList.add('open'); $('#drawer-overlay').classList.add('open'); document.body.style.overflow = 'hidden'; }
  function closeDrawer() { $('#cart-drawer').classList.remove('open'); $('#drawer-overlay').classList.remove('open'); document.body.style.overflow = ''; }

  /* ---------- header / footer ---------- */
  function renderChrome() {
    const s = store.settings;
    $('#announce').innerHTML = `<div class="container"><span>${icon('truck')} ${esc(s.announcement || '')}</span>${s.phone ? `<a class="a-phone" href="tel:${esc(s.phone)}">${icon('phone')} ${esc(s.phone)}</a>` : ''}</div>`;
    $('#search-ico').innerHTML = icon('search');
    $('#track-link').innerHTML = icon('truck') + '<span class="btn-label">Track Order</span>';
    $('#cart-open').innerHTML = icon('bag') + '<span class="btn-label">Cart</span><span class="cart-count" id="cart-count">' + cartCount() + '</span>';
    $('#menu-toggle').innerHTML = icon('menu');
    $('#drawer-close').innerHTML = icon('x');
    const nav = [['#/', 'Home', 'home'], ['#/shop', 'Shop All', 'grid'], ['#/shop?flash=1', 'Flash Deals', 'flame'], ['#/track', 'Track Order', 'truck'], ['#/page/contact', 'Contact', 'phone']];
    let html = nav.map(([href, label, ic]) => `<a class="nav-link" href="${href}" data-nav="${href}">${icon(ic)}${label}</a>`).join('');
    html += '<span class="nav-spacer"></span>';
    store.categories.forEach((c) => { html += `<a class="nav-link" href="#/shop?category=${encodeURIComponent(c.name)}" data-nav-cat="${esc(c.name)}">${esc(c.title || c.name)}</a>`; });
    if (s.hotline) html += `<span class="nav-hotline">${icon('headset')} Hotline: <b>${esc(s.hotline)}</b></span>`;
    $('#nav-links').innerHTML = html;
    renderFooter();
    highlightNav();
  }

  function highlightNav() {
    const r = currentRoute();
    $$('.nav-link').forEach((a) => {
      a.classList.remove('active');
      const href = a.getAttribute('href');
      if (r.parts.length === 0 && href === '#/') a.classList.add('active');
      if (r.parts[0] === 'shop' && href === '#/shop' && !r.query.category && !r.query.flash) a.classList.add('active');
    });
  }

  function renderFooter() {
    const s = store.settings;
    const socials = [['facebook', s.facebook], ['instagram', s.instagram], ['tiktok', s.tiktok], ['youtube', s.youtube]].filter((x) => x[1]);
    $('#site-footer').innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div class="footer-brand">
            <a href="#/" class="logo"><img src="/images/logo.png" alt="RYZORA"></a>
            <p>${esc(s.storeName || 'RYZORA')} — ${esc(s.tagline || '')}. Your trusted shopping partner in Bangladesh. Genuine products, honest prices and cash on delivery in all 64 districts.</p>
            <div class="footer-social">${socials.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${n}">${icon(n)}</a>`).join('')}</div>
          </div>
          <div class="footer-col">
            <h4>Shop</h4>
            <ul>
              <li><a href="#/shop">All Products</a></li>
              <li><a href="#/shop?flash=1">Flash Deals</a></li>
              ${store.categories.map((c) => `<li><a href="#/shop?category=${encodeURIComponent(c.name)}">${esc(c.title || c.name)}</a></li>`).join('')}
            </ul>
          </div>
          <div class="footer-col">
            <h4>Help</h4>
            <ul>
              <li><a href="#/track">Track Order</a></li>
              <li><a href="#/page/delivery">Delivery Info</a></li>
              <li><a href="#/page/returns">Returns &amp; Refunds</a></li>
              <li><a href="#/page/about">About Us</a></li>
              <li><a href="#/page/privacy">Privacy Policy</a></li>
              <li><a href="#/page/terms">Terms of Service</a></li>
            </ul>
          </div>
          <div class="footer-col">
            <h4>Contact Us</h4>
            <ul class="footer-contact">
              ${s.address ? `<li>${icon('map')}<span>${esc(s.address)}</span></li>` : ''}
              ${s.phone ? `<li>${icon('phone')}<a href="tel:${esc(s.phone)}">${esc(s.phone)}</a></li>` : ''}
              ${s.hotline ? `<li>${icon('headset')}<span>${esc(s.hotline)}</span></li>` : ''}
              ${s.email ? `<li>${icon('mail')}<a href="mailto:${esc(s.email)}">${esc(s.email)}</a></li>` : ''}
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>© ${new Date().getFullYear()} ${esc(s.storeName || 'RYZORA')}. All rights reserved.</span>
          <div class="pay-chips"><span class="pay-chip bkash">bKash</span><span class="pay-chip nagad">Nagad</span><span class="pay-chip cod">Cash on Delivery</span></div>
        </div>
      </div>`;
  }

  /* ---------- routing ---------- */
  function currentRoute() {
    const raw = location.hash.replace(/^#\/?/, '');
    const qi = raw.indexOf('?');
    const pathPart = qi >= 0 ? raw.slice(0, qi) : raw;
    const qs = qi >= 0 ? raw.slice(qi + 1) : '';
    const query = {};
    new URLSearchParams(qs).forEach((v, k) => { query[k] = v; });
    return { parts: pathPart.split('/').filter(Boolean), query };
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  /* ---------- shared components ---------- */
  function productCard(p) {
    const off = discountPct(p);
    return `<article class="p-card">
      <a class="p-media" href="#/product/${esc(p.slug)}" aria-label="${esc(p.name)}">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
        ${off ? `<span class="p-badge">-${off}%</span>` : (p.featured ? '<span class="p-badge dark">Popular</span>' : '')}
        ${p.stock <= 5 ? `<span class="p-stock">Only ${p.stock} left</span>` : ''}
      </a>
      <div class="p-body">
        <span class="p-brand">${esc(p.brand || 'RYZORA')}</span>
        <a class="p-title" href="#/product/${esc(p.slug)}">${esc(p.name)}</a>
        <div class="p-price"><b>${money(p.price)}</b>${p.oldPrice > p.price ? `<s>${money(p.oldPrice)}</s>` : ''}</div>
        ${p.oldPrice > p.price ? `<span class="p-save">You save ${money(p.oldPrice - p.price)}</span>` : ''}
        <div class="p-actions">
          <button class="btn btn-dark btn-sm" data-add="${esc(p.id)}" ${p.stock < 1 ? 'disabled' : ''}>${p.stock < 1 ? 'Out of stock' : 'Add to Cart'}</button>
          <a class="icon-add" href="#/product/${esc(p.slug)}" aria-label="View details">${icon('arrow-right')}</a>
        </div>
      </div>
    </article>`;
  }

  function sectionHead(kicker, title, sub, linkHref, linkText) {
    return `<div class="section-head">
      <div><span class="kicker">${esc(kicker)}</span><h2>${esc(title)}</h2>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}</div>
      ${linkHref ? `<a class="view-all" href="${linkHref}">${esc(linkText || 'View all')} ${icon('arrow-right')}</a>` : ''}
    </div>`;
  }

  const TESTIMONIALS = [
    { n: 'Sarah Ahmed', s: 'Facebook', t: 'Amazing quality! The product was exactly as shown, and the delivery was super fast. Highly recommended!' },
    { n: 'Nusrat Jahan', s: 'Facebook', t: 'Great shopping experience with RYZORA. Premium packaging, authentic products, and excellent customer support.' },
    { n: 'Tanvir Hossain', s: 'Facebook', t: 'I received my order within two days. The quality exceeded my expectations. Will definitely shop again!' },
    { n: 'Farzana Akter', s: 'TikTok', t: 'Affordable prices, stylish products, and cash on delivery made my shopping easy. Love RYZORA!' },
  ];

  /* ---------- home view ---------- */
  function viewHome() {
    const products = store.products;
    const cats = store.categories;
    const flash = products.filter((p) => p.flashSale).slice(0, 4);
    const popular = products.filter((p) => p.featured).slice(0, 8);
    const fresh = products.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 4);
    const heroP = flash[0] || products[0];
    const heroOff = heroP ? discountPct(heroP) : 0;
    const catCount = (name) => products.filter((p) => p.category === name).length;
    const catImg = (name) => { const p = products.find((x) => x.category === name && x.featured) || products.find((x) => x.category === name); return p ? p.image : '/images/logo.png'; };
    const freeAt = Number(store.settings.freeShippingThreshold || 1000);
    const s = store.settings;

    const html = `
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          <span class="eyebrow">${icon('sparkle')} ${esc(s.storeName || 'RYZORA')} · ${esc(s.tagline || 'Smart Choice. Better Life.')}</span>
          <h1>Smart gadgets.<br><em>Better living.</em></h1>
          <p class="lead">Chargers, power banks, earbuds, headphones and routers from the brands you trust — delivered to your door with cash on delivery.</p>
          <div class="hero-cta">
            <a href="#/shop" class="btn btn-primary">Shop Now ${icon('arrow-right')}</a>
            <a href="#/shop?flash=1" class="btn btn-ghost">${icon('flame')} Flash Deals</a>
          </div>
          <div class="hero-points">
            <span>${icon('check')} Free delivery over ${money(freeAt)}</span>
            <span>${icon('check')} Cash on Delivery</span>
            <span>${icon('check')} 100% genuine products</span>
          </div>
        </div>
        <div class="hero-visual">
          <div class="hero-stage">
            ${heroP ? `<img src="${esc(heroP.image)}" alt="${esc(heroP.name)}">` : ''}
          </div>
          ${heroP ? `<a href="#/product/${esc(heroP.slug)}" class="hero-tag t1"><span class="ht-ico">${icon('flame')}</span><span>${heroOff ? 'Up to ' + heroOff + '% off' : 'Best seller'}<small>${esc(heroP.brand)} ${esc(catTitle(heroP.category))}</small></span></a>` : ''}
          <div class="hero-tag t2"><span class="ht-ico">${icon('truck')}</span><span>Fast delivery<small>All 64 districts</small></span></div>
          ${heroP ? `<a href="#/product/${esc(heroP.slug)}" class="hero-tag t3"><span class="ht-ico">${icon('tag')}</span><span>${money(heroP.price)}${heroP.oldPrice > heroP.price ? ` <s style="opacity:.6;font-weight:600">${money(heroP.oldPrice)}</s>` : ''}<small>${esc(heroP.name.slice(0, 34))}${heroP.name.length > 34 ? '…' : ''}</small></span></a>` : ''}
        </div>
      </div>
    </section>

    <section class="trust-strip">
      <div class="container">
        <div class="trust-card">
          <div class="trust-item"><span class="t-ico">${icon('truck')}</span><div><b>Free Delivery</b><span>On orders over ${money(freeAt)}</span></div></div>
          <div class="trust-item"><span class="t-ico">${icon('cash')}</span><div><b>Cash on Delivery</b><span>Pay when you receive</span></div></div>
          <div class="trust-item"><span class="t-ico">${icon('shield')}</span><div><b>Genuine Products</b><span>Authentic, checked stock</span></div></div>
          <div class="trust-item"><span class="t-ico">${icon('headset')}</span><div><b>Support 7 Days</b><span>Call or WhatsApp anytime</span></div></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${sectionHead('Browse', 'Shop by Category', 'Find the right gadget for every day.', '#/shop', 'View all products')}
        <div class="cat-grid">
          ${cats.map((c) => `<a class="cat-tile" href="#/shop?category=${encodeURIComponent(c.name)}">
            <span class="cat-thumb"><img src="${esc(catImg(c.name))}" alt="${esc(c.title || c.name)}" loading="lazy"></span>
            <span class="cat-info"><span><b>${esc(c.title || c.name)}</b><span>${catCount(c.name)} products</span></span><span class="cat-arrow">${icon('arrow-right')}</span></span>
          </a>`).join('')}
        </div>
      </div>
    </section>

    ${flash.length ? `<section class="container">
      <div class="flash-band">
        <div class="flash-head">
          <div><span class="kicker">Limited-time offers</span><h2>Flash Deals</h2><p>Special prices, while stocks last.</p></div>
          <div class="countdown" id="countdown"><span class="cd-label">Ends in</span><span class="cd-box"><b>00</b><span>Hours</span></span><span class="cd-sep">:</span><span class="cd-box"><b>00</b><span>Min</span></span><span class="cd-sep">:</span><span class="cd-box"><b>00</b><span>Sec</span></span></div>
        </div>
        <div class="product-grid">${flash.map(productCard).join('')}</div>
      </div>
    </section>` : ''}

    <section class="section">
      <div class="container">
        ${sectionHead('Handpicked', 'Popular Products', 'The products our customers love the most.', '#/shop', 'Browse all')}
        <div class="product-grid">${popular.map(productCard).join('')}</div>
      </div>
    </section>

    <section class="container">
      <div class="promo-grid">
        <a class="promo-card a" href="#/shop?category=Power%20Banks">
          <div class="promo-text"><span class="tag">Stay charged</span><h3>Power banks for every trip</h3><p>10,000mAh to 20,000mAh fast-charging power — built-in cables, travel ready.</p><span class="btn btn-light btn-sm">Shop power banks ${icon('arrow-right')}</span></div>
          <img src="${esc(catImg('Power Banks'))}" alt="Power banks" loading="lazy">
        </a>
        <a class="promo-card b" href="#/shop?category=Audio">
          <div class="promo-text"><span class="tag">Feel the sound</span><h3>Audio that moves with you</h3><p>TWS earbuds, ANC headphones and neckbands from Hoco, Oraimo and Sannai.</p><span class="btn btn-light btn-sm">Shop audio ${icon('arrow-right')}</span></div>
          <img src="${esc(catImg('Audio'))}" alt="Earbuds and headphones" loading="lazy">
        </a>
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${sectionHead('Brands', 'Top Brands We Carry', '', null)}
        <div class="brand-row">${['Hoco', 'Oraimo', 'Anker', 'Baseus', 'TP-Link', 'Tenda', 'Sannai', 'Awei', 'Motorola'].map((b) => `<a class="brand-pill" href="#/shop?q=${encodeURIComponent(b)}">${b}</a>`).join('')}</div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${sectionHead('Just in', 'New Arrivals', 'Fresh stock, straight to the shelf.', '#/shop?sort=new', 'See what is new')}
        <div class="product-grid">${fresh.map(productCard).join('')}</div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        ${sectionHead('Reviews', 'What Our Customers Say', '', null)}
        <div class="testi-grid">
          ${TESTIMONIALS.map((t) => `<div class="testi-card">
            <div class="testi-stars">${icon('star')}${icon('star')}${icon('star')}${icon('star')}${icon('star')}</div>
            <p>“${esc(t.t)}”</p>
            <div class="testi-who"><span class="testi-av">${esc(t.n[0])}</span><span><b>${esc(t.n)}</b><span>via ${esc(t.s)}</span></span></div>
          </div>`).join('')}
        </div>
      </div>
    </section>`;

    $('#view').innerHTML = html;
    startCountdown();
  }

  function startCountdown() {
    if (cdTimer) clearInterval(cdTimer);
    const el = $('#countdown');
    if (!el) return;
    const tick = () => {
      const now = new Date();
      const end = new Date(now); end.setHours(24, 0, 0, 0);
      let diff = Math.max(0, Math.floor((end - now) / 1000));
      const h = Math.floor(diff / 3600), m = Math.floor((diff % 3600) / 60), sec = diff % 60;
      const boxes = el.querySelectorAll('.cd-box b');
      if (boxes.length === 3) { boxes[0].textContent = String(h).padStart(2, '0'); boxes[1].textContent = String(m).padStart(2, '0'); boxes[2].textContent = String(sec).padStart(2, '0'); }
    };
    tick();
    cdTimer = setInterval(tick, 1000);
  }

  /* ---------- router ---------- */
  function render() {
    const r = currentRoute();
    const p0 = r.parts[0] || 'home';
    if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
    $('#nav-row').classList.remove('open');
    if (p0 === 'home') viewHome();
    else if (p0 === 'shop') viewShop(r.query);
    else if (p0 === 'product') viewProduct(r.parts[1]);
    else if (p0 === 'cart') viewCart();
    else if (p0 === 'checkout') viewCheckout();
    else if (p0 === 'success') viewSuccess();
    else if (p0 === 'track') viewTrack();
    else if (p0 === 'page') viewStatic(r.parts[1] || 'about');
    else viewNotFound();
  }
  function viewNotFound() {
    $('#view').innerHTML = '<div class="container"><div class="empty-box" style="padding:90px 20px"><div class="e-ico">' + icon('search') + '</div><b>Page not found</b><p>The page you are looking for does not exist.</p><a class="btn btn-primary" href="#/">Back to home</a></div></div>';
  }

  /* ---------- shop view ---------- */
  function viewShop(q) {
    const category = q.category || '';
    const term = (q.q || '').trim();
    const sort = q.sort || 'popular';
    const flash = q.flash === '1';
    const page = Math.max(1, parseInt(q.page || '1', 10) || 1);
    const perPage = 12;

    let list = store.products.slice();
    if (category) list = list.filter((p) => p.category === category);
    if (flash) list = list.filter((p) => p.flashSale);
    if (term) {
      const t = term.toLowerCase();
      list = list.filter((p) => (p.name + ' ' + p.brand + ' ' + p.category + ' ' + p.description).toLowerCase().includes(t));
    }
    if (sort === 'new') list.sort((a, b) => b.createdAt - a.createdAt);
    else if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
    else if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);
    else if (sort === 'discount') list.sort((a, b) => discountPct(b) - discountPct(a));
    else list.sort((a, b) => (Number(b.sold || 0) - Number(a.sold || 0)) || (Number(b.featured) - Number(a.featured)) || (b.createdAt - a.createdAt));

    const total = list.length;
    const pages = Math.max(1, Math.ceil(total / perPage));
    const cur = Math.min(page, pages);
    const slice = list.slice((cur - 1) * perPage, cur * perPage);
    const title = flash ? 'Flash Deals' : term ? 'Search: “' + term + '”' : category ? catTitle(category) : 'All Products';
    const sub = flash ? 'Limited-time offers while stocks last.' : category ? 'Browse our ' + catTitle(category).toLowerCase() + ' collection.' : term ? 'Showing results that match your search.' : 'Everything in the RYZORA store, in one place.';

    const url = (over) => {
      const p = new URLSearchParams();
      const merged = Object.assign({ category, q: term, sort, flash: flash ? '1' : '', page: '' }, over);
      Object.keys(merged).forEach((k) => { if (merged[k] !== '' && merged[k] != null) p.set(k, merged[k]); });
      const s = p.toString();
      return '#/shop' + (s ? '?' + s : '');
    };
    const catCount = (name) => store.products.filter((p) => p.category === name).length;

    $('#view').innerHTML = `
      <div class="page-head">
        <div class="container">
          <div class="crumbs"><a href="#/">Home</a>${icon('chevron-right')}<span>${esc(title)}</span></div>
          <h1>${esc(title)}</h1>
          <p>${esc(sub)}</p>
        </div>
      </div>
      <div class="container shop-layout">
        <aside class="filter-card">
          <h4>Categories</h4>
          <ul class="filter-list">
            <li><a href="${url({ category: '', page: '' })}"><button class="${!category && !flash ? 'active' : ''}">All Products <span>${store.products.length}</span></button></a></li>
            ${store.categories.map((c) => `<li><a href="${url({ category: c.name, page: '', flash: '' })}"><button class="${category === c.name ? 'active' : ''}">${esc(c.title || c.name)} <span>${catCount(c.name)}</span></button></a></li>`).join('')}
          </ul>
          <div class="f-sep"></div>
          <h4>Offers</h4>
          <ul class="filter-list"><li><a href="${url({ flash: flash ? '' : '1', page: '' })}"><button class="${flash ? 'active' : ''}">${icon('flame')} Flash Deals <span>${store.products.filter((p) => p.flashSale).length}</span></button></a></li></ul>
        </aside>
        <div>
          <div class="shop-toolbar">
            <span class="count"><b>${total}</b> ${total === 1 ? 'product' : 'products'} found${term ? ` for “${esc(term)}”` : ''}</span>
            <label class="sort-box">Sort by
              <select id="sort-select">
                <option value="popular" ${sort === 'popular' ? 'selected' : ''}>Popular</option>
                <option value="new" ${sort === 'new' ? 'selected' : ''}>Newest first</option>
                <option value="price-asc" ${sort === 'price-asc' ? 'selected' : ''}>Price: low to high</option>
                <option value="price-desc" ${sort === 'price-desc' ? 'selected' : ''}>Price: high to low</option>
                <option value="discount" ${sort === 'discount' ? 'selected' : ''}>Biggest discount</option>
              </select>
            </label>
          </div>
          ${slice.length ? `<div class="product-grid shop-grid">${slice.map(productCard).join('')}</div>` : `<div class="empty-box" style="background:#fff;border:1px solid var(--line);border-radius:20px"><div class="e-ico">${icon('search')}</div><b>No products found</b><p>Try a different search or browse all products.</p><a class="btn btn-primary btn-sm" href="#/shop">Browse all products</a></div>`}
          ${pages > 1 ? `<div class="pagination">${Array.from({ length: pages }, (_, i) => `<a href="${url({ page: i + 1 })}"><button class="${cur === i + 1 ? 'active' : ''}">${i + 1}</button></a>`).join('')}</div>` : ''}
        </div>
      </div>`;

    const sel = $('#sort-select');
    if (sel) sel.addEventListener('change', () => { go(url({ sort: sel.value, page: '' })); });
  }

  /* ---------- product view ---------- */
  function viewProduct(slug) {
    const p = store.products.find((x) => x.slug === slug);
    if (!p) return viewNotFound();
    const off = discountPct(p);
    const cat = store.categories.find((c) => c.name === p.category);
    const related = store.products.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4);
    const freeAt = Number(store.settings.freeShippingThreshold || 1000);
    const s = store.settings;
    document.title = p.name + ' — ' + (s.storeName || 'RYZORA');

    $('#view').innerHTML = `
      <div class="container pd-wrap">
        <div class="crumbs"><a href="#/">Home</a>${icon('chevron-right')}<a href="#/shop">Shop</a>${icon('chevron-right')}<a href="#/shop?category=${encodeURIComponent(p.category)}">${esc(catTitle(p.category))}</a>${icon('chevron-right')}<span>${esc(p.name)}</span></div>
        <div class="pd-grid">
          <div class="pd-gallery">
            <div class="pd-main">
              <img src="${esc(p.image)}" alt="${esc(p.name)}">
              ${off ? `<span class="p-badge">-${off}% OFF</span>` : (p.featured ? '<span class="p-badge dark">Popular</span>' : '')}
            </div>
            <div class="pd-perks">
              <div class="pd-perk">${icon('truck')}<span>Delivery in 2–4 days</span></div>
              <div class="pd-perk">${icon('cash')}<span>Cash on Delivery</span></div>
              <div class="pd-perk">${icon('shield')}<span>Genuine product</span></div>
            </div>
          </div>
          <div class="pd-info">
            <div class="pd-meta"><span>${esc(p.brand)}</span><em>·</em><span>${esc(catTitle(p.category))}</span><em>·</em><em>SKU ${esc(p.sku)}</em></div>
            <h1>${esc(p.name)}</h1>
            <div class="pd-stockline ${p.stock < 1 ? 'out' : ''}"><span class="dot"></span>${p.stock < 1 ? 'Out of stock' : (p.stock <= 5 ? 'Hurry! Only ' + p.stock + ' left in stock' : 'In stock · ' + p.stock + ' pcs available')}</div>
            <div class="pd-price-row">
              <span class="pd-price">${money(p.price)}</span>
              ${p.oldPrice > p.price ? `<span class="pd-old">${money(p.oldPrice)}</span><span class="pd-off">Save ${money(p.oldPrice - p.price)} (${off}%)</span>` : ''}
            </div>
            <p class="pd-desc">${esc(p.description)}</p>
            <div class="pd-buy">
              <span class="qty"><button data-pd-step="-1" aria-label="Decrease">${icon('minus')}</button><span data-pd-qty data-id="${esc(p.id)}">1</span><button data-pd-step="1" aria-label="Increase">${icon('plus')}</button></span>
              <button class="btn btn-primary" data-add="${esc(p.id)}" data-qty="1" data-qty-from-pd ${p.stock < 1 ? 'disabled' : ''}>${icon('bag')} Add to Cart</button>
              <button class="btn btn-dark" data-buy="${esc(p.id)}" ${p.stock < 1 ? 'disabled' : ''}>Buy Now ${icon('arrow-right')}</button>
            </div>
            <div class="pd-block">
              <h3>Delivery & Payment</h3>
              <ul class="deliver-list">
                <li>${icon('truck')}<span>Free delivery on orders over <b>${money(freeAt)}</b>. Inside Dhaka ${money(s.shippingFeeDhaka)}, outside Dhaka ${money(s.shippingFeeOutside)}.</span></li>
                <li>${icon('cash')}<span>Cash on Delivery, bKash and Nagad accepted.</span></li>
                <li>${icon('headset')}<span>Need help? Call or WhatsApp <b>${esc(s.phone || '')}</b>.</span></li>
              </ul>
            </div>
            <div class="pd-block">
              <h3>Product Details</h3>
              <div class="pd-specs">
                <div><span>Brand</span><b>${esc(p.brand)}</b></div>
                <div><span>SKU</span><b>${esc(p.sku)}</b></div>
                <div><span>Category</span><b>${esc(catTitle(p.category))}</b></div>
                <div><span>Availability</span><b>${p.stock < 1 ? 'Out of stock' : p.stock + ' in stock'}</b></div>
              </div>
              <p style="margin-top:12px">${esc(p.description)}</p>
            </div>
          </div>
        </div>
      </div>
      ${related.length ? `<section class="section"><div class="container">${sectionHead('You may also like', 'Related Products', '', '#/shop?category=' + encodeURIComponent(p.category), 'View category')}<div class="product-grid">${related.map(productCard).join('')}</div></div></section>` : ''}`;

  }

  /* ---------- cart view ---------- */
  function viewCart() {
    document.title = 'Your Cart — ' + (store.settings.storeName || 'RYZORA');
    const lines = cartLines();
    if (!lines.length) {
      $('#view').innerHTML = `<div class="page-head"><div class="container"><div class="crumbs"><a href="#/">Home</a>${icon('chevron-right')}<span>Cart</span></div><h1>Your Cart</h1></div></div>
        <div class="container"><div class="empty-box" style="background:#fff;border:1px solid var(--line);border-radius:20px;margin-top:32px"><div class="e-ico">${icon('bag')}</div><b>Your cart is empty</b><p>Looks like you have not added anything yet.</p><a class="btn btn-primary" href="#/shop">Start shopping ${icon('arrow-right')}</a></div></div>`;
      return;
    }
    const sub = cartSubtotal();
    const freeAt = Number(store.settings.freeShippingThreshold || 0);
    const left = freeAt - sub;
    const pct = freeAt > 0 ? Math.min(100, Math.round((sub / freeAt) * 100)) : 100;
    $('#view').innerHTML = `
      <div class="page-head"><div class="container"><div class="crumbs"><a href="#/">Home</a>${icon('chevron-right')}<span>Cart</span></div><h1>Shopping Cart</h1><p>${cartCount()} ${cartCount() === 1 ? 'item' : 'items'} in your cart</p></div></div>
      <div class="container cart-layout">
        <div class="cart-box">
          ${lines.map(({ line, product: p }) => `<div class="cart-line">
            <a href="#/product/${esc(p.slug)}"><img src="${esc(p.image)}" alt="${esc(p.name)}"></a>
            <div>
              <div class="cl-brand">${esc(p.brand)}</div>
              <a href="#/product/${esc(p.slug)}" class="cl-name">${esc(p.name)}</a>
              <div class="cl-unit">${money(p.price)} each${p.oldPrice > p.price ? ' · <s>' + money(p.oldPrice) + '</s>' : ''}</div>
            </div>
            <div class="cl-right">
              <span class="cl-total">${money(p.price * line.qty)}</span>
              <span class="cl-tools">
                <span class="qty"><button data-dec="${esc(p.id)}" aria-label="Decrease">${icon('minus')}</button><span>${line.qty}</span><button data-inc="${esc(p.id)}" aria-label="Increase">${icon('plus')}</button></span>
                <button class="mini-del" data-remove="${esc(p.id)}" aria-label="Remove">${icon('trash')}</button>
              </span>
            </div>
          </div>`).join('')}
        </div>
        <aside class="summary">
          <h3>Order Summary</h3>
          ${freeAt > 0 ? `<div class="free-bar">${left > 0 ? 'Add <b>' + money(left) + '</b> more for <b>free delivery</b>' : '🎉 You unlocked <b>free delivery</b>!'}<div class="track"><i style="width:${pct}%"></i></div></div>` : ''}
          <div class="sum-row"><span>Subtotal</span><span>${money(sub)}</span></div>
          <div class="sum-row"><span>Delivery</span><span>${left <= 0 && freeAt > 0 ? 'Free' : 'From ' + money(Math.min(Number(store.settings.shippingFeeDhaka || 0), Number(store.settings.shippingFeeOutside || 0)))}</span></div>
          <div class="sum-row total"><span>Total</span><b>${money(sub + (left <= 0 && freeAt > 0 ? 0 : Number(store.settings.shippingFeeDhaka || 0)))}</b></div>
          <a href="#/checkout" class="btn btn-primary btn-block">Proceed to Checkout ${icon('arrow-right')}</a>
          <a href="#/shop" class="btn btn-ghost btn-block btn-sm">Continue shopping</a>
          <div class="sum-note">${icon('shield')}<span>Exact delivery charge is shown on the checkout page, based on your area.</span></div>
        </aside>
      </div>`;
  }

  /* ---------- checkout view ---------- */
  function viewCheckout() {
    document.title = 'Checkout — ' + (store.settings.storeName || 'RYZORA');
    const lines = cartLines();
    if (!lines.length) {
      $('#view').innerHTML = `<div class="page-head"><div class="container"><div class="crumbs"><a href="#/">Home</a>${icon('chevron-right')}<span>Checkout</span></div><h1>Checkout</h1></div></div>
        <div class="container"><div class="empty-box" style="background:#fff;border:1px solid var(--line);border-radius:20px;margin-top:32px"><div class="e-ico">${icon('bag')}</div><b>Your cart is empty</b><p>Add a product before checking out.</p><a class="btn btn-primary" href="#/shop">Browse products</a></div></div>`;
      return;
    }
    const s = store.settings;
    const saved = (() => { try { return JSON.parse(localStorage.getItem('ryzora_customer') || '{}'); } catch (e) { return {}; } })();
    const sub = cartSubtotal();
    const freeAt = Number(s.freeShippingThreshold || 0);
    const free = freeAt > 0 && sub >= freeAt;
    const shipDhaka = free ? 0 : Number(s.shippingFeeDhaka || 0);
    const shipOut = free ? 0 : Number(s.shippingFeeOutside || 0);

    $('#view').innerHTML = `
      <div class="page-head"><div class="container"><div class="crumbs"><a href="#/cart">Cart</a>${icon('chevron-right')}<span>Checkout</span></div><h1>Checkout</h1><p>Almost there — fill in your delivery details below.</p></div></div>
      <form class="container checkout-layout" id="checkout-form" novalidate>
        <div>
          <div id="co-error"></div>
          <div class="form-card">
            <h3><i>1</i> Contact Information</h3><p class="fh">We will call or SMS you to confirm the order.</p>
            <div class="form-grid">
              <div class="field"><label for="co-name">Full Name <span>*</span></label><input id="co-name" name="name" value="${esc(saved.name || '')}" placeholder="Your full name" autocomplete="name"></div>
              <div class="field"><label for="co-phone">Mobile Number <span>*</span></label><input id="co-phone" name="phone" value="${esc(saved.phone || '')}" placeholder="01XXXXXXXXX" inputmode="tel" autocomplete="tel"><span class="hint">Used to confirm your order and track it.</span></div>
            </div>
          </div>
          <div class="form-card">
            <h3><i>2</i> Delivery Address</h3><p class="fh">Choose your area, then write your full address.</p>
            <div class="opt-grid" style="margin-bottom:16px">
              <label class="opt-card"><input type="radio" name="zone" value="dhaka" checked><span class="radio"></span><span><b>Inside Dhaka / Chattogram</b><small>Delivery charge ${shipDhaka === 0 ? 'FREE' : money(shipDhaka)}${free ? ' (free over ' + money(freeAt) + ')' : ''}</small></span></label>
              <label class="opt-card"><input type="radio" name="zone" value="outside"><span class="radio"></span><span><b>Outside Dhaka / Chattogram</b><small>Delivery charge ${shipOut === 0 ? 'FREE' : money(shipOut)}${free ? ' (free over ' + money(freeAt) + ')' : ''}</small></span></label>
            </div>
            <div class="form-grid">
              <div class="field full"><label for="co-address">Full Address <span>*</span></label><textarea id="co-address" name="address" placeholder="House / Road / Area / Landmark">${esc(saved.address || '')}</textarea></div>
              <div class="field"><label for="co-city">City / District <span>*</span></label><input id="co-city" name="city" value="${esc(saved.city || '')}" placeholder="e.g. Chattogram"></div>
              <div class="field"><label for="co-note">Order Note (optional)</label><input id="co-note" name="note" placeholder="e.g. call before delivery"></div>
            </div>
          </div>
          <div class="form-card">
            <h3><i>3</i> Payment Method</h3><p class="fh">Pay when the product reaches you, or send money in advance.</p>
            <div class="opt-grid">
              <label class="opt-card"><input type="radio" name="payment" value="cod" checked><span class="radio"></span><span class="pay-dot cod">COD</span><span><b>Cash on Delivery</b><small>Pay the courier when you receive the parcel.</small></span></label>
              <label class="opt-card"><input type="radio" name="payment" value="bkash"><span class="radio"></span><span class="pay-dot bkash">bKash</span><span><b>bKash</b><small>Send Money or Pay online in advance.</small></span></label>
              <label class="opt-card"><input type="radio" name="payment" value="nagad"><span class="radio"></span><span class="pay-dot nagad">Nagad</span><span><b>Nagad</b><small>Send Money in advance to confirm faster.</small></span></label>
            </div>
            <div id="pay-note"></div>
          </div>
        </div>
        <aside class="summary">
          <h3>Your Order</h3>
          <div class="co-items">${lines.map(({ line, product: p }) => `<div class="co-item"><img src="${esc(p.image)}" alt="${esc(p.name)}"><span class="ci-name">${esc(p.name)}<small>Qty: ${line.qty}</small></span><span class="ci-price">${money(p.price * line.qty)}</span></div>`).join('')}</div>
          <div class="sum-row"><span>Subtotal</span><span>${money(sub)}</span></div>
          <div class="sum-row"><span>Delivery</span><span id="co-ship-label">${shipDhaka === 0 ? 'Free' : money(shipDhaka)}</span></div>
          <div class="sum-row total"><span>Total</span><b id="co-total">${money(sub + shipDhaka)}</b></div>
          <button type="submit" class="btn btn-primary btn-block" id="co-submit">Place Order ${icon('check')}</button>
          <div class="sum-note">${icon('shield')}<span>Your details are only used to deliver this order.</span></div>
        </aside>
      </form>`;

    const form = $('#checkout-form');
    const shipByZone = { dhaka: shipDhaka, outside: shipOut };
    const refreshSummary = () => {
      const zone = form.querySelector('input[name="zone"]:checked').value;
      const ship = shipByZone[zone];
      $('#co-ship-label').textContent = ship === 0 ? 'Free' : money(ship);
      $('#co-total').textContent = money(sub + ship);
    };
    form.querySelectorAll('input[name="zone"]').forEach((el) => el.addEventListener('change', refreshSummary));
    const refreshPayNote = () => {
      const pay = form.querySelector('input[name="payment"]:checked').value;
      const box = $('#pay-note');
      if (pay === 'bkash') box.innerHTML = `<div class="pay-note">Send <b>${money(sub + shipByZone[form.querySelector('input[name="zone"]:checked').value])}</b> to bKash <b>${esc(s.bkashNumber || s.phone || '')}</b> (Send Money) and write your mobile number in the reference. We confirm your order by phone.</div>`;
      else if (pay === 'nagad') box.innerHTML = `<div class="pay-note">Send <b>${money(sub + shipByZone[form.querySelector('input[name="zone"]:checked').value])}</b> to Nagad <b>${esc(s.nagadNumber || s.phone || '')}</b> (Send Money) and write your mobile number in the reference. We confirm your order by phone.</div>`;
      else box.innerHTML = '';
    };
    form.querySelectorAll('input[name="payment"]').forEach((el) => el.addEventListener('change', refreshPayNote));
    form.addEventListener('change', (e) => { if (e.target.name === 'zone') refreshPayNote(); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = $('#co-error');
      errBox.innerHTML = '';
      const fd = new FormData(form);
      const customer = { name: String(fd.get('name') || '').trim(), phone: String(fd.get('phone') || '').trim(), address: String(fd.get('address') || '').trim(), city: String(fd.get('city') || '').trim() };
      const zone = fd.get('zone'), paymentMethod = fd.get('payment'), note = String(fd.get('note') || '').trim();
      if (customer.name.length < 2) return showCoError('Please enter your full name.');
      if (!/^(?:\+?880|0)1[3-9]\d{8}$/.test(customer.phone.replace(/[\s-]/g, ''))) return showCoError('Please enter a valid mobile number, e.g. 01886996632.');
      if (customer.address.length < 5) return showCoError('Please enter your full delivery address.');
      if (customer.city.length < 2) return showCoError('Please enter your city or district.');
      const btn = $('#co-submit');
      btn.disabled = true; btn.textContent = 'Placing order…';
      try {
        const res = await api('/api/orders', { method: 'POST', body: { customer, zone, paymentMethod, note, items: cart.map((l) => ({ id: l.id, qty: l.qty })) } });
        localStorage.setItem('ryzora_customer', JSON.stringify(customer));
        sessionStorage.setItem('ryzora_last_order', JSON.stringify({ code: res.code, total: res.total, paymentMethod, name: customer.name, phone: customer.phone }));
        clearCart();
        go('#/success');
      } catch (err) {
        showCoError(err.message);
        btn.disabled = false; btn.innerHTML = 'Place Order ' + icon('check');
      }
    });
    function showCoError(msg) {
      $('#co-error').innerHTML = `<div class="form-err">${icon('alert')}<span>${esc(msg)}</span></div>`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  /* ---------- success view ---------- */
  function viewSuccess() {
    let info = null;
    try { info = JSON.parse(sessionStorage.getItem('ryzora_last_order') || 'null'); } catch (e) { info = null; }
    if (!info) { go('#/'); return; }
    const payLabel = { cod: 'Cash on Delivery', bkash: 'bKash', nagad: 'Nagad' }[info.paymentMethod] || 'Cash on Delivery';
    $('#view').innerHTML = `
      <div class="container">
        <div class="success-wrap">
          <div class="success-ico">${icon('check')}</div>
          <h1>Thank you, ${esc(info.name.split(' ')[0])}!</h1>
          <p>Your order has been placed successfully. Our team will call you to confirm it.</p>
          <div class="success-code"><span>${esc(info.code)}</span><button data-copy="${esc(info.code)}" aria-label="Copy order ID" style="display:inline-flex">${icon('copy')}</button></div>
          <div class="success-info">
            <div><span>Order Total</span><b>${money(info.total)}</b></div>
            <div><span>Payment</span><b>${esc(payLabel)}</b></div>
            <div><span>Mobile</span><b>${esc(info.phone)}</b></div>
          </div>
          ${info.paymentMethod !== 'cod' ? `<p style="font-size:13.5px;margin:-10px 0 22px">Please complete the ${esc(payLabel)} payment to <b>${esc(payLabel === 'bKash' ? (store.settings.bkashNumber || store.settings.phone) : (store.settings.nagadNumber || store.settings.phone))}</b> and keep the transaction ID ready. We will confirm by phone.</p>` : ''}
          <div class="btn-row">
            <a class="btn btn-primary" href="#/track?code=${encodeURIComponent(info.code)}">${icon('truck')} Track Order</a>
            <a class="btn btn-ghost" href="#/shop">Continue Shopping</a>
          </div>
        </div>
      </div>`;
    sessionStorage.setItem('ryzora_track_prefill', JSON.stringify({ code: info.code, phone: info.phone }));
  }

  /* ---------- track view ---------- */
  function viewTrack(query) {
    document.title = 'Track Order — ' + (store.settings.storeName || 'RYZORA');
    const pre = (() => { try { return JSON.parse(sessionStorage.getItem('ryzora_track_prefill') || '{}'); } catch (e) { return {}; } })();
    const code = (query && query.code) || pre.code || '';
    const phone = pre.phone || '';
    $('#view').innerHTML = `
      <div class="page-head"><div class="container"><div class="crumbs"><a href="#/">Home</a>${icon('chevron-right')}<span>Track Order</span></div><h1>Track Your Order</h1><p>Enter your order ID and the mobile number used at checkout.</p></div></div>
      <div class="container track-wrap">
        <form class="track-form" id="track-form" novalidate>
          <div class="form-grid">
            <div class="field"><label for="tr-code">Order ID <span>*</span></label><input id="tr-code" placeholder="e.g. RYZ-261225-1234" value="${esc(code)}" autocomplete="off"></div>
            <div class="field"><label for="tr-phone">Mobile Number <span>*</span></label><input id="tr-phone" placeholder="01XXXXXXXXX" value="${esc(phone)}" inputmode="tel"></div>
            <button type="submit" class="btn btn-primary" style="height:47px">${icon('search')} Track</button>
          </div>
        </form>
        <div id="track-result"></div>
      </div>`;
    const form = $('#track-form');
    const run = async () => {
      const c = $('#tr-code').value.trim(), p = $('#tr-phone').value.trim();
      const box = $('#track-result');
      if (!c || !p) { box.innerHTML = `<div class="track-result"><div class="form-err">${icon('alert')}<span>Please enter both your order ID and mobile number.</span></div></div>`; return; }
      box.innerHTML = '<div class="track-result"><p style="color:var(--muted);font-size:14px">Checking your order…</p></div>';
      try {
        const res = await api('/api/track?code=' + encodeURIComponent(c) + '&phone=' + encodeURIComponent(p));
        box.innerHTML = renderTrackResult(res.order);
      } catch (err) {
        box.innerHTML = `<div class="track-result"><div class="form-err">${icon('alert')}<span>${esc(err.message)}</span></div></div>`;
      }
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
    if (code && phone) run();
  }

  function renderTrackResult(o) {
    const steps = [['pending', 'Order placed', 'We received your order.'], ['confirmed', 'Order confirmed', 'Confirmed by phone.'], ['processing', 'Being packed', 'Your items are being prepared.'], ['shipped', 'Handed to courier', 'On the way to you.'], ['delivered', 'Delivered', 'Product delivered. Enjoy!']];
    const times = {};
    (o.timeline || []).forEach((t) => { if (!times[t.status]) times[t.status] = t.at; });
    const cancelled = o.status === 'cancelled';
    const order = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
    const curIdx = cancelled ? order.indexOf((o.timeline || []).filter((t) => t.status !== 'cancelled').map((t) => t.status).pop() || 'pending') : order.indexOf(o.status);
    const fmt = (ts) => ts ? new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    const payLabel = { cod: 'Cash on Delivery', bkash: 'bKash', nagad: 'Nagad' }[o.paymentMethod] || o.paymentMethod;
    return `<div class="track-result">
      <div class="tr-head">
        <div><b>${esc(o.code)}</b><small>Placed on ${fmt(o.createdAt)} · ${esc(o.customer.name)}</small></div>
        <span class="status-pill st-${esc(o.status)}">${esc(o.status)}</span>
      </div>
      <div class="timeline">
        ${steps.map((s, i) => {
          const done = i <= curIdx && !(cancelled && i > curIdx);
          const now = i === curIdx && !cancelled;
          return `<div class="tl-step ${done ? 'done' : ''} ${now ? 'now' : ''}"><span class="tl-dot">${icon('check')}</span><div><b>${esc(s[1])}</b><span>${done && times[s[0]] ? fmt(times[s[0]]) : esc(s[2])}</span></div></div>`;
        }).join('')}
        ${cancelled ? `<div class="tl-step cancel done"><span class="tl-dot">${icon('x')}</span><div><b>Order cancelled</b><span>${times.cancelled ? fmt(times.cancelled) : 'This order was cancelled.'}</span></div></div>` : ''}
      </div>
      <div class="tr-items">
        <div class="co-items">${o.items.map((it) => `<div class="co-item"><img src="${esc(it.image)}" alt="${esc(it.name)}"><span class="ci-name">${esc(it.name)}<small>Qty: ${it.qty} × ${money(it.price)}</small></span><span class="ci-price">${money(it.price * it.qty)}</span></div>`).join('')}</div>
        <div class="sum-row"><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
        <div class="sum-row"><span>Delivery (${o.customer.zone === 'dhaka' ? 'Inside Dhaka / Chattogram' : 'Outside Dhaka / Chattogram'})</span><span>${o.shipping === 0 ? 'Free' : money(o.shipping)}</span></div>
        <div class="sum-row"><span>Payment method</span><span>${esc(payLabel)}</span></div>
        <div class="sum-row total"><span>Total</span><b>${money(o.total)}</b></div>
      </div>
    </div>`;
  }

  /* ---------- static pages ---------- */
  const PAGES = {
    about: { title: 'About RYZORA', body: `<p><b>RYZORA</b> is a trusted online store in Bangladesh for chargers, power banks, earbuds, headphones, routers and everyday gadgets. Our slogan is <b>Smart Choice. Better Life.</b></p><h2>What we promise</h2><ul><li>Genuine products from brands you know — Hoco, Oraimo, Anker, Baseus, TP-Link, Tenda, Sannai and more.</li><li>Honest prices with regular flash deals.</li><li>Cash on delivery across all 64 districts.</li><li>Friendly support by phone and WhatsApp.</li></ul><h2>Visit our shop</h2><p>{{address}}</p>` },
    contact: { title: 'Contact Us', body: `<p>Have a question about a product or an order? Our team is ready to help every day, 10:00 AM – 10:00 PM.</p><ul><li><b>Phone / WhatsApp:</b> {{phone}}</li><li><b>Hotline:</b> {{hotline}}</li><li><b>Email:</b> {{email}}</li><li><b>Shop address:</b> {{address}}</li></ul><h2>Need to track an order?</h2><p>Use the <a href="#/track" style="color:var(--brand-dark);font-weight:700">Track Order</a> page with your order ID and mobile number.</p>` },
    delivery: { title: 'Delivery Information', body: `<h2>Where do we deliver?</h2><p>We deliver to all 64 districts of Bangladesh.</p><h2>Delivery time</h2><ul><li>Inside Dhaka and Chattogram: 1–2 working days.</li><li>Outside Dhaka and Chattogram: 2–4 working days.</li></ul><h2>Delivery charge</h2><ul><li>Inside Dhaka / Chattogram: {{shipDhaka}}</li><li>Outside Dhaka / Chattogram: {{shipOutside}}</li><li><b>Free delivery</b> on orders over {{freeAt}}.</li></ul><h2>Cash on Delivery</h2><p>You can pay the courier when the parcel reaches you. We also accept bKash and Nagad in advance.</p>` },
    returns: { title: 'Returns & Refunds', body: `<h2>7-day return window</h2><p>If you receive a damaged or wrong product, contact us within 24 hours of delivery with an unboxing video or clear photos.</p><h2>Conditions</h2><ul><li>The product must be unused and in its original packaging.</li><li>Box, accessories and tags must be complete.</li><li>Manufacturing defects are covered as per the brand warranty.</li></ul><h2>Refund method</h2><p>Once the returned product is checked, we send the refund by bKash or Nagad within 3–5 working days.</p>` },
    privacy: { title: 'Privacy Policy', body: `<p>We respect your privacy. RYZORA only collects the information needed to process and deliver your order.</p><h2>What we collect</h2><ul><li>Your name, mobile number and delivery address.</li><li>Order details such as items, quantity and payment method.</li></ul><h2>How we use it</h2><p>We use your details to confirm orders, arrange delivery and provide support. We never sell your data to anyone.</p><p>Questions? Email {{email}}.</p>` },
    terms: { title: 'Terms of Service', body: `<p>By placing an order on RYZORA you agree to these terms.</p><h2>Orders</h2><ul><li>All orders are confirmed by phone before dispatch.</li><li>We may cancel an order if a product is out of stock or the delivery address is not reachable.</li><li>Prices and offers can change without notice.</li></ul><h2>Product images</h2><p>Product photos are for illustration. Colours may look slightly different on your screen.</p><h2>Contact</h2><p>For any question about these terms, call {{phone}} or email {{email}}.</p>` },
  };
  function viewStatic(key) {
    const pg = PAGES[key] || PAGES.about;
    const s = store.settings;
    const rep = (str) => str.replace(/{{address}}/g, esc(s.address || '')).replace(/{{phone}}/g, esc(s.phone || '')).replace(/{{hotline}}/g, esc(s.hotline || '')).replace(/{{email}}/g, esc(s.email || '')).replace(/{{shipDhaka}}/g, money(s.shippingFeeDhaka)).replace(/{{shipOutside}}/g, money(s.shippingFeeOutside)).replace(/{{freeAt}}/g, money(s.freeShippingThreshold));
    document.title = pg.title + ' — ' + (s.storeName || 'RYZORA');
    $('#view').innerHTML = `<div class="page-head"><div class="container"><div class="crumbs"><a href="#/">Home</a>${icon('chevron-right')}<span>${esc(pg.title)}</span></div><h1>${esc(pg.title)}</h1></div></div>
      <div class="container"><div class="prose">${rep(pg.body)}</div></div>`;
  }

  /* ---------- init ---------- */
  async function boot() {
    try {
      const data = await api('/api/store');
      store.settings = data.settings; store.categories = data.categories; store.products = data.products;
    } catch (e) {
      $('#view').innerHTML = '<div class="container"><div class="empty-box"><div class="e-ico">' + icon('alert') + '</div><b>Store is not reachable</b><p>' + esc(e.message) + '</p></div></div>';
      return;
    }
    // drop cart lines for removed products
    const ids = new Set(store.products.map((p) => p.id));
    const before = cart.length;
    cart = cart.filter((l) => ids.has(l.id));
    if (cart.length !== before) localStorage.setItem(CART_KEY, JSON.stringify(cart));
    renderChrome();
    syncCartUI();
    window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); highlightNav(); });
    render();
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-add]');
    if (t) {
      const pdQty = t.hasAttribute('data-qty-from-pd') ? $('[data-pd-qty]') : null;
      addToCart(t.getAttribute('data-add'), pdQty ? Number(pdQty.textContent) : Number(t.getAttribute('data-qty') || 1));
      return;
    }
    const buy = e.target.closest('[data-buy]');
    if (buy) { const id = buy.getAttribute('data-buy'); const q = $('[data-pd-qty]'); addToCart(id, q ? Number(q.textContent) : 1, true); go('#/checkout'); return; }
    const inc = e.target.closest('[data-inc]'); if (inc) { const id = inc.getAttribute('data-inc'); const l = cart.find((x) => x.id === id); if (l) setQty(id, l.qty + 1); return; }
    const dec = e.target.closest('[data-dec]'); if (dec) { const id = dec.getAttribute('data-dec'); const l = cart.find((x) => x.id === id); if (l) setQty(id, l.qty - 1); return; }
    const rem = e.target.closest('[data-remove]'); if (rem) { removeLine(rem.getAttribute('data-remove')); return; }
    if (e.target.closest('[data-close-drawer]')) { closeDrawer(); return; }
    const copy = e.target.closest('[data-copy]'); if (copy) { navigator.clipboard && navigator.clipboard.writeText(copy.getAttribute('data-copy')).then(() => toast('Copied')); return; }
    const qtyBtn = e.target.closest('[data-pd-step]');
    if (qtyBtn) {
      const el = $('[data-pd-qty]'); if (!el) return;
      const p = findProduct(el.getAttribute('data-id'));
      let v = Number(el.textContent) + Number(qtyBtn.getAttribute('data-pd-step'));
      v = Math.max(1, Math.min(p ? p.stock : 99, v));
      el.textContent = v;
      return;
    }
  });

  $('#cart-open').addEventListener('click', openDrawer);
  $('#drawer-close').addEventListener('click', closeDrawer);
  $('#drawer-overlay').addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });
  $('#menu-toggle').addEventListener('click', () => $('#nav-row').classList.toggle('open'));
  $('#search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('#search-input').value.trim();
    $('#nav-row').classList.remove('open');
    go(q ? '#/shop?q=' + encodeURIComponent(q) : '#/shop');
  });

  boot();
})();
