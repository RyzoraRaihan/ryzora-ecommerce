/* RYZORA admin panel */
(function () {
  'use strict';
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const icon = window.icon;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '৳' + Number(n || 0).toLocaleString('en-IN');
  const TOKEN_KEY = 'ryzora_admin_token';
  const STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
  const ICON_CHOICES = ['zap', 'battery', 'headphones', 'wifi', 'heart', 'box', 'tag', 'gift', 'sparkle', 'shield'];

  let token = localStorage.getItem(TOKEN_KEY) || '';
  let data = null; // { settings, categories, products, orders, stats }
  let page = 'dashboard';
  const ui = { pq: '', pcat: '', pstatus: '', oq: '', ostatus: '' };

  function toast(msg, type) {
    const el = document.createElement('div');
    el.className = 'toast' + (type === 'error' ? ' error' : '');
    el.innerHTML = icon(type === 'error' ? 'alert' : 'check') + '<span>' + esc(msg) + '</span>';
    $('#toast-wrap').appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 320); }, 2500);
  }

  async function api(path, opts) {
    const o = Object.assign({ headers: {} }, opts || {});
    if (token) o.headers.Authorization = 'Bearer ' + token;
    if (o.body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(o.body); }
    const res = await fetch(path, o);
    let body = {};
    try { body = await res.json(); } catch (e) { /* ignore */ }
    if (res.status === 401 && path !== '/api/admin/login') { logout(true); throw new Error('Session expired. Please log in again.'); }
    if (!res.ok) throw new Error(body.error || 'Something went wrong.');
    return body;
  }

  function fmtDate(ts) { return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function fmtDateTime(ts) { return new Date(ts).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  const findProduct = (id) => data.products.find((p) => p.id === id);
  const catTitle = (name) => { const c = data.categories.find((x) => x.name === name); return c ? (c.title || c.name) : name; };
  const statusPill = (s) => `<span class="status-pill st-${esc(s)}">${esc(s)}</span>`;

  /* ---------- login ---------- */
  function renderLogin() {
    document.title = 'Admin Login — RYZORA';
    $('#admin-root').innerHTML = `
      <div class="login">
        <div class="login-art">
          <a href="/" class="logo"><img src="/images/logo.png" alt="RYZORA"></a>
          <div>
            <h1>Run your store from one clean dashboard.</h1>
            <p>Manage products, stock, orders and delivery settings for RYZORA — no coding needed.</p>
          </div>
          <div class="la-foot">© ${new Date().getFullYear()} RYZORA · Smart Choice. Better Life.</div>
        </div>
        <div class="login-form-wrap">
          <form class="login-form" id="login-form" novalidate>
            <h2>Admin Login</h2>
            <p>Sign in to open the RYZORA admin panel.</p>
            <div id="login-err"></div>
            <div class="field"><label for="lg-user">Username</label><input id="lg-user" autocomplete="username" placeholder="admin" value=""></div>
            <div class="field"><label for="lg-pass">Password</label>
              <div class="input-wrap"><input id="lg-pass" type="password" autocomplete="current-password" placeholder="Your password"><button type="button" id="lg-eye" aria-label="Show password">${icon('eye')}</button></div>
            </div>
            <button type="submit" class="btn btn-primary btn-block" id="lg-btn" style="margin-top:6px">Log In ${icon('arrow-right')}</button>
            <div class="login-demo">Demo login — username: <b>admin</b> · password: <b>admin123</b><br>Change the password from Settings after your first login.</div>
            <a href="/" class="link-store">${icon('external')} Back to store</a>
          </form>
        </div>
      </div>`;
    $('#lg-eye').addEventListener('click', () => { const p = $('#lg-pass'); p.type = p.type === 'password' ? 'text' : 'password'; });
    $('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('#login-err'); err.innerHTML = '';
      const username = $('#lg-user').value.trim(), password = $('#lg-pass').value;
      if (!username || !password) { err.innerHTML = `<div class="form-err">${icon('alert')}<span>Enter your username and password.</span></div>`; return; }
      const btn = $('#lg-btn'); btn.disabled = true; btn.textContent = 'Logging in…';
      try {
        const res = await api('/api/admin/login', { method: 'POST', body: { username, password } });
        token = res.token; localStorage.setItem(TOKEN_KEY, token);
        await boot();
      } catch (ex) {
        err.innerHTML = `<div class="form-err">${icon('alert')}<span>${esc(ex.message)}</span></div>`;
        btn.disabled = false; btn.innerHTML = 'Log In ' + icon('arrow-right');
      }
    });
    const u = $('#lg-user'); if (u) u.focus();
  }

  function logout(silent) {
    if (!silent) { api('/api/admin/logout', { method: 'POST' }).catch(() => {}); toast('Logged out'); }
    token = ''; data = null; localStorage.removeItem(TOKEN_KEY);
    renderLogin();
  }

  /* ---------- shell ---------- */
  const NAV = [
    ['dashboard', 'Dashboard', 'grid'],
    ['products', 'Products', 'package'],
    ['orders', 'Orders', 'cart'],
    ['categories', 'Categories', 'folder'],
    ['settings', 'Store Settings', 'settings'],
  ];
  const TITLES = {
    dashboard: ['Dashboard', 'Overview of your store performance.'],
    products: ['Products', 'Add, edit and manage your store inventory.'],
    orders: ['Orders', 'Confirm, pack and track customer orders.'],
    categories: ['Categories', 'Organise products into store categories.'],
    settings: ['Store Settings', 'Store info, delivery charges and admin password.'],
  };

  function renderShell() {
    const s = data.settings;
    $('#admin-root').innerHTML = `
      <div class="shell">
        <aside class="sidebar" id="sidebar">
          <a href="#/dashboard" class="side-logo"><img src="/images/logo.png" alt="RYZORA"><span class="side-tag">Admin</span></a>
          <div class="side-label">Menu</div>
          <nav class="side-nav" id="side-nav">
            ${NAV.map(([k, label, ic]) => `<a href="#/${k}" data-page="${k}">${icon(ic)}<span>${label}</span>${k === 'orders' ? `<span class="pill" id="nav-orders-pill">${data.stats.pendingOrders}</span>` : ''}</a>`).join('')}
          </nav>
          <div class="side-bottom">
            <div class="side-user"><span class="side-av">${esc((s.adminName || 'A')[0].toUpperCase())}</span><span><b>${esc(s.adminName || 'Store Admin')}</b><span>@${esc(s.adminUser)}</span></span></div>
            <a href="/" target="_blank" class="side-btn">${icon('external')} View Store</a>
            <button class="side-btn logout" id="btn-logout">${icon('logout')} Log Out</button>
          </div>
        </aside>
        <div class="side-backdrop hide" id="side-backdrop"></div>
        <div class="main">
          <header class="topbar">
            <div style="display:flex;align-items:center;gap:12px">
              <button class="top-menu" id="top-menu" aria-label="Open menu">${icon('menu')}</button>
              <div><h1 id="page-title">Dashboard</h1><p id="page-sub"></p></div>
            </div>
            <div class="top-actions">
              <a href="/" target="_blank" class="btn btn-ghost btn-sm">${icon('external')} Visit Store</a>
              <button class="btn btn-primary btn-sm" id="top-add-product">${icon('plus')} Add Product</button>
            </div>
          </header>
          <div class="content"><div class="content-inner" id="page-content"></div></div>
        </div>
      </div>`;

    $('#btn-logout').addEventListener('click', () => logout(false));
    $('#top-menu').addEventListener('click', () => { $('#sidebar').classList.add('open'); $('#side-backdrop').classList.remove('hide'); });
    $('#side-backdrop').addEventListener('click', closeSidebar);
    $('#top-add-product').addEventListener('click', () => openProductModal(null));
    $$('#side-nav a').forEach((a) => a.addEventListener('click', closeSidebar));
    renderPage();
  }
  function closeSidebar() { $('#sidebar').classList.remove('open'); $('#side-backdrop').classList.add('hide'); }

  function renderPage() {
    const t = TITLES[page] || TITLES.dashboard;
    $('#page-title').textContent = t[0]; $('#page-sub').textContent = t[1];
    $$('#side-nav a').forEach((a) => a.classList.toggle('active', a.getAttribute('data-page') === page));
    document.title = t[0] + ' — RYZORA Admin';
    const pill = $('#nav-orders-pill'); if (pill) pill.textContent = data.stats.pendingOrders;
    const box = $('#page-content');
    if (page === 'dashboard') renderDashboard(box);
    else if (page === 'products') renderProducts(box);
    else if (page === 'orders') renderOrders(box);
    else if (page === 'categories') renderCategories(box);
    else renderSettings(box);
  }

  async function refresh() {
    const res = await api('/api/admin/data');
    data = res;
    renderPage();
  }

  /* ---------- dashboard ---------- */
  function renderDashboard(box) {
    const st = data.stats;
    const maxRev = Math.max(1, ...st.days.map((d) => d.revenue));
    const recent = data.orders.slice(0, 6);
    box.innerHTML = `
      <div class="stat-grid">
        <div class="stat-card"><div class="stat-top"><span>Total Revenue</span><span class="stat-ico orange">${icon('cash')}</span></div><div class="stat-val">${money(st.totalRevenue)}</div><div class="stat-sub">Avg. order value <b>${money(st.avgOrder)}</b></div></div>
        <div class="stat-card"><div class="stat-top"><span>Total Orders</span><span class="stat-ico blue">${icon('cart')}</span></div><div class="stat-val">${st.totalOrders}</div><div class="stat-sub"><b>${st.deliveredOrders} delivered</b> · ${st.pendingOrders} pending</div></div>
        <div class="stat-card"><div class="stat-top"><span>Customers</span><span class="stat-ico violet">${icon('users')}</span></div><div class="stat-val">${st.customers}</div><div class="stat-sub">Unique buyers so far</div></div>
        <div class="stat-card"><div class="stat-top"><span>Products</span><span class="stat-ico green">${icon('package')}</span></div><div class="stat-val">${st.activeProducts}<span style="font-size:15px;color:var(--muted);font-weight:700"> / ${st.totalProducts}</span></div><div class="stat-sub">${st.lowStock.length ? `<b style="color:var(--amber)">${st.lowStock.length} low on stock</b>` : 'Stock levels look healthy'}</div></div>
      </div>
      <div class="dash-grid">
        <div class="panel">
          <div class="panel-head"><div><h2>Revenue — Last 7 Days</h2><p>Orders that are not cancelled</p></div><span class="flag-badge">${money(st.days.reduce((s, d) => s + d.revenue, 0))} this week</span></div>
          <div class="panel-body">
            <div class="chart">
              ${st.days.map((d) => `<div class="chart-col" title="${d.date}: ${money(d.revenue)} · ${d.orders} orders"><div class="chart-bar-wrap"><div class="chart-bar" style="height:${Math.max(3, Math.round((d.revenue / maxRev) * 100))}%"><span>${money(d.revenue)}</span></div></div><em>${esc(d.label)}</em></div>`).join('')}
            </div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-head"><div><h2>Top Selling Products</h2><p>By units sold</p></div></div>
          <div class="panel-body">
            ${st.topProducts.length ? st.topProducts.map((p, i) => `<div class="top-item"><span class="rank ${i === 0 ? 'r1' : ''}">${i + 1}</span><img src="${esc(p.image)}" alt=""><span class="ti-name">${esc(p.name)}</span><span class="ti-meta"><b>${p.qty} sold</b>${money(p.revenue)}</span></div>`).join('') : '<div class="empty-table"><div class="e-ico">' + icon('trend') + '</div><b>No sales yet</b><p>Top selling products will show here.</p></div>'}
          </div>
        </div>
      </div>
      <div class="dash-grid">
        <div class="panel">
          <div class="panel-head"><div><h2>Recent Orders</h2><p>Latest customer orders</p></div><a href="#/orders" class="btn btn-ghost btn-sm">View all orders ${icon('arrow-right')}</a></div>
          <div class="table-wrap">
            ${recent.length ? `<table class="tbl"><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead><tbody>
              ${recent.map((o) => `<tr><td><b>${esc(o.code)}</b><br><small class="muted">${fmtDateTime(o.createdAt)}</small></td><td class="cust"><b>${esc(o.customer.name)}</b><small>${esc(o.customer.phone)}</small></td><td class="num">${money(o.total)}</td><td>${statusPill(o.status)}</td></tr>`).join('')}
            </tbody></table>` : '<div class="empty-table"><div class="e-ico">' + icon('cart') + '</div><b>No orders yet</b><p>New orders will appear here automatically.</p></div>'}
          </div>
        </div>
        <div class="panel">
          <div class="panel-head"><div><h2>Low Stock Alert</h2><p>Products with 5 or fewer units</p></div></div>
          <div class="panel-body">
            ${st.lowStock.length ? st.lowStock.map((p) => `<div class="mini-alert"><img src="${esc(p.image)}" alt=""><b>${esc(p.name)}</b><span>${p.stock} left</span></div>`).join('') : '<div class="empty-table" style="padding:26px 10px"><div class="e-ico">' + icon('check') + '</div><b>All good</b><p>No product is running low on stock.</p></div>'}
          </div>
        </div>
      </div>`;
  }

  /* ---------- products ---------- */
  function filteredProducts() {
    const q = ui.pq.trim().toLowerCase();
    return data.products.filter((p) => {
      if (ui.pcat && p.category !== ui.pcat) return false;
      if (ui.pstatus === 'active' && !p.active) return false;
      if (ui.pstatus === 'hidden' && p.active) return false;
      if (ui.pstatus === 'low' && p.stock > 5) return false;
      if (q && !(p.name + ' ' + p.sku + ' ' + p.brand + ' ' + p.category).toLowerCase().includes(q)) return false;
      return true;
    });
  }
  function renderProducts(box) {
    box.innerHTML = `
      <div class="toolbar">
        <div class="tb-search">${icon('search')}<input id="pq" placeholder="Search products, SKU or brand…" value="${esc(ui.pq)}"></div>
        <select class="tb-select" id="pcat"><option value="">All categories</option>${data.categories.map((c) => `<option value="${esc(c.name)}" ${ui.pcat === c.name ? 'selected' : ''}>${esc(c.title || c.name)}</option>`).join('')}</select>
        <select class="tb-select" id="pstatus">
          <option value="" ${ui.pstatus === '' ? 'selected' : ''}>All status</option>
          <option value="active" ${ui.pstatus === 'active' ? 'selected' : ''}>Active</option>
          <option value="hidden" ${ui.pstatus === 'hidden' ? 'selected' : ''}>Hidden</option>
          <option value="low" ${ui.pstatus === 'low' ? 'selected' : ''}>Low stock (≤ 5)</option>
        </select>
        <span class="tb-count" id="pcount"></span>
        <button class="btn btn-primary btn-sm" id="p-add">${icon('plus')} Add Product</button>
      </div>
      <div class="panel"><div class="table-wrap" id="ptable"></div></div>`;
    const draw = () => {
      const list = filteredProducts();
      $('#pcount').textContent = list.length + ' of ' + data.products.length + ' products';
      $('#ptable').innerHTML = list.length ? `<table class="tbl"><thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Flags</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead><tbody>
        ${list.map((p) => `<tr>
          <td><div class="prod-cell"><img src="${esc(p.image)}" alt=""><div><b>${esc(p.name)}</b><small>${esc(p.sku)} · ${esc(p.brand)}</small></div></div></td>
          <td>${esc(catTitle(p.category))}</td>
          <td class="num">${money(p.price)}${p.oldPrice > p.price ? `<br><small class="muted" style="text-decoration:line-through;font-weight:600">${money(p.oldPrice)}</small>` : ''}</td>
          <td><span class="stock-pill ${p.stock === 0 ? 'out' : p.stock <= 5 ? 'low' : ''}">${p.stock === 0 ? 'Out of stock' : p.stock + ' pcs'}</span></td>
          <td>${p.featured ? '<span class="flag-badge">Featured</span> ' : ''}${p.flashSale ? '<span class="flag-badge blue">Flash sale</span>' : ''}${!p.featured && !p.flashSale ? '<span class="muted">—</span>' : ''}</td>
          <td><label class="switch" title="Show on store"><input type="checkbox" data-toggle-active="${esc(p.id)}" ${p.active ? 'checked' : ''}><span></span></label></td>
          <td><div class="actions"><button class="icon-act" data-edit-product="${esc(p.id)}" title="Edit">${icon('edit')}</button><button class="icon-act danger" data-del-product="${esc(p.id)}" title="Delete">${icon('trash')}</button></div></td>
        </tr>`).join('')}</tbody></table>` : `<div class="empty-table"><div class="e-ico">${icon('package')}</div><b>No products found</b><p>Try a different search, or add a new product.</p><button class="btn btn-primary btn-sm" id="p-add-empty">${icon('plus')} Add Product</button></div>`;
      const emptyAdd = $('#p-add-empty'); if (emptyAdd) emptyAdd.addEventListener('click', () => openProductModal(null));
    };
    $('#pq').addEventListener('input', (e) => { ui.pq = e.target.value; draw(); });
    $('#pcat').addEventListener('change', (e) => { ui.pcat = e.target.value; draw(); });
    $('#pstatus').addEventListener('change', (e) => { ui.pstatus = e.target.value; draw(); });
    $('#p-add').addEventListener('click', () => openProductModal(null));
    $('#ptable').addEventListener('click', (e) => {
      const ed = e.target.closest('[data-edit-product]'); if (ed) { openProductModal(findProduct(ed.getAttribute('data-edit-product'))); return; }
      const del = e.target.closest('[data-del-product]'); if (del) {
        const p = findProduct(del.getAttribute('data-del-product'));
        openConfirm('Delete product?', `“${p.name}” will be removed from the store. This cannot be undone.`, async () => {
          await api('/api/admin/products/' + p.id, { method: 'DELETE' });
          await refresh(); toast('Product deleted');
        });
      }
    });
    $('#ptable').addEventListener('change', async (e) => {
      const tg = e.target.closest('[data-toggle-active]'); if (!tg) return;
      const p = findProduct(tg.getAttribute('data-toggle-active'));
      try { await api('/api/admin/products/' + p.id, { method: 'PUT', body: Object.assign({}, p, { active: tg.checked }) }); await refresh(); toast(tg.checked ? 'Product is now visible on the store' : 'Product hidden from the store'); }
      catch (ex) { toast(ex.message, 'error'); await refresh(); }
    });
    draw();
  }

  function openProductModal(product) {
    const p = product || { name: '', sku: '', brand: '', category: data.categories[0] ? data.categories[0].name : '', price: '', oldPrice: '', stock: 20, image: '', description: '', featured: false, flashSale: false, active: true };
    const isEdit = !!product;
    const img = p.image || '/images/placeholder.svg';
    $('#modal-root').innerHTML = `
      <div class="modal-overlay" data-overlay>
        <form class="modal" id="product-form" novalidate>
          <div class="modal-head"><div><h3>${isEdit ? 'Edit Product' : 'Add New Product'}</h3><p>${isEdit ? 'Update product details, price or stock.' : 'Fill in the product details to publish it on your store.'}</p></div><button type="button" class="modal-close" data-close>${icon('x')}</button></div>
          <div class="modal-body">
            <div id="pf-err"></div>
            <div class="form-grid">
              <div class="field full"><label>Product Name <span>*</span></label><input name="name" value="${esc(p.name)}" placeholder="e.g. Hoco J155 20000mAh Power Bank" maxlength="140"></div>
              <div class="field"><label>Category <span>*</span></label><select name="category">${data.categories.map((c) => `<option value="${esc(c.name)}" ${p.category === c.name ? 'selected' : ''}>${esc(c.title || c.name)}</option>`).join('')}</select></div>
              <div class="field"><label>Brand</label><input name="brand" value="${esc(p.brand)}" placeholder="e.g. Hoco"></div>
              <div class="field"><label>SKU</label><input name="sku" value="${esc(p.sku)}" placeholder="Auto if empty"></div>
              <div class="field"><label>URL Slug</label><input name="slug" value="${esc(p.slug || '')}" placeholder="Auto from name"></div>
              <div class="form-row-3 field full" style="gap:14px">
                <div class="field"><label>Selling Price (৳) <span>*</span></label><input name="price" type="number" min="1" step="1" value="${p.price === '' ? '' : p.price}" placeholder="0"></div>
                <div class="field"><label>Old Price (৳)</label><input name="oldPrice" type="number" min="0" step="1" value="${p.oldPrice ? p.oldPrice : ''}" placeholder="0 = no discount"></div>
                <div class="field"><label>Stock (pcs)</label><input name="stock" type="number" min="0" step="1" value="${p.stock}"></div>
              </div>
              <div class="field full"><label>Product Image</label>
                <div class="img-row">
                  <img class="img-preview" id="pf-prev" src="${esc(img)}" alt="">
                  <div class="img-meta">
                    <input type="hidden" name="image" id="pf-img" value="${esc(p.image)}">
                    <input type="file" id="pf-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden>
                    <button type="button" class="btn btn-ghost" id="pf-pick">${icon('image')} Choose Image</button>
                    <span class="hint">Upload a JPG, PNG, WebP or GIF from your computer (max 5 MB).</span>
                  </div>
                </div>
              </div>
              <div class="field full"><label>Description</label><textarea name="description" placeholder="Short product description shown on the product page.">${esc(p.description)}</textarea></div>
              <div class="field full"><label>Options</label>
                <div class="check-row">
                  <label class="check-box"><input type="checkbox" name="featured" ${p.featured ? 'checked' : ''}> Featured (Popular Products)</label>
                  <label class="check-box"><input type="checkbox" name="flashSale" ${p.flashSale ? 'checked' : ''}> Show in Flash Deals</label>
                  <label class="check-box"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Visible on store</label>
                </div>
              </div>
            </div>
          </div>
          <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button type="submit" class="btn btn-primary" id="pf-save">${icon('check')} ${isEdit ? 'Save Changes' : 'Add Product'}</button></div>
        </form>
      </div>`;
    document.body.style.overflow = 'hidden';
    $('#pf-pick').addEventListener('click', () => $('#pf-file').click());
    $('#pf-file').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const errBox = $('#pf-err');
      errBox.innerHTML = '';
      const showErr = (msg) => { errBox.innerHTML = `<div class="form-err">${icon('alert')}<span>${esc(msg)}</span></div>`; };
      if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) { showErr('Choose a JPG, PNG, WebP or GIF image.'); e.target.value = ''; return; }
      if (file.size > 5 * 1024 * 1024) { showErr('Image is too large. Use an image under 5 MB.'); e.target.value = ''; return; }
      const prev = $('#pf-prev');
      const oldSrc = prev.getAttribute('src');
      const pick = $('#pf-pick');
      const pickHtml = pick.innerHTML;
      pick.disabled = true; pick.textContent = 'Uploading…'; prev.style.opacity = '.45';
      try {
        const dataUrl = await new Promise((res, rej) => {
          const r = new FileReader();
          r.onload = () => res(r.result);
          r.onerror = () => rej(new Error('Could not read the file. Please try again.'));
          r.readAsDataURL(file);
        });
        const out = await api('/api/admin/upload', { method: 'POST', body: { name: file.name, data: dataUrl } });
        $('#pf-img').value = out.url;
        prev.src = out.url;
        toast('Image uploaded');
      } catch (ex) {
        prev.src = oldSrc;
        showErr(ex.message);
      } finally {
        pick.disabled = false; pick.innerHTML = pickHtml; prev.style.opacity = ''; e.target.value = '';
      }
    });
    $('#product-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const body = {
        name: fd.get('name'), category: fd.get('category'), brand: fd.get('brand'), sku: fd.get('sku'), slug: fd.get('slug'),
        price: fd.get('price'), oldPrice: fd.get('oldPrice'), stock: fd.get('stock'), image: fd.get('image'), description: fd.get('description'),
        featured: fd.get('featured') === 'on', flashSale: fd.get('flashSale') === 'on', active: fd.get('active') === 'on',
      };
      const btn = $('#pf-save'); btn.disabled = true;
      try {
        if (isEdit) await api('/api/admin/products/' + product.id, { method: 'PUT', body });
        else await api('/api/admin/products', { method: 'POST', body });
        closeModal(); await refresh(); toast(isEdit ? 'Product updated' : 'Product added to store');
      } catch (ex) {
        $('#pf-err').innerHTML = `<div class="form-err">${icon('alert')}<span>${esc(ex.message)}</span></div>`;
        btn.disabled = false;
      }
    });
  }

  function openConfirm(title, text, onYes) {
    $('#modal-root').innerHTML = `
      <div class="modal-overlay" data-overlay><div class="modal sm">
        <div class="modal-head"><h3>${esc(title)}</h3><button class="modal-close" data-close>${icon('x')}</button></div>
        <div class="modal-body"><p style="font-size:14.5px;color:#475467">${esc(text)}</p></div>
        <div class="modal-foot"><button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-danger" id="confirm-yes">Yes, continue</button></div>
      </div></div>`;
    document.body.style.overflow = 'hidden';
    $('#confirm-yes').addEventListener('click', async () => {
      const b = $('#confirm-yes'); b.disabled = true; b.textContent = 'Please wait…';
      try { await onYes(); closeModal(); } catch (ex) { toast(ex.message, 'error'); b.disabled = false; b.textContent = 'Yes, continue'; }
    });
  }
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeModal();
    else if (e.target.matches('[data-overlay]')) closeModal();
  });

  /* ---------- orders ---------- */
  const PAY_LABEL = { cod: 'Cash on Delivery', bkash: 'bKash', nagad: 'Nagad' };
  function renderOrders(box) {
    box.innerHTML = `
      <div class="toolbar">
        <div class="tb-search">${icon('search')}<input id="oq" placeholder="Search order ID, customer name or phone…" value="${esc(ui.oq)}"></div>
        <select class="tb-select" id="ostatus">
          <option value="" ${ui.ostatus === '' ? 'selected' : ''}>All statuses</option>
          ${STATUSES.map((s) => `<option value="${s}" ${ui.ostatus === s ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)} (${data.stats.statusCounts[s] || 0})</option>`).join('')}
        </select>
        <span class="tb-count" id="ocount"></span>
      </div>
      <div class="panel"><div class="table-wrap" id="otable"></div></div>`;
    const draw = () => {
      const q = ui.oq.trim().toLowerCase();
      const list = data.orders.filter((o) => {
        if (ui.ostatus && o.status !== ui.ostatus) return false;
        if (q && !(o.code + ' ' + o.customer.name + ' ' + o.customer.phone + ' ' + o.customer.city).toLowerCase().includes(q)) return false;
        return true;
      });
      $('#ocount').textContent = list.length + ' of ' + data.orders.length + ' orders';
      $('#otable').innerHTML = list.length ? `<table class="tbl"><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th style="text-align:right">Actions</th></tr></thead><tbody>
        ${list.map((o) => `<tr>
          <td><b>${esc(o.code)}</b><br><small class="muted">${fmtDateTime(o.createdAt)}</small></td>
          <td class="cust"><b>${esc(o.customer.name)}</b><small>${esc(o.customer.phone)} · ${esc(o.customer.city)}</small></td>
          <td>${o.items.reduce((s, i) => s + i.qty, 0)} pcs</td>
          <td class="num">${money(o.total)}</td>
          <td><span class="flag-badge ${o.paymentMethod === 'bkash' ? '' : o.paymentMethod === 'nagad' ? 'blue' : 'gray'}">${esc(PAY_LABEL[o.paymentMethod] || o.paymentMethod)}</span></td>
          <td>${statusPill(o.status)}</td>
          <td><div class="actions"><button class="btn btn-ghost btn-sm" data-view-order="${esc(o.id)}">${icon('eye')} View</button></div></td>
        </tr>`).join('')}</tbody></table>` : `<div class="empty-table"><div class="e-ico">${icon('cart')}</div><b>No orders found</b><p>Orders will appear here as soon as customers check out.</p></div>`;
    };
    $('#oq').addEventListener('input', (e) => { ui.oq = e.target.value; draw(); });
    $('#ostatus').addEventListener('change', (e) => { ui.ostatus = e.target.value; draw(); });
    $('#otable').addEventListener('click', (e) => {
      const v = e.target.closest('[data-view-order]'); if (v) openOrderModal(data.orders.find((o) => o.id === v.getAttribute('data-view-order')));
    });
    draw();
  }

  function openOrderModal(o) {
    if (!o) return;
    const c = o.customer;
    $('#modal-root').innerHTML = `
      <div class="modal-overlay" data-overlay><div class="modal">
        <div class="modal-head"><div><h3>Order ${esc(o.code)}</h3><p>Placed on ${fmtDateTime(o.createdAt)}</p></div><button class="modal-close" data-close>${icon('x')}</button></div>
        <div class="modal-body">
          <div class="od-status-row">
            <label>Order status</label>
            <select id="od-status">${STATUSES.map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('')}</select>
            <button class="btn btn-primary btn-sm" id="od-save">${icon('check')} Update Status</button>
          </div>
          <div class="od-grid">
            <div class="od-box"><h4>Customer</h4><p><b>${esc(c.name)}</b><br><a href="tel:${esc(c.phone)}" style="color:var(--brand-dark);font-weight:700">${esc(c.phone)}</a></p></div>
            <div class="od-box"><h4>Delivery Address</h4><p>${esc(c.address)}, ${esc(c.city)}<br><span style="color:var(--muted)">${c.zone === 'dhaka' ? 'Inside Dhaka / Chattogram' : 'Outside Dhaka / Chattogram'}</span></p></div>
            <div class="od-box"><h4>Payment</h4><p><b>${esc(PAY_LABEL[o.paymentMethod] || o.paymentMethod)}</b><br><span style="color:var(--muted)">${o.paymentMethod === 'cod' ? 'Collect on delivery' : 'Confirm payment before dispatch'}</span></p></div>
            <div class="od-box"><h4>Note</h4><p>${o.note ? esc(o.note) : '<span style="color:var(--muted)">No note from customer</span>'}</p></div>
          </div>
          <h4 style="font-size:13px;margin-bottom:10px">Items (${o.items.reduce((s, i) => s + i.qty, 0)} pcs)</h4>
          <div class="od-items">${o.items.map((i) => `<div class="od-item"><img src="${esc(i.image)}" alt=""><span class="n">${esc(i.name)}<small>Qty: ${i.qty} × ${money(i.price)}</small></span><span class="p">${money(i.price * i.qty)}</span></div>`).join('')}</div>
          <div class="od-totals">
            <div class="od-row"><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
            <div class="od-row"><span>Delivery charge</span><span>${o.shipping === 0 ? 'Free' : money(o.shipping)}</span></div>
            <div class="od-row big"><span>Total</span><span>${money(o.total)}</span></div>
          </div>
        </div>
        <div class="modal-foot"><button class="btn btn-ghost" data-close>Close</button></div>
      </div></div>`;
    document.body.style.overflow = 'hidden';
    $('#od-save').addEventListener('click', async () => {
      const status = $('#od-status').value;
      const btn = $('#od-save'); btn.disabled = true;
      try {
        await api('/api/admin/orders/' + o.id, { method: 'PUT', body: { status } });
        closeModal(); await refresh(); toast('Order status updated to ' + status);
      } catch (ex) { toast(ex.message, 'error'); btn.disabled = false; }
    });
  }

  /* ---------- categories ---------- */
  function renderCategories(box) {
    box.innerHTML = `
      <div class="toolbar">
        <span class="tb-count" style="margin-left:0">${data.categories.length} categories</span>
        <button class="btn btn-primary btn-sm" id="c-add" style="margin-left:auto">${icon('plus')} Add Category</button>
      </div>
      <div class="cat-cards" id="cat-cards">
        ${data.categories.map((c) => {
          const count = data.products.filter((p) => p.category === c.name).length;
          return `<div class="cat-card">
            <span class="cc-ico">${icon(c.icon || 'box')}</span>
            <div><b>${esc(c.title || c.name)}</b><small>${esc(c.name)} · ${count} ${count === 1 ? 'product' : 'products'}</small></div>
            <div class="cc-actions"><button class="icon-act" data-edit-cat="${esc(c.id)}" title="Edit">${icon('edit')}</button><button class="icon-act danger" data-del-cat="${esc(c.id)}" title="Delete">${icon('trash')}</button></div>
          </div>`;
        }).join('')}
      </div>`;
    $('#c-add').addEventListener('click', () => openCategoryModal(null));
    $('#cat-cards').addEventListener('click', (e) => {
      const ed = e.target.closest('[data-edit-cat]'); if (ed) { openCategoryModal(data.categories.find((c) => c.id === ed.getAttribute('data-edit-cat'))); return; }
      const del = e.target.closest('[data-del-cat]'); if (del) {
        const c = data.categories.find((x) => x.id === del.getAttribute('data-del-cat'));
        openConfirm('Delete category?', `“${c.title || c.name}” will be removed. Categories with products cannot be deleted.`, async () => {
          await api('/api/admin/categories/' + c.id, { method: 'DELETE' }); await refresh(); toast('Category deleted');
        });
      }
    });
  }

  function openCategoryModal(cat) {
    const c = cat || { name: '', title: '', icon: 'box' };
    const isEdit = !!cat;
    $('#modal-root').innerHTML = `
      <div class="modal-overlay" data-overlay><form class="modal sm" id="cat-form" novalidate>
        <div class="modal-head"><div><h3>${isEdit ? 'Edit Category' : 'Add Category'}</h3><p>Categories appear in the store menu and home page.</p></div><button type="button" class="modal-close" data-close>${icon('x')}</button></div>
        <div class="modal-body"><div id="cf-err"></div>
          <div class="field" style="margin-bottom:14px"><label>Name (short key) <span>*</span></label><input name="name" value="${esc(c.name)}" placeholder="e.g. Power Banks"></div>
          <div class="field" style="margin-bottom:14px"><label>Display Title</label><input name="title" value="${esc(c.title || '')}" placeholder="e.g. Power Banks & Charging"><span class="hint">Shown on the store. Leave empty to use the name.</span></div>
          <div class="field"><label>Icon</label><select name="icon">${ICON_CHOICES.map((i) => `<option value="${i}" ${c.icon === i ? 'selected' : ''}>${i}</option>`).join('')}</select></div>
        </div>
        <div class="modal-foot"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button type="submit" class="btn btn-primary">${icon('check')} ${isEdit ? 'Save Changes' : 'Add Category'}</button></div>
      </form></div>`;
    document.body.style.overflow = 'hidden';
    $('#cat-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const body = { name: fd.get('name'), title: fd.get('title'), icon: fd.get('icon') };
      try {
        if (isEdit) await api('/api/admin/categories/' + cat.id, { method: 'PUT', body });
        else await api('/api/admin/categories', { method: 'POST', body });
        closeModal(); await refresh(); toast(isEdit ? 'Category updated' : 'Category added');
      } catch (ex) { $('#cf-err').innerHTML = `<div class="form-err">${icon('alert')}<span>${esc(ex.message)}</span></div>`; }
    });
  }

  /* ---------- settings ---------- */
  function renderSettings(box) {
    const s = data.settings;
    const val = (v) => esc(v == null ? '' : v);
    box.innerHTML = `
      <div class="settings-grid">
        <div class="settings-stack">
          <form class="panel" id="set-store" novalidate>
            <div class="panel-head"><div><h2>Store Information</h2><p>Name, slogan and the top announcement bar</p></div></div>
            <div class="panel-body">
              <div class="form-grid">
                <div class="field"><label>Store Name</label><input name="storeName" value="${val(s.storeName)}"></div>
                <div class="field"><label>Tagline</label><input name="tagline" value="${val(s.tagline)}"></div>
                <div class="field full"><label>Announcement Bar</label><input name="announcement" value="${val(s.announcement)}"><span class="hint">Shown at the very top of the store.</span></div>
              </div>
              <div class="save-row"><button class="btn btn-primary" type="submit">${icon('check')} Save Information</button></div>
            </div>
          </form>
          <form class="panel" id="set-contact" novalidate>
            <div class="panel-head"><div><h2>Contact & Social Links</h2><p>Shown on product pages, footer and track order</p></div></div>
            <div class="panel-body">
              <div class="form-grid">
                <div class="field"><label>Phone / WhatsApp</label><input name="phone" value="${val(s.phone)}"></div>
                <div class="field"><label>Hotline</label><input name="hotline" value="${val(s.hotline)}"></div>
                <div class="field"><label>Email</label><input name="email" value="${val(s.email)}"></div>
                <div class="field"><label>WhatsApp Number</label><input name="whatsapp" value="${val(s.whatsapp)}"></div>
                <div class="field full"><label>Shop Address</label><textarea name="address" style="min-height:72px">${val(s.address)}</textarea></div>
                <div class="field"><label>Facebook Page</label><input name="facebook" value="${val(s.facebook)}"></div>
                <div class="field"><label>Instagram</label><input name="instagram" value="${val(s.instagram)}"></div>
                <div class="field"><label>TikTok</label><input name="tiktok" value="${val(s.tiktok)}"></div>
                <div class="field"><label>YouTube</label><input name="youtube" value="${val(s.youtube)}"></div>
              </div>
              <div class="save-row"><button class="btn btn-primary" type="submit">${icon('check')} Save Contact Info</button></div>
            </div>
          </form>
        </div>
        <div class="settings-stack">
          <form class="panel" id="set-delivery" novalidate>
            <div class="panel-head"><div><h2>Delivery & Payment</h2><p>Charges used at checkout</p></div></div>
            <div class="panel-body">
              <div class="form-grid">
                <div class="field full"><label>Free Delivery Over (৳)</label><input name="freeShippingThreshold" type="number" min="0" value="${val(s.freeShippingThreshold)}"><span class="hint">Set 0 to disable free delivery.</span></div>
                <div class="field"><label>Inside Dhaka / Chattogram (৳)</label><input name="shippingFeeDhaka" type="number" min="0" value="${val(s.shippingFeeDhaka)}"></div>
                <div class="field"><label>Outside Dhaka / Chattogram (৳)</label><input name="shippingFeeOutside" type="number" min="0" value="${val(s.shippingFeeOutside)}"></div>
                <div class="field"><label>bKash Number</label><input name="bkashNumber" value="${val(s.bkashNumber)}"></div>
                <div class="field"><label>Nagad Number</label><input name="nagadNumber" value="${val(s.nagadNumber)}"></div>
              </div>
              <div class="save-row"><button class="btn btn-primary" type="submit">${icon('check')} Save Delivery Settings</button></div>
            </div>
          </form>
          <form class="panel" id="set-admin" novalidate>
            <div class="panel-head"><div><h2>Admin Account</h2><p>Login username and password for this panel</p></div></div>
            <div class="panel-body">
              <div id="ad-msg"></div>
              <div class="form-grid">
                <div class="field"><label>Display Name</label><input name="adminName" value="${val(s.adminName)}"></div>
                <div class="field"><label>Username</label><input name="adminUser" value="${val(s.adminUser)}"></div>
              </div>
              <div class="save-row" style="margin-bottom:18px"><button class="btn btn-dark" type="submit">${icon('check')} Save Account</button></div>
              <div class="form-grid">
                <div class="field full"><label>Current Password</label><input name="current" type="password" autocomplete="current-password" placeholder="Enter current password"></div>
                <div class="field"><label>New Password</label><input name="next" type="password" autocomplete="new-password" placeholder="At least 6 characters"></div>
                <div class="field"><label>Confirm New Password</label><input name="confirm" type="password" autocomplete="new-password" placeholder="Repeat new password"></div>
              </div>
              <div class="save-row"><button class="btn btn-primary" type="button" id="pw-save">${icon('lock')} Change Password</button></div>
            </div>
          </form>
        </div>
      </div>`;

    const collect = (form, keys) => { const fd = new FormData(form); const out = {}; keys.forEach((k) => { out[k] = fd.get(k); }); return out; };
    const submitSettings = (form, keys, msg) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('button[type="submit"]'); btn.disabled = true;
        try { await api('/api/admin/settings', { method: 'PUT', body: collect(form, keys) }); await refresh(); toast(msg); }
        catch (ex) { toast(ex.message, 'error'); btn.disabled = false; }
      });
    };
    submitSettings($('#set-store'), ['storeName', 'tagline', 'announcement'], 'Store information saved');
    submitSettings($('#set-contact'), ['phone', 'hotline', 'email', 'whatsapp', 'address', 'facebook', 'instagram', 'tiktok', 'youtube'], 'Contact info saved');
    submitSettings($('#set-delivery'), ['freeShippingThreshold', 'shippingFeeDhaka', 'shippingFeeOutside', 'bkashNumber', 'nagadNumber'], 'Delivery settings saved');
    submitSettings($('#set-admin'), ['adminName', 'adminUser'], 'Admin account saved');

    $('#pw-save').addEventListener('click', async () => {
      const form = $('#set-admin');
      const fd = new FormData(form);
      const msg = $('#ad-msg'); msg.innerHTML = '';
      if (!fd.get('current') || !fd.get('next')) { msg.innerHTML = `<div class="form-err">${icon('alert')}<span>Fill in the current and new password.</span></div>`; return; }
      if (fd.get('next') !== fd.get('confirm')) { msg.innerHTML = `<div class="form-err">${icon('alert')}<span>New password and confirm password do not match.</span></div>`; return; }
      try {
        await api('/api/admin/password', { method: 'POST', body: { current: fd.get('current'), next: fd.get('next') } });
        await refresh(); toast('Password changed');
      } catch (ex) { $('#ad-msg').innerHTML = `<div class="form-err">${icon('alert')}<span>${esc(ex.message)}</span></div>`; }
    });
  }

  /* ---------- boot ---------- */
  async function boot() {
    try {
      if (!token) return renderLogin();
      const res = await api('/api/admin/data');
      data = res;
      const hash = location.hash.replace(/^#\/?/, '');
      page = TITLES[hash] ? hash : 'dashboard';
      renderShell();
      if (!boot.bound) {
        boot.bound = true;
        window.addEventListener('hashchange', () => {
          const h = location.hash.replace(/^#\/?/, '');
          if (!data) return;
          page = TITLES[h] ? h : 'dashboard';
          closeModal(); closeSidebar();
          renderPage();
        });
      }
    } catch (e) {
      if (token) { token = ''; localStorage.removeItem(TOKEN_KEY); }
      renderLogin();
    }
  }
  function closeModal() { $('#modal-root').innerHTML = ''; document.body.style.overflow = ''; }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  boot();
})();
