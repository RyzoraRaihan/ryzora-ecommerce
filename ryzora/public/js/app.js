/* RYZORA storefront app — vanilla SPA */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '৳' + Math.round(Number(n) || 0).toLocaleString('en-IN');
  const CART_KEY = 'ryzora_cart_v2';
  const STATUS_LABEL = { pending: 'Order placed', confirmed: 'Confirmed', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };

  let store = null;
  let cart = loadCart();
  let lastOrder = null;

  function loadCart() {
    try { const c = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); return Array.isArray(c) ? c : []; } catch (e) { return []; }
  }
  function saveCart() { localStorage.setItem(CART_KEY, JSON.stringify(cart)); syncCart(); }

  function product(id) { return store.products.find((p) => p.id === id); }
  function discount(p) { return p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0; }
  function cartCount() { return cart.reduce((s, l) => s + l.qty, 0); }
  function cartLines() {
    return cart.map((l) => ({ ...l, p: product(l.id) })).filter((l) => l.p);
  }
  function subtotal() { return cartLines().reduce((s, l) => s + l.p.price * l.qty, 0); }
  function shippingFor(sub, zone) {
    const s = store.settings;
    if (sub >= Number(s.freeShippingThreshold)) return 0;
    return zone === 'dhaka' ? Number(s.shippingFeeDhaka) : Number(s.shippingFeeOutside);
  }

  /* keep stored cart valid against live products */
  function syncCart() {
    if (!store) return;
    let changed = false;
    cart = cart.filter((l) => {
      const p = product(l.id);
      if (!p) { changed = true; return false; }
      const max = Math.max(1, p.stock);
      if (l.qty > max) { l.qty = max; changed = true; }
      return true;
    });
    if (changed) localStorage.setItem(CART_KEY, JSON.stringify(cart));
    const el = $('#cart-count');
    if (el) el.textContent = cartCount();
  }

  function toast(msg, type) {
    const wrap = $('#toast-wrap');
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'err' ? ' err' : '');
    el.innerHTML = (type === 'err' ? icon('close') : icon('check')) + esc(msg);
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  function addToCart(id, qty) {
    const p = product(id);
    if (!p) return;
    qty = Math.max(1, Math.floor(qty || 1));
    if (p.stock < 1) { toast('This product is out of stock.', 'err'); return; }
    const line = cart.find((l) => l.id === id);
    const next = (line ? line.qty : 0) + qty;
    if (next > p.stock) { toast(`Only ${p.stock} pcs available.`, 'err'); if (line) line.qty = p.stock; saveCart(); render(); return; }
    if (line) line.qty = next; else cart.push({ id, qty });
    saveCart();
    toast(`${p.name} added to cart`);
    render();
  }

  /* ---------- shared UI ---------- */
  function renderChrome() {
    const s = store.settings;
    document.title = 'RYZORA — ' + (s.tagline || 'Smart Choice. Better Life.');
    $('#announce').innerHTML = esc(s.announcement || '');
    $('#search-ico').innerHTML = icon('search');
    $('#track-link').innerHTML = icon('truck') + '<span class="h-label">Track Order</span>';
    $('#cart-open').innerHTML = icon('cart') + '<span class="h-label">Cart</span><span class="cart-count" id="cart-count">' + cartCount() + '</span>';
    $('#menu-toggle').innerHTML = icon('menu');

    const hash = location.hash || '#/';
    const activeCat = (hash.match(/[?&]cat=([^&]+)/) || [])[1];
    const links = [
      `<a href="#/shop" class="${hash === '#/shop' && !activeCat ? 'on' : ''}">All Products</a>`,
      `<a href="#/shop?deal=1" class="hot ${/[?&]deal=1/.test(hash) ? 'on' : ''}">Flash Deals</a>`,
      ...store.categories.map((c) => `<a href="#/shop?cat=${encodeURIComponent(c.name)}" class="${activeCat === c.name ? 'on' : ''}">${esc(c.title || c.name)}</a>`),
    ];
    $('#nav-links').innerHTML = links.join('');

    const year = new Date().getFullYear();
    $('#site-footer').innerHTML = `
      <div class="container">
        <div class="f-top">
          <div>
            <div class="f-brand"><span class="brand-mark">R</span><b>RYZORA</b></div>
            <p>${esc(s.tagline || '')}. Your trusted shop for chargers, power banks, audio and smart gadgets. Cash on delivery all over Bangladesh.</p>
            <div class="pay-row"><span class="pay-pill">bKash</span><span class="pay-pill">Nagad</span><span class="pay-pill">Cash on Delivery</span></div>
          </div>
          <div class="f-col">
            <h4>Shop</h4>
            <a href="#/shop">All Products</a>
            <a href="#/shop?deal=1">Flash Deals</a>
            ${store.categories.slice(0, 3).map((c) => `<a href="#/shop?cat=${encodeURIComponent(c.name)}">${esc(c.title || c.name)}</a>`).join('')}
          </div>
          <div class="f-col">
            <h4>Help</h4>
            <a href="#/track">Track Order</a>
            <a href="#/cart">Your Cart</a>
            <span>Delivery: Dhaka ${money(s.shippingFeeDhaka)} · Outside ${money(s.shippingFeeOutside)}</span>
            <span>Free delivery over ${money(s.freeShippingThreshold)}</span>
          </div>
          <div class="f-col">
            <h4>Contact</h4>
            <span>${esc(s.address || '')}</span>
            <a href="tel:${esc(s.phone)}">${icon('phone')} ${esc(s.phone || '')}</a>
            <a href="mailto:${esc(s.email)}">${esc(s.email || '')}</a>
            ${s.facebook ? `<a href="${esc(s.facebook)}" target="_blank" rel="noopener">Facebook Page</a>` : ''}
          </div>
        </div>
        <div class="f-bot">
          <span>© ${year} RYZORA. All rights reserved.</span>
          <span>Smart Choice. Better Life.</span>
        </div>
      </div>`;
  }

  function productCard(p) {
    const off = discount(p);
    const oos = p.stock < 1;
    return `<article class="p-card">
      <a class="p-thumb" href="#/product/${esc(p.slug)}" aria-label="${esc(p.name)}">
        <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">
        ${oos ? '<span class="badge oos">Out of stock</span>' : off ? `<span class="badge">-${off}%</span>` : (p.flashSale ? '<span class="badge sale">Deal</span>' : '')}
      </a>
      <div class="p-info">
        <span class="p-brand">${esc(p.brand || 'RYZORA')}</span>
        <a class="p-name" href="#/product/${esc(p.slug)}">${esc(p.name)}</a>
        <div class="p-price-row"><span class="p-price">${money(p.price)}</span>${p.oldPrice > p.price ? `<span class="p-old">${money(p.oldPrice)}</span>` : ''}</div>
        ${p.oldPrice > p.price ? `<span class="p-save">Save ${money(p.oldPrice - p.price)}</span>` : '<span class="p-sold">&nbsp;</span>'}
        <div class="p-add">
          ${oos ? '<button class="btn btn-ghost btn-sm btn-block" disabled>Out of stock</button>'
            : `<button class="btn btn-dark btn-sm btn-block" data-add="${esc(p.id)}">${icon('cart')} Add to Cart</button>`}
        </div>
      </div>
    </article>`;
  }

  function crumbs(items) {
    return `<div class="crumbs"><a href="#/">Home</a>${items.map((i) => icon('chevron-right') + (i.href ? `<a href="${i.href}">${esc(i.label)}</a>` : `<span>${esc(i.label)}</span>`)).join('')}</div>`;
  }

  /* ---------- views ---------- */
  function viewHome() {
    document.title = 'RYZORA — Smart Choice. Better Life.';
    const s = store.settings;
    const all = store.products.slice();
    const flash = all.filter((p) => p.flashSale).sort((a, b) => discount(b) - discount(a)).slice(0, 4);
    const deals = (flash.length ? flash : all.slice().sort((a, b) => discount(b) - discount(a)).slice(0, 4));
    const featured = all.filter((p) => p.featured && p.stock > 0).sort((a, b) => (b.sold || 0) - (a.sold || 0)).slice(0, 8);
    const fresh = all.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).filter((p) => !featured.find((f) => f.id === p.id)).slice(0, 4);
    const hero = flash[0] || all[0];
    const brands = Array.from(new Set(all.map((p) => p.brand).filter(Boolean)));
    const anyDeal = all.find((p) => p.flashSale) || all.slice().sort((a, b) => discount(b) - discount(a))[0];

    const countdownEnd = (() => {
      const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime();
    })();

    $('#view').innerHTML = `
      <section class="hero"><div class="container">
        <div class="hero-card">
          <div class="hero-copy">
            <span class="eyebrow">${icon('bolt')} ${esc(s.tagline || 'Smart Choice. Better Life.')}</span>
            <h1>Everyday tech,<br><em>picked with care.</em></h1>
            <p>Chargers, power banks, earbuds and routers from the brands people trust — delivered to your door with cash on delivery.</p>
            <div class="hero-cta">
              <a class="btn btn-primary" href="#/shop">Shop Now ${icon('arrow')}</a>
              <a class="btn btn-outline" href="#/shop?deal=1">${icon('bolt')} Flash Deals</a>
            </div>
            <div class="hero-trust">
              <span>${icon('check')} Free delivery over ${money(s.freeShippingThreshold)}</span>
              <span>${icon('check')} Cash on delivery</span>
              <span>${icon('check')} 100% genuine</span>
            </div>
          </div>
          <div class="hero-visual">
            <div class="hero-shot"><img src="${esc(hero ? hero.image : '/images/placeholder.svg')}" alt="${esc(hero ? hero.name : 'RYZORA')}"></div>
            ${hero ? `<a class="hero-tag t1" href="#/product/${esc(hero.slug)}"><span class="dot">${icon('tag')}</span><span><b>${discount(hero) ? 'Up to ' + discount(hero) + '% off' : 'Best seller'}</b><small>${esc(hero.brand || 'RYZORA')} ${esc(hero.category)}</small></span></a>` : ''}
            <div class="hero-tag t2"><span class="dot">${icon('truck')}</span><span><b>Fast delivery</b><small>All 64 districts</small></span></div>
          </div>
        </div>
      </div></section>

      <div class="ticker"><div class="ticker-track">
        <span>${esc(s.tagline || 'Smart Choice. Better Life.')}</span><span>Cash on Delivery</span><span>Free Delivery Over ${money(s.freeShippingThreshold)}</span><span>Genuine Products</span><span>7 Days Support</span><span>${esc(s.tagline || 'Smart Choice. Better Life.')}</span><span>Cash on Delivery</span><span>Free Delivery Over ${money(s.freeShippingThreshold)}</span><span>Genuine Products</span><span>7 Days Support</span>
      </div></div>

      <section class="section"><div class="container">
        <div class="values">
          <div class="value"><span class="v-ico">${icon('truck')}</span><div><b>Free Delivery</b><small>On all orders over ${money(s.freeShippingThreshold)}</small></div></div>
          <div class="value"><span class="v-ico">${icon('shield')}</span><div><b>Cash on Delivery</b><small>Check the product, then pay</small></div></div>
          <div class="value"><span class="v-ico">${icon('check')}</span><div><b>100% Genuine</b><small>Original products with warranty</small></div></div>
          <div class="value"><span class="v-ico">${icon('headphones')}</span><div><b>Support 7 Days</b><small>Call or WhatsApp, 10am – 10pm</small></div></div>
        </div>
      </div></section>

      <section class="section"><div class="container">
        <div class="sec-head"><div><h2>Shop by Category</h2><p>Find the right gadget for every day.</p></div><a class="sec-link" href="#/shop">View all products ${icon('arrow')}</a></div>
        <div class="cat-grid">
          ${store.categories.map((c) => {
            const n = all.filter((p) => p.category === c.name && p.active).length;
            return `<a class="cat-card" href="#/shop?cat=${encodeURIComponent(c.name)}"><span class="c-ico">${icon(c.icon || 'box')}</span><b>${esc(c.title || c.name)}</b><small>${n} product${n === 1 ? '' : 's'}</small><span class="c-arrow">${icon('arrow')}</span></a>`;
          }).join('')}
        </div>
      </div></section>

      ${deals.length ? `<section class="section"><div class="container">
        <div class="deal-band">
          <div class="deal-head">
            <div><h2>${icon('bolt')} Flash Deals</h2><p>Limited-time prices. When the timer ends, prices go back up.</p></div>
            <div class="countdown" id="countdown" data-end="${countdownEnd}">
              <div class="cd-box"><b data-cd="h">00</b><small>Hours</small></div>
              <div class="cd-box"><b data-cd="m">00</b><small>Mins</small></div>
              <div class="cd-box"><b data-cd="s">00</b><small>Secs</small></div>
            </div>
          </div>
          <div class="p-grid">${deals.map(productCard).join('')}</div>
          ${anyDeal ? `<div style="text-align:center;margin-top:22px"><a class="btn btn-primary" href="#/shop?deal=1">See all deals ${icon('arrow')}</a></div>` : ''}
        </div>
      </div></section>` : ''}

      <section class="section"><div class="container">
        <div class="sec-head"><div><h2>Popular Right Now</h2><p>The products our customers love the most.</p></div><a class="sec-link" href="#/shop">Browse all ${icon('arrow')}</a></div>
        <div class="p-grid">${featured.map(productCard).join('')}</div>
      </div></section>

      <section class="section"><div class="container">
        <div class="sec-head"><div><h2>Brands We Carry</h2><p>Original products from names you know.</p></div></div>
        <div class="brands">${brands.map((b) => `<a class="brand-chip" href="#/shop?q=${encodeURIComponent(b)}">${esc(b)}</a>`).join('')}</div>
      </div></section>

      ${fresh.length ? `<section class="section"><div class="container">
        <div class="sec-head"><div><h2>New Arrivals</h2><p>Fresh stock, straight to the shelf.</p></div><a class="sec-link" href="#/shop?sort=new">See what's new ${icon('arrow')}</a></div>
        <div class="p-grid">${fresh.map(productCard).join('')}</div>
      </div></section>` : ''}
    `;
    startCountdown();
  }

  let countdownTimer = null;
  function startCountdown() {
    if (countdownTimer) clearInterval(countdownTimer);
    const el = $('#countdown');
    if (!el) return;
    const end = Number(el.dataset.end);
    const tick = () => {
      const box = $('#countdown');
      if (!box) { clearInterval(countdownTimer); return; }
      let diff = Math.max(0, end - Date.now());
      const h = Math.floor(diff / 3600000); diff %= 3600000;
      const m = Math.floor(diff / 60000); diff %= 60000;
      const s = Math.floor(diff / 1000);
      box.querySelector('[data-cd="h"]').textContent = String(h).padStart(2, '0');
      box.querySelector('[data-cd="m"]').textContent = String(m).padStart(2, '0');
      box.querySelector('[data-cd="s"]').textContent = String(s).padStart(2, '0');
    };
    tick();
    countdownTimer = setInterval(tick, 1000);
  }

  function viewShop(params) {
    const cat = params.get('cat') || '';
    const q = (params.get('q') || '').trim();
    const deal = params.get('deal') === '1';
    const sort = params.get('sort') || 'popular';
    const activeCat = store.categories.find((c) => c.name === cat);

    let list = store.products.filter((p) => {
      if (cat && p.category !== cat) return false;
      if (deal && !p.flashSale) return false;
      if (q) {
        const hay = (p.name + ' ' + p.brand + ' ' + p.category + ' ' + p.sku).toLowerCase();
        if (!q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    const sorters = {
      popular: (a, b) => (b.sold || 0) - (a.sold || 0) || (b.featured ? 1 : 0) - (a.featured ? 1 : 0),
      new: (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
      'price-low': (a, b) => a.price - b.price,
      'price-high': (a, b) => b.price - a.price,
      discount: (a, b) => discount(b) - discount(a),
    };
    list = list.slice().sort(sorters[sort] || sorters.popular);

    const title = activeCat ? (activeCat.title || activeCat.name) : deal ? 'Flash Deals' : q ? `Search: "${q}"` : 'All Products';
    document.title = title + ' — RYZORA';
    $('#view').innerHTML = `
      <div class="page-head"><div class="container">
        ${crumbs([{ label: title }])}
        <h1>${esc(title)}</h1>
        <p>${list.length} product${list.length === 1 ? '' : 's'} found</p>
      </div></div>
      <div class="container shop-layout">
        <aside class="filters">
          <h4>Category</h4>
          <div class="f-list">
            <button data-fcat="" class="${!cat ? 'on' : ''}">All products <span>${store.products.length}</span></button>
            ${store.categories.map((c) => `<button data-fcat="${esc(c.name)}" class="${cat === c.name ? 'on' : ''}">${esc(c.title || c.name)} <span>${store.products.filter((p) => p.category === c.name).length}</span></button>`).join('')}
          </div>
          <h4>Offers</h4>
          <div class="f-list">
            <button data-fdeal="1" class="${deal ? 'on' : ''}">Flash deals <span>${store.products.filter((p) => p.flashSale).length}</span></button>
            <button data-fdeal="" class="${!deal ? 'on' : ''}">All offers</button>
          </div>
        </aside>
        <div>
          <div class="shop-toolbar">
            <span class="count">${q ? `Results for “${esc(q)}”` : 'Showing ' + list.length + ' product' + (list.length === 1 ? '' : 's')}</span>
            <select class="sort-sel" id="sort-sel" aria-label="Sort products">
              <option value="popular" ${sort === 'popular' ? 'selected' : ''}>Most popular</option>
              <option value="price-low" ${sort === 'price-low' ? 'selected' : ''}>Price: low to high</option>
              <option value="price-high" ${sort === 'price-high' ? 'selected' : ''}>Price: high to low</option>
              <option value="discount" ${sort === 'discount' ? 'selected' : ''}>Biggest discount</option>
              <option value="new" ${sort === 'new' ? 'selected' : ''}>Newest first</option>
            </select>
          </div>
          ${list.length ? `<div class="p-grid">${list.map(productCard).join('')}</div>` : `<div class="empty"><b>No products found</b>Try another category or search word.<div style="margin-top:14px"><a class="btn btn-primary btn-sm" href="#/shop">Clear filters</a></div></div>`}
        </div>
      </div>`;

    $$('[data-fcat]').forEach((b) => b.addEventListener('click', () => {
      const p = new URLSearchParams();
      if (b.dataset.fcat) p.set('cat', b.dataset.fcat);
      if (deal) p.set('deal', '1');
      if (q) p.set('q', q);
      if (sort !== 'popular') p.set('sort', sort);
      location.hash = '#/shop' + (p.toString() ? '?' + p : '');
    }));
    $$('[data-fdeal]').forEach((b) => b.addEventListener('click', () => {
      const p = new URLSearchParams();
      if (cat) p.set('cat', cat);
      if (b.dataset.fdeal) p.set('deal', '1');
      if (q) p.set('q', q);
      location.hash = '#/shop' + (p.toString() ? '?' + p : '');
    }));
    $('#sort-sel').addEventListener('change', (e) => {
      const p = new URLSearchParams();
      if (cat) p.set('cat', cat);
      if (deal) p.set('deal', '1');
      if (q) p.set('q', q);
      if (e.target.value !== 'popular') p.set('sort', e.target.value);
      location.hash = '#/shop' + (p.toString() ? '?' + p : '');
    });
  }

  function viewProduct(slug) {
    const p = store.products.find((x) => x.slug === slug);
    if (!p) { viewNotFound(); return; }
    document.title = p.name + ' — RYZORA';
    const off = discount(p);
    const related = store.products.filter((x) => x.category === p.category && x.id !== p.id && x.stock > 0).slice(0, 4);
    const oos = p.stock < 1;
    $('#view').innerHTML = `
      <div class="container pd-layout">
        <div>
          <div class="pd-gallery">
            <img src="${esc(p.image)}" alt="${esc(p.name)}">
            ${oos ? '<span class="badge oos">Out of stock</span>' : off ? `<span class="badge">-${off}%</span>` : ''}
          </div>
        </div>
        <div class="pd-info">
          ${crumbs([{ label: p.category, href: '#/shop?cat=' + encodeURIComponent(p.category) }, { label: p.name }])}
          <span class="p-brand">${esc(p.brand || 'RYZORA')} · ${esc(p.sku || '')}</span>
          <h1>${esc(p.name)}</h1>
          <div class="pd-price"><b>${money(p.price)}</b>${p.oldPrice > p.price ? `<s>${money(p.oldPrice)}</s><span class="p-save">Save ${money(p.oldPrice - p.price)}</span>` : ''}</div>
          <div class="stock-note ${p.stock <= 5 ? 'low' : ''}">${oos ? 'Currently out of stock' : p.stock <= 5 ? `Hurry! Only ${p.stock} pcs left` : `In stock (${p.stock} pcs available)`}</div>
          <p class="pd-desc">${esc(p.description || 'Genuine product from RYZORA with nationwide delivery.')}</p>
          <div class="qty-row">
            <div class="qty"><button id="q-minus" aria-label="Decrease quantity">${icon('minus')}</button><span id="q-val">1</span><button id="q-plus" aria-label="Increase quantity">${icon('plus')}</button></div>
          </div>
          <div class="pd-actions">
            <button class="btn btn-primary" id="pd-add" ${oos ? 'disabled' : ''}>${icon('cart')} ${oos ? 'Out of stock' : 'Add to Cart'}</button>
            <button class="btn btn-dark" id="pd-buy" ${oos ? 'disabled' : ''}>Buy Now ${icon('arrow')}</button>
          </div>
          <div class="pd-meta">
            <div class="meta-box">${icon('truck')}<span>Cash on Delivery<small>Pay when you receive</small></span></div>
            <div class="meta-box">${icon('shield')}<span>Genuine Product<small>Quality checked</small></span></div>
            <div class="meta-box">${icon('refresh')}<span>Easy Return<small>Within 7 days</small></span></div>
            <div class="meta-box">${icon('phone')}<span>Need help?<small>${esc(store.settings.phone || '')}</small></span></div>
          </div>
        </div>
      </div>
      ${related.length ? `<section class="section"><div class="container">
        <div class="sec-head"><div><h2>You may also like</h2><p>More from ${esc(p.category)}</p></div><a class="sec-link" href="#/shop?cat=${encodeURIComponent(p.category)}">View category ${icon('arrow')}</a></div>
        <div class="p-grid">${related.map(productCard).join('')}</div>
      </div></section>` : ''}`;

    let qty = 1;
    const updateQty = () => {
      $('#q-val').textContent = qty;
      $('#q-minus').disabled = qty <= 1;
      $('#q-plus').disabled = qty >= Math.max(1, p.stock);
    };
    $('#q-minus').addEventListener('click', () => { qty = Math.max(1, qty - 1); updateQty(); });
    $('#q-plus').addEventListener('click', () => { qty = Math.min(Math.max(1, p.stock), qty + 1); updateQty(); });
    $('#pd-add').addEventListener('click', () => addToCart(p.id, qty));
    $('#pd-buy').addEventListener('click', () => { addToCart(p.id, qty); location.hash = '#/checkout'; });
  }

  function viewCart() {
    document.title = 'Your Cart — RYZORA';
    const lines = cartLines();
    if (!lines.length) {
      $('#view').innerHTML = `<div class="container"><div class="empty" style="margin:50px auto;max-width:640px"><b>Your cart is empty</b>Add a few gadgets and come back here.<div style="margin-top:16px"><a class="btn btn-primary" href="#/shop">Start shopping ${icon('arrow')}</a></div></div></div>`;
      return;
    }
    const sub = subtotal();
    const s = store.settings;
    const freeAt = Number(s.freeShippingThreshold);
    const dhakaFee = shippingFor(sub, 'dhaka');
    $('#view').innerHTML = `
      <div class="page-head"><div class="container">${crumbs([{ label: 'Cart' }])}<h1>Your Cart</h1><p>${cartCount()} item${cartCount() === 1 ? '' : 's'} in your bag</p></div></div>
      <div class="container cart-layout">
        <div class="cart-list">
          ${lines.map((l) => `
            <div class="cart-row">
              <a class="cart-thumb" href="#/product/${esc(l.p.slug)}"><img src="${esc(l.p.image)}" alt="${esc(l.p.name)}"></a>
              <div>
                <span class="p-brand">${esc(l.p.brand || 'RYZORA')}</span>
                <h4><a href="#/product/${esc(l.p.slug)}">${esc(l.p.name)}</a></h4>
                <div class="c-price">${money(l.p.price)} ${l.qty > 1 ? `<small class="muted" style="font-weight:600">× ${l.qty} = ${money(l.p.price * l.qty)}</small>` : ''}</div>
              </div>
              <div class="c-side">
                <span class="qty">
                  <button data-qty="-1" data-id="${esc(l.id)}" aria-label="Decrease">${icon('minus')}</button>
                  <span>${l.qty}</span>
                  <button data-qty="1" data-id="${esc(l.id)}" aria-label="Increase">${icon('plus')}</button>
                </span>
                <button class="icon-del" data-del="${esc(l.id)}" aria-label="Remove item">${icon('trash')}</button>
              </div>
            </div>`).join('')}
        </div>
        <aside class="summary">
          <h3>Order Summary</h3>
          <div class="sum-row"><span>Subtotal</span><b>${money(sub)}</b></div>
          <div class="sum-row"><span>Delivery (inside Dhaka)</span><b>${dhakaFee === 0 ? 'Free' : money(dhakaFee)}</b></div>
          <div class="sum-row total"><span>Total</span><span>${money(sub + dhakaFee)}</span></div>
          ${sub < freeAt ? `<div class="sum-note">${icon('truck')}<span>Add ${money(freeAt - sub)} more to get free delivery anywhere in Bangladesh.</span></div>` : `<div class="sum-note">${icon('check')}<span>Great! You get free delivery on this order.</span></div>`}
          <a class="btn btn-primary btn-block" href="#/checkout">Proceed to Checkout ${icon('arrow')}</a>
          <a class="btn btn-outline btn-block" href="#/shop" style="margin-top:8px">Continue shopping</a>
        </aside>
      </div>`;

    $$('[data-qty]').forEach((b) => b.addEventListener('click', () => {
      const line = cart.find((l) => l.id === b.dataset.id);
      const p = product(b.dataset.id);
      if (!line || !p) return;
      line.qty += Number(b.dataset.qty);
      if (line.qty < 1) cart = cart.filter((l) => l.id !== line.id);
      if (line.qty > p.stock) { line.qty = p.stock; toast(`Only ${p.stock} pcs available.`, 'err'); }
      saveCart(); render();
    }));
    $$('[data-del]').forEach((b) => b.addEventListener('click', () => {
      cart = cart.filter((l) => l.id !== b.dataset.del);
      saveCart(); render(); toast('Item removed');
    }));
  }

  function viewCheckout() {
    document.title = 'Checkout — RYZORA';
    const lines = cartLines();
    if (!lines.length) { location.hash = '#/cart'; return; }
    const s = store.settings;
    let zone = 'dhaka';
    const sub = subtotal();
    $('#view').innerHTML = `
      <div class="page-head"><div class="container">${crumbs([{ label: 'Cart', href: '#/cart' }, { label: 'Checkout' }])}<h1>Checkout</h1><p>Almost there — fill in your delivery details below.</p></div></div>
      <form class="container checkout-layout" id="checkout-form" novalidate>
        <div>
          <div class="form-card">
            <h3><i>1</i> Delivery Details</h3><p class="fh">We call or SMS to confirm your order before dispatch.</p>
            <div class="err" id="co-err"></div>
            <div class="field-row">
              <div class="field"><label for="co-name">Full Name *</label><input id="co-name" name="name" autocomplete="name" placeholder="e.g. Rafiul Islam"></div>
              <div class="field"><label for="co-phone">Mobile Number *</label><input id="co-phone" name="phone" inputmode="tel" autocomplete="tel" placeholder="e.g. 01886996632"></div>
            </div>
            <div class="field"><label for="co-address">Full Address *</label><textarea id="co-address" name="address" autocomplete="street-address" placeholder="House, road, area, landmark"></textarea></div>
            <div class="field-row">
              <div class="field"><label for="co-city">City / District *</label><input id="co-city" name="city" autocomplete="address-level2" placeholder="e.g. Chattogram"></div>
              <div class="field"><label>Delivery Area *</label>
                <select id="co-zone">
                  <option value="dhaka">Inside Dhaka — ${money(s.shippingFeeDhaka)}</option>
                  <option value="outside">Outside Dhaka — ${money(s.shippingFeeOutside)}</option>
                </select>
              </div>
            </div>
          </div>

          <div class="form-card">
            <h3><i>2</i> Payment Method</h3><p class="fh">Pay when the product reaches you, or send money in advance.</p>
            <div class="opt-list" id="pay-list">
              <label class="opt on"><input type="radio" name="payment" value="cod" checked><span class="pay-tag cod">COD</span><span><b>Cash on Delivery</b><small>Pay the courier when you receive the parcel.</small></span></label>
              <label class="opt"><input type="radio" name="payment" value="bkash"><span class="pay-tag bkash">bKash</span><span><b>bKash</b><small>Send Money or Pay online in advance.</small></span></label>
              <label class="opt"><input type="radio" name="payment" value="nagad"><span class="pay-tag nagad">Nagad</span><span><b>Nagad</b><small>Send Money in advance.</small></span></label>
            </div>
            <div class="pay-note hidden" id="pay-note"></div>
          </div>

          <div class="form-card">
            <h3><i>3</i> Order Note</h3><p class="fh">Optional — delivery time, colour or any special request.</p>
            <div class="field"><textarea id="co-note" placeholder="e.g. Please call before delivery"></textarea></div>
          </div>
        </div>

        <aside class="summary">
          <h3>Your Order</h3>
          ${lines.map((l) => `<div class="sum-row"><span>${esc(l.p.name)} × ${l.qty}</span><b>${money(l.p.price * l.qty)}</b></div>`).join('')}
          <div class="sum-row" style="border-top:1px solid var(--line);margin-top:8px;padding-top:12px"><span>Subtotal</span><b>${money(sub)}</b></div>
          <div class="sum-row"><span>Delivery</span><b id="co-ship">${money(shippingFor(sub, zone))}</b></div>
          <div class="sum-row total"><span>Total</span><span id="co-total">${money(sub + shippingFor(sub, zone))}</span></div>
          <button class="btn btn-primary btn-block" type="submit" id="co-submit">${icon('check')} Place Order</button>
          <p class="muted" style="font-size:12px;margin-top:10px;text-align:center">By ordering you agree to our delivery and return policy.</p>
        </aside>
      </form>`;

    const updateShip = () => {
      const fee = shippingFor(sub, zone);
      $('#co-ship').textContent = fee === 0 ? 'Free' : money(fee);
      $('#co-total').textContent = money(sub + fee);
    };
    $('#co-zone').addEventListener('change', (e) => { zone = e.target.value; updateShip(); });

    const payNote = $('#pay-note');
    const setPay = (method) => {
      $$('#pay-list .opt').forEach((l) => l.classList.toggle('on', l.querySelector('input').value === method));
      if (method === 'cod') { payNote.classList.add('hidden'); payNote.innerHTML = ''; return; }
      const num = method === 'bkash' ? s.bkashNumber : s.nagadNumber;
      payNote.classList.remove('hidden');
      payNote.innerHTML = `${icon('phone')} <b>${method === 'bkash' ? 'bKash' : 'Nagad'}: ${esc(num || 'Call us for the number')}</b><br>Send <b>${money(sub + shippingFor(sub, zone))}</b> (Send Money), then place the order and keep the transaction ID ready. We confirm by phone.`;
    };
    $$('#pay-list input').forEach((r) => r.addEventListener('change', () => setPay(r.value)));

    $('#checkout-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#co-err');
      err.classList.remove('show');
      const payload = {
        customer: {
          name: $('#co-name').value.trim(),
          phone: $('#co-phone').value.trim(),
          address: $('#co-address').value.trim(),
          city: $('#co-city').value.trim(),
        },
        zone,
        paymentMethod: ($('input[name="payment"]:checked') || {}).value || 'cod',
        note: $('#co-note').value.trim(),
        items: cartLines().map((l) => ({ id: l.id, qty: l.qty })),
      };
      if (payload.customer.name.length < 2) return showErr('Please enter your full name.');
      if (!/^(?:\+?880|0)1[3-9]\d{8}$/.test(payload.customer.phone.replace(/[\s-]/g, ''))) return showErr('Please enter a valid mobile number, e.g. 01886996632.');
      if (payload.customer.address.length < 5) return showErr('Please enter your full delivery address.');
      if (payload.customer.city.length < 2) return showErr('Please enter your city or district.');
      function showErr(m) { err.textContent = m; err.classList.add('show'); err.scrollIntoView({ block: 'center', behavior: 'smooth' }); }

      const btn = $('#co-submit');
      btn.disabled = true; btn.textContent = 'Placing order…';
      try {
        const res = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not place the order.');
        lastOrder = { code: data.code, total: data.total, name: payload.customer.name, phone: payload.customer.phone, payment: payload.paymentMethod };
        cart = []; saveCart();
        location.hash = '#/success';
      } catch (ex) {
        showErr(ex.message || 'Could not place the order. Please try again.');
        btn.disabled = false; btn.innerHTML = icon('check') + ' Place Order';
      }
    });
  }

  function viewSuccess() {
    if (!lastOrder) { location.hash = '#/shop'; return; }
    document.title = 'Order Confirmed — RYZORA';
    const o = lastOrder;
    $('#view').innerHTML = `
      <div class="container success">
        <div class="ok-ring">${icon('check')}</div>
        <h1>Thank you, ${esc(o.name.split(' ')[0])}!</h1>
        <p>Your order has been placed. Our team will call you shortly to confirm.</p>
        <div class="succ-code"><small>Your Order ID</small><b>${esc(o.code)}</b></div>
        <p>Total: <b>${money(o.total)}</b> · ${o.payment === 'cod' ? 'Cash on Delivery' : o.payment === 'bkash' ? 'bKash' : 'Nagad'}</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:22px">
          <a class="btn btn-primary" href="#/track?code=${encodeURIComponent(o.code)}&phone=${encodeURIComponent(o.phone)}">Track Order ${icon('arrow')}</a>
          <a class="btn btn-outline" href="#/shop">Continue Shopping</a>
        </div>
      </div>`;
  }

  function viewTrack(params) {
    document.title = 'Track Order — RYZORA';
    $('#view').innerHTML = `
      <div class="page-head"><div class="container">${crumbs([{ label: 'Track Order' }])}<h1>Track Your Order</h1><p>Enter your Order ID and the mobile number used at checkout.</p></div></div>
      <div class="container track-wrap">
        <form class="track-form" id="track-form" novalidate>
          <div class="field" style="margin:0"><label for="tr-code">Order ID</label><input id="tr-code" placeholder="RYZ-2612-0001" autocomplete="off"></div>
          <div class="field" style="margin:0"><label for="tr-phone">Mobile Number</label><input id="tr-phone" placeholder="01886996632" inputmode="tel" autocomplete="tel"></div>
          <button class="btn btn-primary" type="submit">Track ${icon('arrow')}</button>
        </form>
        <div class="err" id="tr-err" style="margin-top:14px"></div>
        <div id="track-result"></div>
      </div>`;
    $('#tr-code').value = params.get('code') || '';
    $('#tr-phone').value = params.get('phone') || '';

    const run = async () => {
      const errEl = $('#tr-err'); errEl.classList.remove('show');
      const code = $('#tr-code').value.trim(), phone = $('#tr-phone').value.trim();
      if (!code || !phone) { errEl.textContent = 'Enter your order ID and mobile number.'; errEl.classList.add('show'); return; }
      try {
        const res = await fetch('/api/track?code=' + encodeURIComponent(code) + '&phone=' + encodeURIComponent(phone));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not find the order.');
        const o = data.order;
        const steps = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
        const doneSet = new Set((o.timeline || [{ status: o.status }]).map((t) => t.status));
        const currentIdx = steps.indexOf(o.status);
        const tl = (o.timeline || []).map((t) => `<div class="tl-item done"><span class="tl-dot"></span><div><b>${esc(STATUS_LABEL[t.status] || t.status)}</b><small>${new Date(t.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</small></div></div>`).join('');
        $('#track-result').innerHTML = `
          <div class="track-result">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
              <div><span class="p-brand">Order</span><h3 style="font-size:20px">${esc(o.code)}</h3><small class="muted">Placed ${new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small></div>
              <span class="chip ${esc(o.status)}">${esc(STATUS_LABEL[o.status] || o.status)}</span>
            </div>
            ${o.status !== 'cancelled' && steps.includes(o.status) ? `<div style="display:flex;gap:6px;margin-top:18px">${steps.map((st, i) => `<div style="flex:1;text-align:center"><div style="height:6px;border-radius:99px;background:${i <= currentIdx ? 'var(--accent)' : 'var(--line)'}"></div><small style="display:block;margin-top:6px;font-size:10.5px;font-weight:700;color:${i <= currentIdx ? 'var(--ink)' : 'var(--muted)'}">${esc(STATUS_LABEL[st])}</small></div>`).join('')}</div>` : ''}
            <div style="margin-top:20px;border-top:1px solid var(--line2);padding-top:16px">
              ${(o.items || []).map((it) => `<div class="sum-row"><span>${esc(it.name)} × ${it.qty}</span><b>${money(it.price * it.qty)}</b></div>`).join('')}
              <div class="sum-row"><span>Delivery</span><b>${o.shipping === 0 ? 'Free' : money(o.shipping)}</b></div>
              <div class="sum-row total"><span>Total</span><span>${money(o.total)}</span></div>
            </div>
            <div style="margin-top:16px;border-top:1px solid var(--line2);padding-top:14px">
              <span class="p-brand">Delivery to</span>
              <p style="font-size:13.5px;margin-top:4px"><b>${esc(o.customer.name)}</b> · ${esc(o.customer.address)}, ${esc(o.customer.city)}</p>
            </div>
            ${tl ? `<div class="timeline">${tl}</div>` : ''}
          </div>`;
      } catch (ex) {
        $('#track-result').innerHTML = '';
        errEl.textContent = ex.message || 'Could not find the order.';
        errEl.classList.add('show');
      }
    };
    $('#track-form').addEventListener('submit', (e) => { e.preventDefault(); run(); });
    if ($('#tr-code').value && $('#tr-phone').value) run();
  }

  function viewNotFound() {
    $('#view').innerHTML = `<div class="container"><div class="empty" style="margin:50px auto;max-width:640px"><b>Page not found</b>The page you are looking for does not exist.<div style="margin-top:16px"><a class="btn btn-primary" href="#/">Back to Home</a></div></div></div>`;
  }

  /* ---------- router ---------- */
  function parseHash() {
    const raw = (location.hash || '#/').replace(/^#\/?/, '');
    const [path, query = ''] = raw.split('?');
    return { parts: path.split('/').filter(Boolean), params: new URLSearchParams(query) };
  }

  function render() {
    if (!store) return;
    renderChrome();
    syncCart();
    const { parts, params } = parseHash();
    const p0 = parts[0] || '';
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!p0) viewHome();
    else if (p0 === 'shop') viewShop(params);
    else if (p0 === 'product') viewProduct(decodeURIComponent(parts[1] || ''));
    else if (p0 === 'cart') viewCart();
    else if (p0 === 'checkout') viewCheckout();
    else if (p0 === 'success') viewSuccess();
    else if (p0 === 'track') viewTrack(params);
    else viewNotFound();
  }

  /* global click handlers for dynamic "add to cart" buttons */
  document.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add]');
    if (add) {
      e.preventDefault();
      const id = add.dataset.add;
      const p = product(id);
      if (!p) return;
      if (p.stock < 1) { toast('This product is out of stock.', 'err'); return; }
      const line = cart.find((l) => l.id === id);
      const next = (line ? line.qty : 0) + 1;
      if (next > p.stock) { toast(`Only ${p.stock} pcs available.`, 'err'); return; }
      if (line) line.qty = next; else cart.push({ id, qty: 1 });
      saveCart();
      toast(`${p.name} added to cart`);
      add.innerHTML = 'Added ✓';
      setTimeout(() => { if (document.body.contains(add)) add.innerHTML = icon('cart') + ' Add to Cart'; }, 1200);
    }
  });

  $('#search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = $('#search-input').value.trim();
    if (q) location.hash = '#/shop?q=' + encodeURIComponent(q);
  });
  $('#menu-toggle').addEventListener('click', () => {
    location.hash = location.hash === '#/shop' ? '#/' : '#/shop';
  });
  window.addEventListener('hashchange', render);

  /* ---------- boot ---------- */
  $('#view').innerHTML = '<div class="loader"><div class="spinner"></div></div>';
  fetch('/api/store')
    .then((r) => { if (!r.ok) throw new Error('Store could not load'); return r.json(); })
    .then((data) => {
      store = data;
      syncCart();
      render();
    })
    .catch(() => {
      $('#view').innerHTML = '<div class="container"><div class="empty" style="margin:50px auto;max-width:640px"><b>Store is not available</b>Could not load products right now. Please refresh the page.<div style="margin-top:16px"><button class="btn btn-primary" onclick="location.reload()">Try again</button></div></div></div>';
    });
})();
