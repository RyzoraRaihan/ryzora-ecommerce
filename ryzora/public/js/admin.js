/* RYZORA admin panel — vanilla SPA */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '৳' + Math.round(Number(n) || 0).toLocaleString('en-IN');
  const TOKEN_KEY = 'ryzora_admin_token';
  const PAY_LABEL = { cod: 'Cash on Delivery', bkash: 'bKash', nagad: 'Nagad' };
  const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
  const STATUS_PILL = { pending: 'amber', confirmed: 'blue', processing: 'blue', shipped: 'orange', delivered: 'green', cancelled: 'red' };

  let token = localStorage.getItem(TOKEN_KEY) || '';
  let data = null;
  let view = 'dashboard';
  let productQuery = '';
  let orderFilter = '';

  function toast(msg, type) {
    const wrap = $('#toast-wrap');
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'err' ? ' err' : '');
    el.innerHTML = (type === 'err' ? icon('close') : icon('check')) + esc(msg);
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  async function api(path, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    if (token) headers.Authorization = 'Bearer ' + token;
    if (opts.body && !(opts.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const res = await fetch(path, { ...opts, headers });
    let body = {};
    try { body = await res.json(); } catch (e) { /* empty */ }
    if (res.status === 401) { showLogin(); throw new Error('Session expired. Please sign in again.'); }
    if (!res.ok) throw new Error(body.error || 'Something went wrong.');
    return body;
  }

  function showLogin() {
    $('#app').classList.add('hidden');
    $('#login-screen').classList.remove('hidden');
  }
  function showApp() {
    $('#login-screen').classList.add('hidden');
    $('#app').classList.remove('hidden');
  }

  /* ---------- modal ---------- */
  function openModal(title, bodyHtml, footHtml, wide) {
    const root = $('#modal-root');
    root.innerHTML = `<div class="modal-ov" id="modal-ov"><div class="modal" style="${wide ? 'max-width:820px' : ''}">
      <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" id="modal-x" aria-label="Close">${icon('close')}</button></div>
      <div class="modal-body">${bodyHtml}</div>
      <div class="modal-foot">${footHtml || ''}</div>
    </div></div>`;
    $('#modal-x').addEventListener('click', closeModal);
    $('#modal-ov').addEventListener('mousedown', (e) => { if (e.target.id === 'modal-ov') closeModal(); });
  }
  function closeModal() { $('#modal-root').innerHTML = ''; }

  /* ---------- auth ---------- */
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#lg-err'); err.classList.remove('show');
    const username = $('#lg-user').value.trim(), password = $('#lg-pass').value;
    if (!username || !password) { err.textContent = 'Enter your username and password.'; err.classList.add('show'); return; }
    const btn = $('#lg-btn'); btn.disabled = true; btn.textContent = 'Signing in…';
    try {
      const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Sign in failed.');
      token = body.token;
      localStorage.setItem(TOKEN_KEY, token);
      await bootApp();
    } catch (ex) {
      err.textContent = ex.message || 'Sign in failed.';
      err.classList.add('show');
    } finally { btn.disabled = false; btn.textContent = 'Sign In'; }
  });

  $('#btn-logout').addEventListener('click', async () => {
    try { await api('/api/admin/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
    token = ''; localStorage.removeItem(TOKEN_KEY); data = null;
    showLogin();
    $('#lg-pass').value = '';
  });

  $('#menu-btn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

  /* ---------- data ---------- */
  async function loadData() {
    data = await api('/api/admin/data');
    renderChrome();
    render();
  }
  async function bootApp() {
    try {
      await api('/api/admin/me');
      showApp();
      await loadData();
    } catch (e) {
      if (token) { token = ''; localStorage.removeItem(TOKEN_KEY); }
      showLogin();
    }
  }

  const NAV = [
    { id: 'dashboard', label: 'Dashboard', ico: 'grid' },
    { id: 'products', label: 'Products', ico: 'box' },
    { id: 'orders', label: 'Orders', ico: 'package' },
    { id: 'settings', label: 'Settings', ico: 'settings' },
  ];

  function renderChrome() {
    $('#side-nav').innerHTML = NAV.map((n) => `<a href="#/${n.id}" class="side-link ${view === n.id ? 'on' : ''}" data-nav="${n.id}">${icon(n.ico)} ${n.label}</a>`).join('');
    const name = (data.settings.adminName || 'Admin');
    $('#who').innerHTML = `<span class="avatar">${esc(name.slice(0, 1).toUpperCase())}</span><span>${esc(name)}</span>`;
  }

  /* ---------- views ---------- */
  const TITLES = {
    dashboard: ['Dashboard', 'A quick look at your store today.'],
    products: ['Products', 'Add, edit and manage your catalog.'],
    orders: ['Orders', 'Track and update customer orders.'],
    settings: ['Settings', 'Store details, delivery charges and password.'],
  };

  function render() {
    if (!data) return;
    view = (location.hash.replace(/^#\/?/, '').split('?')[0] || 'dashboard');
    if (!TITLES[view]) view = 'dashboard';
    renderChrome();
    const [t, sub] = TITLES[view];
    $('#page-title').textContent = t;
    $('#page-sub').textContent = sub;
    $('#sidebar').classList.remove('open');
    if (view === 'dashboard') viewDashboard();
    else if (view === 'products') viewProducts();
    else if (view === 'orders') viewOrders();
    else viewSettings();
  }

  function viewDashboard() {
    const s = data.stats;
    const maxRev = Math.max(1, ...s.days.map((d) => d.revenue));
    const recent = data.orders.slice(0, 5);
    $('#admin-view').innerHTML = `
      <div class="grid g4" style="margin-bottom:16px">
        <div class="stat"><span class="s-ico">${icon('tag')}</span><small>Total Revenue</small><b>${money(s.totalRevenue)}</b></div>
        <div class="stat"><span class="s-ico">${icon('package')}</span><small>Total Orders</small><b>${s.totalOrders}</b></div>
        <div class="stat"><span class="s-ico">${icon('users')}</span><small>Customers</small><b>${s.customers}</b></div>
        <div class="stat"><span class="s-ico">${icon('clock')}</span><small>Pending Orders</small><b>${s.pendingOrders}</b></div>
      </div>
      <div class="grid g2" style="margin-bottom:16px">
        <div class="card">
          <div class="card-head"><div><h2>Revenue — last 7 days</h2><p>Orders included: ${s.totalOrders}</p></div><span class="pill orange">Avg ${money(s.avgOrder)}</span></div>
          <div class="bars">
            ${s.days.map((d) => `<div class="bar-col"><span>${d.revenue ? money(d.revenue) : ''}</span><div class="bar" style="height:${Math.max(2, Math.round((d.revenue / maxRev) * 110))}px" title="${esc(d.date)}"></div><small>${esc(d.label)}</small></div>`).join('')}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><div><h2>Low stock</h2><p>5 pcs or fewer remaining</p></div><span class="pill ${s.lowStock.length ? 'amber' : 'green'}">${s.lowStock.length} item${s.lowStock.length === 1 ? '' : 's'}</span></div>
          <div class="mini-list">
            ${s.lowStock.length ? s.lowStock.slice(0, 6).map((p) => `<div class="mini-row"><span class="mini-thumb"><img src="${esc(p.image)}" alt=""></span><div style="min-width:0"><b>${esc(p.name)}</b><small>${esc(p.sku || '')}</small></div><span class="right pill ${p.stock === 0 ? 'red' : 'amber'}">${p.stock} left</span></div>`).join('') : '<div class="empty">All products are well stocked.</div>'}
          </div>
        </div>
      </div>
      <div class="grid g2">
        <div class="card">
          <div class="card-head"><div><h2>Recent orders</h2><p>Latest customer activity</p></div><a class="btn btn-ghost btn-sm" href="#/orders">View all</a></div>
          <div class="mini-list">
            ${recent.length ? recent.map((o) => `<div class="mini-row"><div style="min-width:0"><b>${esc(o.code)}</b><small>${esc(o.customer.name)} · ${esc(o.customer.city)}</small></div><span class="right"><b>${money(o.total)}</b><br><span class="pill ${STATUS_PILL[o.status] || 'gray'}">${esc(o.status)}</span></span></div>`).join('') : '<div class="empty">No orders yet.</div>'}
          </div>
        </div>
        <div class="card">
          <div class="card-head"><div><h2>Top products</h2><p>By units sold</p></div></div>
          <div class="mini-list">
            ${s.topProducts.length ? s.topProducts.map((p) => `<div class="mini-row"><span class="mini-thumb"><img src="${esc(p.image)}" alt=""></span><div style="min-width:0"><b>${esc(p.name)}</b><small>${p.qty} sold</small></div><span class="right"><b>${money(p.revenue)}</b></span></div>`).join('') : '<div class="empty">No sales yet.</div>'}
          </div>
        </div>
      </div>`;
  }

  function viewProducts() {
    const cats = data.categories;
    const list = data.products.filter((p) => {
      if (!productQuery) return true;
      const hay = (p.name + ' ' + p.brand + ' ' + p.sku + ' ' + p.category).toLowerCase();
      return hay.includes(productQuery.toLowerCase());
    });
    $('#admin-view').innerHTML = `
      <div class="card">
        <div class="card-head">
          <div class="toolbar"><input id="p-search" placeholder="Search products…" value="${esc(productQuery)}" style="min-width:220px"><span class="muted" style="font-size:12.5px">${list.length} of ${data.products.length}</span></div>
          <button class="btn btn-primary" id="p-add">${icon('plus')} Add Product</button>
        </div>
        <div class="table-wrap">
          ${list.length ? `<table class="tbl"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead><tbody>
            ${list.map((p) => `<tr>
              <td><div class="t-prod"><span class="mini-thumb"><img src="${esc(p.image)}" alt=""></span><div><b>${esc(p.name)}</b><small>${esc(p.brand || 'RYZORA')} · ${esc(p.sku || '')}</small></div></div></td>
              <td>${esc(p.category)}</td>
              <td><b>${money(p.price)}</b>${p.oldPrice > p.price ? `<br><small class="muted" style="text-decoration:line-through">${money(p.oldPrice)}</small>` : ''}</td>
              <td><span class="pill ${p.stock === 0 ? 'red' : p.stock <= 5 ? 'amber' : 'gray'}">${p.stock} pcs</span></td>
              <td>${p.active ? '<span class="pill green">Active</span>' : '<span class="pill gray">Hidden</span>'} ${p.flashSale ? '<span class="pill orange">Deal</span>' : ''}</td>
              <td><div class="t-actions"><button class="icon-btn" data-edit="${esc(p.id)}" title="Edit">${icon('edit')}</button><button class="icon-btn danger" data-del="${esc(p.id)}" title="Delete">${icon('trash')}</button></div></td>
            </tr>`).join('')}
          </tbody></table>` : `<div class="empty">No products found${productQuery ? ' for this search' : ''}.</div>`}
        </div>
      </div>`;

    $('#p-add').addEventListener('click', () => openProductForm(null));
    const search = $('#p-search');
    search.addEventListener('input', () => {
      productQuery = search.value;
      const pos = search.selectionStart;
      viewProducts();
      const el = $('#p-search'); el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { /* noop */ }
    });
    $$('[data-edit]').forEach((b) => b.addEventListener('click', () => openProductForm(data.products.find((p) => p.id === b.dataset.edit))));
    $$('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      const p = data.products.find((x) => x.id === b.dataset.del);
      if (!p) return;
      if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
      try { await api('/api/admin/products/' + p.id, { method: 'DELETE' }); toast('Product deleted'); await loadData(); }
      catch (ex) { toast(ex.message, 'err'); }
    }));
  }

  function openProductForm(p) {
    const isEdit = !!p;
    const cats = data.categories.map((c) => `<option value="${esc(c.name)}" ${p && p.category === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    const img = p ? p.image : '';
    openModal(isEdit ? 'Edit Product' : 'Add Product', `
      <div class="err" id="pf-err"></div>
      <div class="f-row">
        <div class="field"><label>Product Name *</label><input id="pf-name" value="${esc(p ? p.name : '')}" placeholder="e.g. Anker 20W USB-C Charger"></div>
        <div class="field"><label>Brand</label><input id="pf-brand" value="${esc(p ? p.brand : '')}" placeholder="e.g. Anker"></div>
      </div>
      <div class="f-row3">
        <div class="field"><label>Category *</label><select id="pf-cat">${cats}</select></div>
        <div class="field"><label>SKU</label><input id="pf-sku" value="${esc(p ? p.sku : '')}" placeholder="Auto if empty"></div>
        <div class="field"><label>Stock *</label><input id="pf-stock" type="number" min="0" value="${p ? p.stock : 10}"></div>
      </div>
      <div class="f-row3">
        <div class="field"><label>Selling Price (৳) *</label><input id="pf-price" type="number" min="0" value="${p ? p.price : ''}"></div>
        <div class="field"><label>Old Price (৳)</label><input id="pf-old" type="number" min="0" value="${p && p.oldPrice ? p.oldPrice : ''}" placeholder="Optional"></div>
        <div class="field"><label>Status</label>
          <div class="checks" style="padding-top:8px">
            <label><input type="checkbox" id="pf-featured" ${p && p.featured ? 'checked' : ''}> Featured</label>
            <label><input type="checkbox" id="pf-flash" ${p && p.flashSale ? 'checked' : ''}> Flash deal</label>
            <label><input type="checkbox" id="pf-active" ${!p || p.active ? 'checked' : ''}> Active</label>
          </div>
        </div>
      </div>
      <div class="field"><label>Description</label><textarea id="pf-desc" placeholder="Short product details, warranty, box contents…">${esc(p ? p.description : '')}</textarea></div>
      <div class="field"><label>Product Image</label>
        <div class="img-upload">
          <div class="img-preview" id="pf-prev"><img src="${esc(img || '/images/placeholder.svg')}" alt=""></div>
          <div class="img-meta">
            <input type="hidden" id="pf-img" value="${esc(img)}">
            <input type="file" id="pf-file" accept="image/png,image/jpeg,image/webp,image/gif">
            <button class="btn btn-dark btn-sm" type="button" id="pf-pick">${icon('upload')} Choose Image</button>
            <span id="pf-status">JPG, PNG, WebP or GIF. Max 5 MB. Uploaded from your computer.</span>
          </div>
        </div>
      </div>
    `, `<button class="btn btn-outline" id="pf-cancel" type="button">Cancel</button><button class="btn btn-primary" id="pf-save" type="button">${isEdit ? 'Save Changes' : 'Add Product'}</button>`);

    $('#pf-cancel').addEventListener('click', closeModal);
    $('#pf-pick').addEventListener('click', () => $('#pf-file').click());
    $('#pf-file').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const status = $('#pf-status');
      if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) { status.textContent = 'Choose a JPG, PNG, WebP or GIF image.'; toast('Unsupported image type.', 'err'); e.target.value = ''; return; }
      if (file.size > 5 * 1024 * 1024) { status.textContent = 'Image is too large. Use an image under 5 MB.'; toast('Image is too large (max 5 MB).', 'err'); e.target.value = ''; return; }
      status.textContent = 'Uploading image…';
      const btn = $('#pf-pick'); btn.disabled = true;
      try {
        const dataUrl = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result);
          r.onerror = () => reject(new Error('Could not read the image file.'));
          r.readAsDataURL(file);
        });
        const res = await api('/api/admin/upload', { method: 'POST', body: JSON.stringify({ name: file.name, data: dataUrl }) });
        $('#pf-img').value = res.url;
        $('#pf-prev').innerHTML = `<img src="${esc(res.url)}" alt="">`;
        status.textContent = 'Image uploaded. Save the product to keep it.';
        toast('Image uploaded');
      } catch (ex) {
        status.textContent = ex.message || 'Upload failed.';
        toast(ex.message || 'Upload failed.', 'err');
      } finally { btn.disabled = false; e.target.value = ''; }
    });

    $('#pf-save').addEventListener('click', async () => {
      const err = $('#pf-err'); err.classList.remove('show');
      const payload = {
        name: $('#pf-name').value.trim(), brand: $('#pf-brand').value.trim(), category: $('#pf-cat').value,
        sku: $('#pf-sku').value.trim(), stock: Number($('#pf-stock').value),
        price: Number($('#pf-price').value), oldPrice: Number($('#pf-old').value) || 0,
        description: $('#pf-desc').value.trim(), image: $('#pf-img').value,
        featured: $('#pf-featured').checked, flashSale: $('#pf-flash').checked, active: $('#pf-active').checked,
      };
      if (payload.name.length < 3) { err.textContent = 'Product name is required.'; err.classList.add('show'); return; }
      if (!(payload.price > 0)) { err.textContent = 'Price must be greater than 0.'; err.classList.add('show'); return; }
      if (payload.oldPrice > 0 && payload.oldPrice < payload.price) { err.textContent = 'Old price cannot be lower than the selling price.'; err.classList.add('show'); return; }
      if (payload.stock < 0 || !Number.isFinite(payload.stock)) { err.textContent = 'Stock cannot be negative.'; err.classList.add('show'); return; }
      const btn = $('#pf-save'); btn.disabled = true; btn.textContent = 'Saving…';
      try {
        if (isEdit) await api('/api/admin/products/' + p.id, { method: 'PUT', body: JSON.stringify(payload) });
        else await api('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) });
        toast(isEdit ? 'Product updated' : 'Product added');
        closeModal();
        await loadData();
      } catch (ex) {
        err.textContent = ex.message; err.classList.add('show');
        btn.disabled = false; btn.textContent = isEdit ? 'Save Changes' : 'Add Product';
      }
    });
  }

  function viewOrders() {
    const all = data.orders;
    const list = orderFilter ? all.filter((o) => o.status === orderFilter) : all;
    const counts = {};
    all.forEach((o) => { counts[o.status] = (counts[o.status] || 0) + 1; });
    $('#admin-view').innerHTML = `
      <div class="card">
        <div class="card-head">
          <div class="toolbar">
            <button class="btn btn-sm ${!orderFilter ? 'btn-dark' : 'btn-outline'}" data-of="">All (${all.length})</button>
            ${STATUSES.map((s) => `<button class="btn btn-sm ${orderFilter === s ? 'btn-dark' : 'btn-outline'}" data-of="${s}">${esc(STATUS_LABEL(s))} (${counts[s] || 0})</button>`).join('')}
          </div>
        </div>
        <div class="table-wrap">
          ${list.length ? `<table class="tbl"><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead><tbody>
            ${list.map((o) => `<tr>
              <td><b>${esc(o.code)}</b><br><small class="muted">${new Date(o.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small></td>
              <td><b>${esc(o.customer.name)}</b><br><small class="muted">${esc(o.customer.phone)} · ${esc(o.customer.city)}</small></td>
              <td>${o.items.reduce((n, i) => n + i.qty, 0)} pcs</td>
              <td><b>${money(o.total)}</b></td>
              <td><span class="pill ${o.paymentMethod === 'bkash' ? 'pink' : o.paymentMethod === 'nagad' ? 'orange' : 'gray'}">${esc(PAY_LABEL[o.paymentMethod] || o.paymentMethod)}</span></td>
              <td><span class="pill ${STATUS_PILL[o.status] || 'gray'}">${esc(STATUS_LABEL(o.status))}</span></td>
              <td><div class="t-actions"><button class="icon-btn" data-view="${esc(o.id)}" title="View order">${icon('arrow')}</button></div></td>
            </tr>`).join('')}
          </tbody></table>` : '<div class="empty">No orders in this view.</div>'}
        </div>
      </div>`;
    $$('[data-of]').forEach((b) => b.addEventListener('click', () => { orderFilter = b.dataset.of; viewOrders(); }));
    $$('[data-view]').forEach((b) => b.addEventListener('click', () => openOrder(data.orders.find((o) => o.id === b.dataset.view))));
  }

  function STATUS_LABEL(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function openOrder(o) {
    if (!o) return;
    openModal('Order ' + o.code, `
      <div class="od-grid">
        <div class="od-box"><h4>Customer</h4><p><b>${esc(o.customer.name)}</b><br>${esc(o.customer.phone)}<br>${esc(o.customer.address)}, ${esc(o.customer.city)}<br><small class="muted">Zone: ${o.customer.zone === 'dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}</small></p></div>
        <div class="od-box"><h4>Payment</h4><p><b>${esc(PAY_LABEL[o.paymentMethod] || o.paymentMethod)}</b><br>${o.paymentMethod === 'cod' ? 'Collect on delivery' : 'Confirm the payment before dispatch'}<br><small class="muted">${new Date(o.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</small></p></div>
      </div>
      <div class="od-box" style="margin-bottom:14px">
        <h4>Items</h4>
        ${o.items.map((it) => `<div class="od-item"><span>${esc(it.name)} <small class="muted">× ${it.qty}</small></span><b>${money(it.price * it.qty)}</b></div>`).join('')}
        <div class="od-item"><span class="muted">Subtotal</span><span>${money(o.subtotal)}</span></div>
        <div class="od-item"><span class="muted">Delivery</span><span>${o.shipping === 0 ? 'Free' : money(o.shipping)}</span></div>
        <div class="od-item" style="font-size:15px"><b>Total</b><b>${money(o.total)}</b></div>
      </div>
      ${o.note ? `<div class="od-box" style="margin-bottom:14px"><h4>Customer Note</h4><p>${esc(o.note)}</p></div>` : ''}
      <div class="f-row">
        <div class="field" style="margin:0"><label>Order Status</label>
          <select id="od-status">${STATUSES.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${STATUS_LABEL(s)}</option>`).join('')}</select>
        </div>
      </div>
    `, `<button class="btn btn-danger" id="od-del" type="button">${icon('trash')} Delete</button><span style="flex:1"></span><button class="btn btn-outline" id="od-close" type="button">Close</button><button class="btn btn-primary" id="od-save" type="button">Update Status</button>`);

    $('#od-close').addEventListener('click', closeModal);
    $('#od-del').addEventListener('click', async () => {
      if (!confirm('Delete this order permanently?')) return;
      try { await api('/api/admin/orders/' + o.id, { method: 'DELETE' }); toast('Order deleted'); closeModal(); await loadData(); }
      catch (ex) { toast(ex.message, 'err'); }
    });
    $('#od-save').addEventListener('click', async () => {
      try {
        await api('/api/admin/orders/' + o.id, { method: 'PUT', body: JSON.stringify({ status: $('#od-status').value }) });
        toast('Order status updated'); closeModal(); await loadData();
      } catch (ex) { toast(ex.message, 'err'); }
    });
  }

  function viewSettings() {
    const s = data.settings;
    $('#admin-view').innerHTML = `
      <div class="grid g2">
        <div class="card">
          <div class="card-head"><div><h2>Store Information</h2><p>Shown on the storefront and footer</p></div></div>
          <div class="err" id="st-err"></div>
          <div class="f-row">
            <div class="field"><label>Store Name</label><input id="st-storeName" value="${esc(s.storeName)}"></div>
            <div class="field"><label>Tagline</label><input id="st-tagline" value="${esc(s.tagline)}"></div>
          </div>
          <div class="field"><label>Announcement Bar</label><input id="st-announcement" value="${esc(s.announcement)}"></div>
          <div class="f-row">
            <div class="field"><label>Phone</label><input id="st-phone" value="${esc(s.phone || '')}"></div>
            <div class="field"><label>Hotline</label><input id="st-hotline" value="${esc(s.hotline || '')}"></div>
          </div>
          <div class="f-row">
            <div class="field"><label>Email</label><input id="st-email" value="${esc(s.email || '')}"></div>
            <div class="field"><label>WhatsApp Number</label><input id="st-whatsapp" value="${esc(s.whatsapp || '')}"></div>
          </div>
          <div class="field"><label>Address</label><textarea id="st-address">${esc(s.address || '')}</textarea></div>
          <div class="f-row">
            <div class="field"><label>Facebook Page URL</label><input id="st-facebook" value="${esc(s.facebook || '')}"></div>
            <div class="field"><label>Admin Display Name</label><input id="st-adminName" value="${esc(s.adminName || 'Admin')}"></div>
          </div>
          <button class="btn btn-primary" id="st-save">Save Store Info</button>
        </div>
        <div>
          <div class="card" style="margin-bottom:16px">
            <div class="card-head"><div><h2>Delivery & Payments</h2><p>Charges used at checkout</p></div></div>
            <div class="f-row3">
              <div class="field"><label>Free delivery over (৳)</label><input id="st-free" type="number" min="0" value="${s.freeShippingThreshold}"></div>
              <div class="field"><label>Inside Dhaka (৳)</label><input id="st-dhk" type="number" min="0" value="${s.shippingFeeDhaka}"></div>
              <div class="field"><label>Outside Dhaka (৳)</label><input id="st-out" type="number" min="0" value="${s.shippingFeeOutside}"></div>
            </div>
            <div class="f-row">
              <div class="field"><label>bKash Number</label><input id="st-bkash" value="${esc(s.bkashNumber || '')}"></div>
              <div class="field"><label>Nagad Number</label><input id="st-nagad" value="${esc(s.nagadNumber || '')}"></div>
            </div>
            <button class="btn btn-primary" id="st-save2">Save Delivery & Payment</button>
          </div>
          <div class="card">
            <div class="card-head"><div><h2>Change Password</h2><p>Minimum 6 characters</p></div></div>
            <div class="err" id="pw-err"></div>
            <div class="field"><label>Current Password</label><input id="pw-cur" type="password" autocomplete="current-password"></div>
            <div class="f-row">
              <div class="field"><label>New Password</label><input id="pw-new" type="password" autocomplete="new-password"></div>
              <div class="field"><label>Confirm New Password</label><input id="pw-conf" type="password" autocomplete="new-password"></div>
            </div>
            <button class="btn btn-dark" id="pw-save">Update Password</button>
          </div>
        </div>
      </div>`;

    const val = (id) => $('#' + id).value.trim();
    const saveStore = async () => {
      const err = $('#st-err'); err.classList.remove('show');
      try {
        await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify({
          storeName: val('st-storeName'), tagline: val('st-tagline'), announcement: val('st-announcement'),
          phone: val('st-phone'), hotline: val('st-hotline'), email: val('st-email'), whatsapp: val('st-whatsapp'),
          address: val('st-address'), facebook: val('st-facebook'), adminName: val('st-adminName'),
        }) });
        toast('Store info saved'); await loadData();
      } catch (ex) { err.textContent = ex.message; err.classList.add('show'); }
    };
    const saveDelivery = async () => {
      const err = $('#st-err'); err.classList.remove('show');
      try {
        await api('/api/admin/settings', { method: 'PUT', body: JSON.stringify({
          freeShippingThreshold: Number(val('st-free')), shippingFeeDhaka: Number(val('st-dhk')), shippingFeeOutside: Number(val('st-out')),
          bkashNumber: val('st-bkash'), nagadNumber: val('st-nagad'),
        }) });
        toast('Delivery & payment saved'); await loadData();
      } catch (ex) { err.textContent = ex.message; err.classList.add('show'); }
    };
    $('#st-save').addEventListener('click', saveStore);
    $('#st-save2').addEventListener('click', saveDelivery);
    $('#pw-save').addEventListener('click', async () => {
      const err = $('#pw-err'); err.classList.remove('show');
      if (val('pw-new').length < 6) { err.textContent = 'New password must be at least 6 characters.'; err.classList.add('show'); return; }
      if (val('pw-new') !== val('pw-conf')) { err.textContent = 'New password and confirmation do not match.'; err.classList.add('show'); return; }
      try {
        await api('/api/admin/password', { method: 'POST', body: JSON.stringify({ current: $('#pw-cur').value, next: $('#pw-new').value }) });
        $('#pw-cur').value = ''; $('#pw-new').value = ''; $('#pw-conf').value = '';
        toast('Password updated');
      } catch (ex) { err.textContent = ex.message; err.classList.add('show'); }
    });
  }

  window.addEventListener('hashchange', render);

  /* boot */
  if (token) bootApp(); else showLogin();
})();
