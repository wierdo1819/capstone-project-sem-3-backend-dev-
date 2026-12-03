/* PlateWorks frontend: hash-routed SPA, no build step */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = n => '₹' + Number(n).toLocaleString('en-IN');
const safe = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

const S = { unit: localStorage.getItem('unit') || 'kg', cart: safe('cart', []), token: localStorage.getItem('token'), user: safe('user', null), products: [], month: new Date(), selDay: null };
const CATS = { dumbbells: 'Dumbbells and kettlebells', barbells: 'Barbells and plates', racks: 'Racks and benches', cardio: 'Cardio', accessories: 'Accessories' };
const CAT_ART = { dumbbells: 'dumbbell', barbells: 'barbell', racks: 'rack', cardio: 'treadmill', accessories: 'loop' };

/* ---------- utils ---------- */
const fmtW = kg => S.unit === 'lb' ? `${Math.round(kg * 2.20462 * 2) / 2} lb` : `${kg} kg`;
const varLabel = v => v.kg != null ? fmtW(v.kg) : v.label;
const minPrice = p => Math.min(...p.variants.map(v => v.price));
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const stars = r => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400); }

async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(S.token ? { Authorization: 'Bearer ' + S.token } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && S.token) { logout(true); }
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

/* ---------- product art (inline SVG) ---------- */
function art(p) {
  const c = p.color === '#15191E' ? '#6E7A8C' : p.color, d = 'rgba(0,0,0,.28)', m = '#aeb4bd';
  const shapes = {
    dumbbell: `<rect x="62" y="64" width="76" height="12" rx="4" fill="${m}"/><rect x="38" y="42" width="26" height="56" rx="7" fill="${c}"/><rect x="136" y="42" width="26" height="56" rx="7" fill="${c}"/><rect x="22" y="52" width="16" height="36" rx="5" fill="${d}"/><rect x="162" y="52" width="16" height="36" rx="5" fill="${d}"/>`,
    barbell: `<rect x="6" y="66" width="188" height="8" rx="3" fill="${m}"/><rect x="40" y="26" width="16" height="88" rx="5" fill="${c}"/><rect x="144" y="26" width="16" height="88" rx="5" fill="${c}"/><rect x="58" y="40" width="12" height="60" rx="4" fill="${d}"/><rect x="130" y="40" width="12" height="60" rx="4" fill="${d}"/>`,
    plate: `<circle cx="100" cy="70" r="56" fill="${c}"/><circle cx="100" cy="70" r="46" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="3"/><circle cx="100" cy="70" r="12" fill="#e9ebee"/><circle cx="100" cy="70" r="6" fill="${d}"/>`,
    kettlebell: `<path d="M70 52c0-30 60-30 60 0" fill="none" stroke="${m}" stroke-width="11" stroke-linecap="round"/><circle cx="100" cy="86" r="38" fill="${c}"/><ellipse cx="88" cy="74" rx="9" ry="14" fill="rgba(255,255,255,.2)"/><rect x="74" y="118" width="52" height="8" rx="4" fill="${d}"/>`,
    rack: `<rect x="40" y="14" width="10" height="112" rx="3" fill="${c}"/><rect x="150" y="14" width="10" height="112" rx="3" fill="${c}"/><rect x="40" y="14" width="120" height="9" rx="3" fill="${c}"/><rect x="34" y="52" width="24" height="7" rx="3" fill="${m}"/><rect x="142" y="52" width="24" height="7" rx="3" fill="${m}"/><rect x="50" y="48" width="100" height="6" rx="3" fill="${d}"/><rect x="30" y="120" width="40" height="8" rx="3" fill="${d}"/><rect x="130" y="120" width="40" height="8" rx="3" fill="${d}"/>`,
    bench: `<rect x="30" y="58" width="108" height="22" rx="9" fill="${c}"/><rect x="132" y="34" width="40" height="22" rx="9" fill="${c}" transform="rotate(-24 132 56)"/><rect x="56" y="80" width="8" height="40" fill="${m}"/><rect x="108" y="80" width="8" height="40" fill="${m}"/><rect x="44" y="118" width="32" height="7" rx="3" fill="${d}"/><rect x="98" y="118" width="32" height="7" rx="3" fill="${d}"/>`,
    treadmill: `<polygon points="22,112 170,112 184,98 40,98" fill="${d}"/><rect x="30" y="102" width="150" height="14" rx="6" fill="#2b3038"/><rect x="150" y="26" width="9" height="76" fill="${c}"/><rect x="132" y="22" width="48" height="26" rx="6" fill="${c}"/><rect x="138" y="28" width="36" height="12" rx="3" fill="#9bd7ff"/><rect x="108" y="48" width="40" height="7" rx="3" fill="${m}"/>`,
    bike: `<circle cx="64" cy="98" r="26" fill="none" stroke="${m}" stroke-width="8"/><circle cx="64" cy="98" r="9" fill="${c}"/><path d="M64 98 L100 40 L146 46 M100 40 L130 100" stroke="${c}" stroke-width="9" fill="none" stroke-linecap="round"/><rect x="88" y="28" width="30" height="9" rx="4" fill="${d}"/><rect x="140" y="36" width="18" height="9" rx="4" fill="${d}"/><rect x="116" y="100" width="34" height="9" rx="4" fill="${m}"/>`,
    loop: `<ellipse cx="100" cy="70" rx="62" ry="34" fill="none" stroke="${c}" stroke-width="14"/><ellipse cx="100" cy="70" rx="42" ry="20" fill="none" stroke="${m}" stroke-width="10"/><ellipse cx="100" cy="70" rx="24" ry="9" fill="none" stroke="${d}" stroke-width="7"/>`,
    mat: `<rect x="30" y="38" width="130" height="70" rx="8" fill="${c}" transform="skewX(-12) translate(22 0)"/><rect x="40" y="50" width="110" height="46" rx="5" fill="rgba(255,255,255,.14)" transform="skewX(-12) translate(22 0)"/>`
  };
  return `<svg viewBox="0 0 200 140" role="img" aria-label="${esc(p.name)}">${shapes[p.art] || shapes.dumbbell}</svg>`;
}
const pimg = p => `<div class="pimg" style="background:linear-gradient(145deg, ${p.color}22, ${p.color}0d)">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}">` : art(p)}</div>`;

function card(p) {
  const low = p.stock <= 10;
  return `<a class="pcard" href="#/product/${p.id}">
    <div class="pimg" style="background:linear-gradient(145deg, ${p.color}22, ${p.color}0d)">${p.image ? `<img src="${esc(p.image)}" alt="${esc(p.name)}">` : art(p)}${low ? `<span class="tag low">Only ${p.stock} left</span>` : ''}</div>
    <div class="pbody"><span class="muted" style="font-size:.85rem">${CATS[p.category]}</span><h3>${esc(p.name)}</h3>
    <span class="stars" aria-label="${p.rating} out of 5">${stars(p.rating)} <span class="muted">${p.rating} (${p.reviews})</span></span>
    <span class="price">${p.variants.length > 1 ? 'From ' : ''}${inr(minPrice(p))}</span></div></a>`;
}

/* ---------- cart ---------- */
const saveCart = () => { localStorage.setItem('cart', JSON.stringify(S.cart)); updateCartBadge(); };
function updateCartBadge() { const n = S.cart.reduce((s, i) => s + i.qty, 0); const b = $('#cartCount'); b.hidden = !n; b.textContent = n; }
function cartLines() {
  return S.cart.map(i => {
    const p = S.products.find(x => x.id === i.productId); const v = p?.variants.find(x => x.sku === i.sku);
    return p && v ? { ...i, p, v } : null;
  }).filter(Boolean);
}
function addToCart(productId, sku, qty) {
  const p = S.products.find(x => x.id === productId);
  const have = S.cart.filter(i => i.productId === productId).reduce((s, i) => s + i.qty, 0);
  if (have + qty > p.stock) return toast(`Only ${p.stock} in stock`);
  const ex = S.cart.find(i => i.sku === sku);
  if (ex) ex.qty += qty; else S.cart.push({ productId, sku, qty });
  saveCart(); toast('Added to cart');
}
const subtotal = () => cartLines().reduce((s, l) => s + l.v.price * l.qty, 0);

/* ---------- auth ---------- */
function setAuth(token, user) { S.token = token; S.user = user; localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user)); renderAuthBtn(); }
function logout(silent) { S.token = null; S.user = null; localStorage.removeItem('token'); localStorage.removeItem('user'); renderAuthBtn(); if (!silent) { toast('Logged out'); location.hash = '#/'; } }
function renderAuthBtn() {
  const b = $('#authBtn');
  if (S.user) { b.textContent = 'Log out'; b.href = '#/'; b.onclick = e => { e.preventDefault(); logout(); }; b.title = S.user.email; }
  else { b.textContent = 'Log in'; b.href = '#/login'; b.onclick = null; b.title = ''; }
}
const needLogin = next => { location.hash = '#/login?next=' + encodeURIComponent(next); };

/* ---------- pages ---------- */
const view = html => { const a = $('#app'); a.innerHTML = html; window.scrollTo(0, 0); a.classList.remove('enter'); void a.offsetWidth; a.classList.add('enter'); };

function plates() {
  const lb = { 25: 55, 20: 45, 15: 35, 10: 25, 5: 10 };
  const D = { 5: 170, 10: 220, 15: 265, 20: 315, 25: 365 };
  const order = [5, 10, 15, 20, 25];
  const eOf = k => Math.round(D[k] * 0.34);
  const discs = order.map((k, i) => {
    const mt = i ? -Math.round((eOf(k) + eOf(order[i - 1])) / 2) : 0;
    const label = S.unit === 'lb' ? `${lb[k]} lb` : `${k} kg`;
    return `<div class="disc p${k}" style="--d:${D[k]}px;--e:${eOf(k)}px;margin-top:${mt}px;z-index:${10 - i}"><span class="lbl">${label}</span>${i === 0 ? '<span class="rod"></span>' : ''}</div>`;
  }).join('');
  return `<div class="stage" role="img" aria-label="Stack of five weight plates from 5 to 25 ${S.unit}"><div class="tower">${discs}</div><span class="floor"></span><div class="gchip c1">Weights in kg or lb</div><div class="gchip c2">Free delivery above ₹5,000</div></div>`;
}

function home() {
  const feat = S.products.filter(p => p.featured).slice(0, 4);
  view(`<section class="hero"><div class="wrap">
    <div><h1>Build the room you train in.</h1>
    <p class="lead">Dumbbells, barbells, racks and cardio machines for home and commercial gyms. Every weight is shown in kg or lb, whichever you lift in.</p>
    <div class="row"><a class="btn" href="#/shop">Shop equipment</a><a class="btn ghost" href="#/diet">Plan my diet</a></div>
    <div class="stats"><div><b>${S.products.length}+</b><span class="muted">products in stock</span></div><div><b>₹5,000</b><span class="muted">free delivery above</span></div><div><b>1 year</b><span class="muted">warranty on frames</span></div></div></div>
    ${plates()}</div></section>
  <div class="wrap">
    <h2>Shop by category</h2>
    <div class="cats">${Object.entries(CATS).map(([k, n]) => `<a class="cat" href="#/shop?category=${k}">${art({ art: CAT_ART[k], color: '#2A57F5', name: n })}<strong>${n}</strong></a>`).join('')}</div>
    <div class="sec"><div class="row between"><h2>Popular right now</h2><a href="#/shop">See all</a></div><div class="grid">${feat.map(card).join('')}</div></div>
    <div class="sec promo">
      <div class="card"><h3>Diet plan from your weight and height</h3><p class="muted">Enter your numbers and goal. Get daily calories, protein, carbs, fats and a full day of Indian meals.</p><a class="btn" href="#/diet">Build my plan</a></div>
      <div class="card"><h3>Gym calendar</h3><p class="muted">Schedule workouts, book weekly classes and tick sessions off as you finish them.</p><a class="btn" href="#/calendar">Open calendar</a></div>
    </div>
    <div class="sec perks"><div><strong>Free delivery</strong><p class="muted">On orders above ₹5,000.</p></div><div><strong>7-day returns</strong><p class="muted">Unused equipment, original packaging.</p></div><div><strong>1-year warranty</strong><p class="muted">On frames and moving parts.</p></div><div><strong>Cash on delivery</strong><p class="muted">Or pay by UPI or card.</p></div></div>
  </div>`);
}

function shop(qs) {
  const q = new URLSearchParams(qs); const cat = q.get('category') || 'all', search = (q.get('q') || '').toLowerCase(), sort = q.get('sort') || '';
  let list = S.products.filter(p => (cat === 'all' || p.category === cat) && (!search || (p.name + p.brief).toLowerCase().includes(search)));
  if (sort === 'price-asc') list.sort((a, b) => minPrice(a) - minPrice(b));
  if (sort === 'price-desc') list.sort((a, b) => minPrice(b) - minPrice(a));
  if (sort === 'rating') list.sort((a, b) => b.rating - a.rating);
  const href = (o) => { const n = new URLSearchParams({ category: cat, q: search, sort, ...o }); [...n.keys()].forEach(k => { if (!n.get(k) || n.get(k) === 'all') n.delete(k); }); return '#/shop' + (n.toString() ? '?' + n : ''); };
  view(`<div class="wrap"><h2>Shop</h2>
    <div class="filters"><a class="chip ${cat === 'all' ? 'on' : ''}" href="${href({ category: 'all' })}">All</a>${Object.entries(CATS).map(([k, n]) => `<a class="chip ${cat === k ? 'on' : ''}" href="${href({ category: k })}">${n}</a>`).join('')}</div>
    <div class="filters"><input id="q" type="search" placeholder="Search equipment" value="${esc(search)}" aria-label="Search"><select id="sort" aria-label="Sort"><option value="">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="rating">Top rated</option></select><span class="muted">${list.length} products</span></div>
    ${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : `<div class="empty"><h3>Nothing matches that search</h3><p class="muted">Try another word or clear the category.</p><a class="btn" href="#/shop">Clear filters</a></div>`}</div>`);
  $('#sort').value = sort;
  $('#sort').onchange = e => location.hash = href({ sort: e.target.value });
  $('#q').onkeydown = e => { if (e.key === 'Enter') location.hash = href({ q: e.target.value.trim() }); };
}

function product(id) {
  const p = S.products.find(x => x.id === Number(id));
  if (!p) return view(`<div class="wrap empty"><h2>Product not found</h2><a class="btn" href="#/shop">Back to shop</a></div>`);
  let sku = p.variants[0].sku, qty = 1;
  const draw = () => {
    const v = p.variants.find(x => x.sku === sku);
    $('#pdpPrice').textContent = inr(v.price * qty);
    $('#qtyN').textContent = qty;
    $$('.opt').forEach(b => b.setAttribute('aria-pressed', b.dataset.sku === sku));
  };
  view(`<div class="wrap"><div class="crumbs"><a href="#/shop">Shop</a> / <a href="#/shop?category=${p.category}">${CATS[p.category]}</a> / ${esc(p.name)}</div>
  <div class="pdp">${pimg(p)}<div>
    <h1 style="font-size:clamp(2.2rem,5vw,3.4rem)">${esc(p.name)}</h1>
    <p class="stars">${stars(p.rating)} <span class="muted">${p.rating} from ${p.reviews} reviews</span></p>
    <p>${esc(p.description)}</p>
    <label>${p.variants[0].kg != null ? 'Weight' : 'Option'}</label>
    <div class="opts">${p.variants.map(v => `<button class="opt" data-sku="${v.sku}" aria-pressed="false">${esc(varLabel(v))}</button>`).join('')}</div>
    <div class="row"><div class="qty"><button id="minus" aria-label="Decrease">−</button><span id="qtyN">1</span><button id="plus" aria-label="Increase">+</button></div><span class="price" id="pdpPrice" style="font-size:2rem"></span></div>
    <p class="muted" style="margin-top:6px">${p.stock > 0 ? `${p.stock} in stock. Prices include GST.` : 'Out of stock'}</p>
    <div class="row"><button class="btn" id="add" ${p.stock < 1 ? 'disabled' : ''}>Add to cart</button><button class="btn ghost" id="buy" ${p.stock < 1 ? 'disabled' : ''}>Buy now</button></div>
    <h3 style="margin-top:26px">Highlights</h3><ul class="specs">${p.specs.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
  </div></div></div>`);
  draw();
  $$('.opt').forEach(b => b.onclick = () => { sku = b.dataset.sku; draw(); });
  $('#minus').onclick = () => { qty = Math.max(1, qty - 1); draw(); };
  $('#plus').onclick = () => { qty = Math.min(10, qty + 1); draw(); };
  $('#add').onclick = () => addToCart(p.id, sku, qty);
  $('#buy').onclick = () => { addToCart(p.id, sku, qty); location.hash = '#/checkout'; };
  window.__redraw = () => product(id);
}

function cart() {
  const lines = cartLines();
  if (!lines.length) return view(`<div class="wrap empty"><h2>Your cart is empty</h2><p class="muted">Add a few plates or a rack and they will show up here.</p><a class="btn" href="#/shop">Browse equipment</a></div>`);
  const sub = subtotal(), ship = sub >= 5000 ? 0 : 199;
  view(`<div class="wrap"><h2>Your cart</h2><div class="split"><div class="card">
    ${lines.map(l => `<div class="line"><a href="#/product/${l.p.id}">${pimg(l.p)}</a><div><a href="#/product/${l.p.id}" style="text-decoration:none"><strong>${esc(l.p.name)}</strong></a><div class="muted">${esc(varLabel(l.v))} · ${inr(l.v.price)} each</div>
      <div class="row" style="margin-top:6px"><div class="qty"><button data-dec="${l.sku}" aria-label="Decrease">−</button><span>${l.qty}</span><button data-inc="${l.sku}" aria-label="Increase">+</button></div><button class="link" data-rm="${l.sku}">Remove</button></div></div>
      <div class="right price">${inr(l.v.price * l.qty)}</div></div>`).join('')}
  </div><div class="card sum"><h3>Order summary</h3><div><span>Subtotal</span><span>${inr(sub)}</span></div><div><span>Delivery</span><span>${ship ? inr(ship) : 'Free'}</span></div>
    ${ship ? `<p class="muted" style="font-size:.88rem">Add ${inr(5000 - sub)} more for free delivery.</p>` : ''}
    <div class="tot"><span>Total</span><span>${inr(sub + ship)}</span></div><a class="btn" style="width:100%;margin-top:14px" href="#/checkout">Go to checkout</a></div></div></div>`);
  const upd = (sku, d) => { const i = S.cart.find(x => x.sku === sku); const p = S.products.find(x => x.id === i.productId); const have = S.cart.filter(x => x.productId === p.id).reduce((s, x) => s + x.qty, 0); if (d > 0 && have + d > p.stock) return toast(`Only ${p.stock} in stock`); i.qty += d; if (i.qty < 1) S.cart = S.cart.filter(x => x.sku !== sku); saveCart(); cart(); };
  $$('[data-inc]').forEach(b => b.onclick = () => upd(b.dataset.inc, 1));
  $$('[data-dec]').forEach(b => b.onclick = () => upd(b.dataset.dec, -1));
  $$('[data-rm]').forEach(b => b.onclick = () => { S.cart = S.cart.filter(x => x.sku !== b.dataset.rm); saveCart(); cart(); });
}

function checkout() {
  if (!S.user) return needLogin('/checkout');
  const lines = cartLines();
  if (!lines.length) return location.hash = '#/cart';
  let coupon = '', rate = 0;
  const RATES = { FIT10: 0.1, NEWLIFT: 0.05 };
  const totals = () => { const sub = subtotal(), disc = Math.round(sub * rate), ship = sub - disc >= 5000 ? 0 : 199; return { sub, disc, ship, total: sub - disc + ship }; };
  view(`<div class="wrap"><h2>Checkout</h2><form class="split" id="co" novalidate><div class="card">
    <h3>Delivery details</h3><div class="cols"><div class="field"><label for="n">Full name</label><input id="n" value="${esc(S.user.name)}" autocomplete="name"></div><div class="field"><label for="ph">Mobile number</label><input id="ph" inputmode="numeric" maxlength="10" placeholder="10-digit number" autocomplete="tel"></div></div>
    <div class="field"><label for="ad">Address</label><input id="ad" placeholder="House no, street, area" autocomplete="street-address"></div>
    <div class="cols"><div class="field"><label for="ct">City</label><input id="ct" autocomplete="address-level2"></div><div class="field"><label for="pc">Pincode</label><input id="pc" inputmode="numeric" maxlength="6" autocomplete="postal-code"></div></div>
    <h3 style="margin-top:10px">Payment</h3><div class="pay">
      <label class="opt" style="font-weight:500"><input type="radio" name="pm" value="cod" checked style="width:auto"> Cash on delivery</label>
      <label class="opt" style="font-weight:500"><input type="radio" name="pm" value="upi" style="width:auto"> UPI</label>
      <label class="opt" style="font-weight:500"><input type="radio" name="pm" value="card" style="width:auto"> Card</label></div>
    <p class="muted" style="font-size:.88rem;margin-top:8px">This is a project demo. No real payment is taken.</p>
  </div><div class="card sum"><h3>Order summary</h3>${lines.map(l => `<div><span>${l.qty} × ${esc(l.p.name)} (${esc(varLabel(l.v))})</span><span>${inr(l.v.price * l.qty)}</span></div>`).join('')}
    <div class="row" style="margin:10px 0"><input id="cp" placeholder="Coupon code" style="flex:1"><button type="button" class="btn ghost small" id="applyCp">Apply</button></div>
    <div id="tot"></div><p class="err" id="err" role="alert"></p><button class="btn" style="width:100%" id="place">Place order</button></div></form></div>`);
  const drawTot = () => { const t = totals(); $('#tot').innerHTML = `<div><span>Subtotal</span><span>${inr(t.sub)}</span></div>${t.disc ? `<div><span>Coupon ${coupon}</span><span>−${inr(t.disc)}</span></div>` : ''}<div><span>Delivery</span><span>${t.ship ? inr(t.ship) : 'Free'}</span></div><div class="tot"><span>Total</span><span>${inr(t.total)}</span></div>`; };
  drawTot();
  $('#applyCp').onclick = () => { const c = $('#cp').value.trim().toUpperCase(); if (RATES[c]) { coupon = c; rate = RATES[c]; toast('Coupon applied'); } else { coupon = ''; rate = 0; toast('That coupon is not valid'); } drawTot(); };
  $('#co').onsubmit = async e => {
    e.preventDefault(); $('#err').textContent = ''; const btn = $('#place'); btn.disabled = true; btn.textContent = 'Placing order...';
    try {
      const { order } = await api('/orders', { method: 'POST', body: {
        items: S.cart.map(i => ({ productId: i.productId, sku: i.sku, qty: i.qty })), coupon, payment: $('input[name=pm]:checked').value,
        address: { name: $('#n').value, phone: $('#ph').value, line: $('#ad').value, city: $('#ct').value, pincode: $('#pc').value } } });
      S.cart = []; saveCart();
      S.products = (await api('/products')).products;
      view(`<div class="wrap narrow empty"><h2>Order #${order.id} confirmed</h2><p class="muted">Thank you. You paid ${inr(order.total)}. We will message you when it ships.</p><div class="row" style="justify-content:center"><a class="btn" href="#/orders">View my orders</a><a class="btn ghost" href="#/shop">Keep shopping</a></div></div>`);
    } catch (err) { $('#err').textContent = err.message; btn.disabled = false; btn.textContent = 'Place order'; }
  };
}

async function orders() {
  if (!S.user) return needLogin('/orders');
  view(`<div class="wrap"><h2>My orders</h2><p class="muted">Loading...</p></div>`);
  try {
    const { orders } = await api('/orders');
    view(`<div class="wrap"><h2>My orders</h2>${orders.length ? orders.map(o => `<div class="card order"><div class="row between"><strong>Order #${o.id}</strong><span class="badge">${esc(o.status)}</span></div>
      <p class="muted">${new Date(o.created_at + 'Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · ${o.payment_method.toUpperCase()} · ${esc(o.address.city)}</p>
      ${o.items.map(i => `<div class="row between"><span>${i.qty} × ${esc(i.name)}${i.kg != null ? ' (' + esc(fmtW(i.kg)) + ')' : i.label ? ' (' + esc(i.label) + ')' : ''}</span><span>${inr(i.price * i.qty)}</span></div>`).join('')}
      <div class="row between" style="margin-top:8px;border-top:1px solid var(--line);padding-top:8px"><span class="muted">Total</span><strong>${inr(o.total)}</strong></div></div>`).join('') : `<div class="empty"><h3>No orders yet</h3><a class="btn" href="#/shop">Start shopping</a></div>`}</div>`);
  } catch (e) { toast(e.message); }
}

function login(qs) {
  const next = new URLSearchParams(qs).get('next') || '/';
  let mode = 'login';
  const draw = () => {
    view(`<div class="wrap"><div class="card narrow"><div class="tabs"><button class="chip ${mode === 'login' ? 'on' : ''}" data-m="login">Log in</button><button class="chip ${mode === 'register' ? 'on' : ''}" data-m="register">Create account</button></div>
    <form id="af" novalidate>${mode === 'register' ? `<div class="field"><label for="nm">Name</label><input id="nm" autocomplete="name"></div>` : ''}
    <div class="field"><label for="em">Email</label><input id="em" type="email" autocomplete="email" value="${mode === 'login' ? 'demo@plateworks.in' : ''}"></div>
    <div class="field"><label for="pw">Password</label><input id="pw" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" value="${mode === 'login' ? 'demo1234' : ''}"></div>
    <p class="err" id="err" role="alert"></p><button class="btn" style="width:100%">${mode === 'login' ? 'Log in' : 'Create account'}</button></form>
    <p class="muted" style="margin-top:12px;font-size:.9rem">${mode === 'login' ? 'Demo account is pre-filled.' : 'Use at least 6 characters for your password.'}</p></div></div>`);
    $$('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; draw(); });
    $('#af').onsubmit = async e => {
      e.preventDefault();
      try {
        const body = { email: $('#em').value, password: $('#pw').value }; if (mode === 'register') body.name = $('#nm').value;
        const d = await api('/auth/' + mode, { method: 'POST', body }); setAuth(d.token, d.user); toast(`Welcome, ${d.user.name.split(' ')[0]}`); location.hash = '#' + next;
      } catch (err) { $('#err').textContent = err.message; }
    };
  };
  draw();
}

/* ----- diet planner ----- */
function diet() {
  const u = S.unit;
  view(`<div class="wrap"><h2>Personalised diet planner</h2><p class="muted" style="max-width:60ch">Enter your weight, height and goal. You get daily calories, macros and a full day of meals scaled to your numbers.</p>
  <div class="split" style="grid-template-columns:1fr 1.5fr"><form class="card" id="df" novalidate>
    <div class="cols"><div class="field"><label for="age">Age</label><input id="age" type="number" min="14" max="80" value="21"></div>
    <div class="field"><label for="gen">Gender</label><select id="gen"><option value="male">Male</option><option value="female">Female</option></select></div></div>
    <div class="field"><label for="wt">Weight</label><div class="row" style="flex-wrap:nowrap"><input id="wt" type="number" step="0.1" value="${u === 'kg' ? 70 : 154}"><select id="wu" style="width:90px"><option value="kg" ${u === 'kg' ? 'selected' : ''}>kg</option><option value="lb" ${u === 'lb' ? 'selected' : ''}>lb</option></select></div></div>
    <div class="field"><label for="hu">Height</label><div class="row" style="flex-wrap:nowrap" id="hrow"></div></div>
    <div class="field"><label for="act">Activity level</label><select id="act"><option value="sedentary">Little or no exercise</option><option value="light">Light, 1-3 days a week</option><option value="moderate" selected>Moderate, 3-5 days a week</option><option value="active">Hard training, 6-7 days a week</option><option value="athlete">Athlete or physical job</option></select></div>
    <div class="cols"><div class="field"><label for="goal">Goal</label><select id="goal"><option value="lose">Lose fat</option><option value="maintain">Maintain</option><option value="gain">Build muscle</option></select></div>
    <div class="field"><label for="pref">Food preference</label><select id="pref"><option value="veg">Vegetarian</option><option value="egg">Vegetarian + eggs</option><option value="nonveg">Non-vegetarian</option></select></div></div>
    <p class="err" id="err" role="alert"></p><button class="btn" style="width:100%">Build my plan</button></form>
    <div id="out"><div class="card empty"><h3>Your plan appears here</h3><p class="muted">Fill in the form and press Build my plan.</p></div></div></div></div>`);
  const drawH = () => {
    const ft = $('#hu')?.value === 'ft';
    $('#hrow').innerHTML = `<select id="hu" style="width:90px"><option value="cm" ${ft ? '' : 'selected'}>cm</option><option value="ft" ${ft ? 'selected' : ''}>ft / in</option></select>` +
      (ft ? `<input id="hft" type="number" min="3" max="8" value="5" aria-label="Feet"><input id="hin" type="number" min="0" max="11" value="8" aria-label="Inches">` : `<input id="hcm" type="number" value="172" aria-label="Height in cm">`);
    $('#hu').onchange = drawH;
  };
  const keep = $('#hu'); drawH();
  const show = (plan, saved) => {
    const kg = S.unit === 'lb' ? v => `${Math.round(v * 2.20462 * 10) / 10} lb` : v => `${v} kg`;
    const total = plan.protein * 4 + plan.carbs * 4 + plan.fat * 9 || 1;
    const pp = Math.round(plan.protein * 400 / total), cp = Math.round(plan.carbs * 400 / total), fp = 100 - pp - cp;
    const wk = plan.expectedWeeklyChangeKg;
    $('#out').innerHTML = `<div class="result-grid"><div class="stat big"><b>${plan.calories}</b>kcal per day</div><div class="stat"><b>${plan.protein} g</b>protein</div><div class="stat"><b>${plan.carbs} g</b>carbs</div><div class="stat"><b>${plan.fat} g</b>fats</div><div class="stat"><b>${plan.water} L</b>water</div><div class="stat"><b>${plan.bmi}</b>BMI · ${plan.bmiCategory}</div></div>
      <div class="card" style="margin-bottom:18px"><strong>Macro split</strong><div class="macrobar" aria-hidden="true"><i style="width:${pp}%"></i><i style="width:${cp}%"></i><i style="width:${fp}%"></i></div><div class="legend"><span>Protein ${pp}%</span><span>Carbs ${cp}%</span><span>Fats ${fp}%</span></div>
      <p class="muted" style="margin:12px 0 0">Your body burns about ${plan.tdee} kcal a day at ${kg(plan.inputs.weightKg)}. ${wk === 0 ? 'This plan holds your weight steady.' : wk < 0 ? `Expect about ${Math.abs(wk)} kg lost per week.` : `Expect about ${wk} kg gained per week.`}</p></div>
      <div class="meals">${plan.meals.map(m => `<div class="card meal"><h3><span>${m.name}</span><span class="muted" style="font-size:1rem">${m.kcal} kcal</span></h3><ul>${m.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul><p class="muted" style="margin:8px 0 0;font-size:.9rem">${m.protein} g protein</p></div>`).join('')}</div>
      <p class="muted" style="margin-top:14px">Meals add up to ${plan.planKcal} kcal and ${plan.planProtein} g protein. ${esc(plan.notes.join(' '))}</p>
      <p class="muted">${saved ? 'Saved to your account.' : '<a href="#/login?next=%2Fdiet">Log in</a> to save plans to your account.'}</p>`;
  };
  if (S.user) api('/diet/latest').then(d => { if (d.plan) show(d.plan, true); }).catch(() => {});
  $('#df').onsubmit = async e => {
    e.preventDefault(); $('#err').textContent = '';
    const ft = $('#hu').value === 'ft';
    try {
      const { plan, saved } = await api('/diet/plan', { method: 'POST', body: {
        age: $('#age').value, gender: $('#gen').value, weight: $('#wt').value, weightUnit: $('#wu').value,
        heightUnit: $('#hu').value, heightCm: ft ? undefined : $('#hcm').value, heightFt: ft ? $('#hft').value : undefined, heightIn: ft ? $('#hin').value : undefined,
        activity: $('#act').value, goal: $('#goal').value, pref: $('#pref').value } });
      show(plan, saved); $('#out').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) { $('#err').textContent = err.message; }
  };
}

/* ----- calendar ----- */
async function calendar() {
  if (!S.user) return needLogin('/calendar');
  const m = S.month, first = new Date(m.getFullYear(), m.getMonth(), 1), key = `${m.getFullYear()}-${pad(m.getMonth() + 1)}`;
  let events = [], classes = [];
  try { [{ events }, { classes }] = await Promise.all([api('/events?month=' + key), api('/classes')]); } catch (e) { return toast(e.message); }
  const today = ymd(new Date()); S.selDay = S.selDay && S.selDay.startsWith(key) ? S.selDay : (today.startsWith(key) ? today : key + '-01');
  const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const nextDate = dow => { const d = new Date(); d.setHours(0, 0, 0, 0); while (d.getDay() !== dow) d.setDate(d.getDate() + 1); return ymd(d); };
  const draw = () => {
    const sel = events.filter(e => e.date === S.selDay);
    view(`<div class="wrap"><div class="row between"><h2>Gym calendar</h2><div class="row"><button class="btn ghost small" id="pm" aria-label="Previous month">‹</button><strong style="min-width:150px;text-align:center">${m.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</strong><button class="btn ghost small" id="nm" aria-label="Next month">›</button></div></div>
    <div class="calwrap"><div class="card"><div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dow">${d}</div>`).join('')}
    ${cells.map(d => { if (!d) return `<div></div>`; const k = `${key}-${pad(d)}`; const ev = events.filter(e => e.date === k);
      return `<button class="day ${k === today ? 'today' : ''} ${k === S.selDay ? 'sel' : ''}" data-d="${k}" aria-label="${k}, ${ev.length} sessions"><b>${d}</b>${ev.slice(0, 2).map(e => `<small class="${e.type} ${e.done ? 'done' : ''}">${esc(e.title)}</small>`).join('')}${ev.length > 2 ? `<small class="rest">+${ev.length - 2} more</small>` : ''}</button>`; }).join('')}</div></div>
    <div><div class="card"><h3>${new Date(S.selDay + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</h3>
      ${sel.length ? sel.map(e => `<div class="ev ${e.done ? 'done' : ''}"><div><b>${esc(e.title)}</b><div class="muted" style="font-size:.88rem">${e.time}${e.notes ? ' · ' + esc(e.notes) : ''}</div></div><div class="row" style="gap:6px;flex-wrap:nowrap"><button class="mini" data-done="${e.id}">${e.done ? 'Undo' : 'Done'}</button><button class="mini" data-del="${e.id}" aria-label="Delete ${esc(e.title)}">Delete</button></div></div>`).join('') : `<p class="muted">Nothing planned for this day.</p>`}
      <form id="ef" style="margin-top:14px" novalidate><div class="field"><label for="et">Add a session</label><input id="et" placeholder="Push day, legs, cardio..." maxlength="80"></div>
      <div class="cols"><div class="field"><label for="tm">Time</label><input id="tm" type="time" value="07:00"></div><div class="field"><label for="ty">Type</label><select id="ty"><option value="workout">Workout</option><option value="rest">Rest day</option><option value="checkin">Weigh-in</option><option value="other">Other</option></select></div></div>
      <p class="err" id="err" role="alert"></p><button class="btn" style="width:100%">Add to ${S.selDay}</button></form></div>
    <div class="card" style="margin-top:16px"><h3>Weekly classes</h3>${classes.map(c => `<div class="classrow"><div><b>${esc(c.title)}</b><div class="muted" style="font-size:.88rem">${DOW[c.dow]} ${c.time} · Coach ${esc(c.coach)} · ${c.minutes} min</div></div><button class="mini" data-book="${c.id}" data-dow="${c.dow}">Book</button></div>`).join('')}
    <p class="muted" style="font-size:.85rem;margin:8px 0 0">Booking adds the next class to your calendar.</p></div></div></div></div>`);
    $('#pm').onclick = () => { S.month = new Date(m.getFullYear(), m.getMonth() - 1, 1); calendar(); };
    $('#nm').onclick = () => { S.month = new Date(m.getFullYear(), m.getMonth() + 1, 1); calendar(); };
    $$('.day').forEach(b => b.onclick = () => { S.selDay = b.dataset.d; draw(); });
    $$('[data-done]').forEach(b => b.onclick = async () => { try { await api(`/events/${b.dataset.done}/done`, { method: 'PATCH' }); calendar(); } catch (e) { toast(e.message); } });
    $$('[data-del]').forEach(b => b.onclick = async () => { try { await api('/events/' + b.dataset.del, { method: 'DELETE' }); calendar(); } catch (e) { toast(e.message); } });
    $$('[data-book]').forEach(b => b.onclick = async () => {
      const date = nextDate(Number(b.dataset.dow));
      try { await api('/classes/book', { method: 'POST', body: { classId: Number(b.dataset.book), date } }); toast('Class booked for ' + date); S.month = new Date(date + 'T00:00:00'); S.selDay = date; calendar(); } catch (e) { toast(e.message); }
    });
    $('#ef').onsubmit = async e => {
      e.preventDefault();
      try { await api('/events', { method: 'POST', body: { title: $('#et').value, date: S.selDay, time: $('#tm').value, type: $('#ty').value } }); calendar(); } catch (err) { $('#err').textContent = err.message; }
    };
  };
  draw();
}

/* ---------- router ---------- */
const ROUTES = [[/^\/$/, home], [/^\/shop$/, shop], [/^\/product\/(\d+)$/, product], [/^\/cart$/, cart], [/^\/checkout$/, checkout], [/^\/orders$/, orders], [/^\/login$/, login], [/^\/diet$/, diet], [/^\/calendar$/, calendar]];
let current = null;
function route() {
  const [path, qs = ''] = (location.hash.slice(1) || '/').split('?');
  window.__redraw = null;
  for (const [re, fn] of ROUTES) { const m = path.match(re); if (m) { current = () => fn(m[1] ?? qs, qs); current(); $$('#nav a').forEach(a => a.classList.toggle('on', path.startsWith('/' + a.dataset.r))); return; } }
  view(`<div class="wrap empty"><h2>Page not found</h2><a class="btn" href="#/">Go home</a></div>`);
}
// shop & login take the query string as first arg; others take the captured id
ROUTES[1][1] = (_a, qs) => shop(qs); ROUTES[6][1] = (_a, qs) => login(qs);

/* ---------- global controls ---------- */
function applyUnit() { $$('[data-unit]').forEach(b => b.setAttribute('aria-pressed', b.dataset.unit === S.unit)); }
$$('[data-unit]').forEach(b => b.onclick = () => { S.unit = b.dataset.unit; localStorage.setItem('unit', S.unit); applyUnit(); route(); });
$('#themeBtn').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('theme', t); };
window.addEventListener('hashchange', route);

/* 3D tilt on cards + hero parallax (fine pointers only, respects reduced motion) */
(function tilt() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const SEL = '.pcard, .cat, .stat, .meal, .promo .card, .pdp .pimg';
  let cur = null, raf = 0, last = null;
  const reset = el => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); el.classList.remove('tilting'); };
  document.addEventListener('pointermove', e => {
    last = e; if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const el = last.target.closest ? last.target.closest(SEL) : null;
      if (cur && cur !== el) reset(cur);
      cur = el;
      const stage = $('.stage');
      if (stage) { stage.style.setProperty('--sx', ((last.clientX / innerWidth - .5) * 2).toFixed(3)); stage.style.setProperty('--sy', ((last.clientY / innerHeight - .5) * 2).toFixed(3)); }
      if (!el) return;
      const r = el.getBoundingClientRect(), x = (last.clientX - r.left) / r.width, y = (last.clientY - r.top) / r.height;
      const max = el.matches('.pcard, .pdp .pimg') ? 9 : 6;
      el.style.setProperty('--ry', ((x - .5) * max * 2).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((.5 - y) * max * 2).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      el.classList.add('tilting');
    });
  });
  document.documentElement.addEventListener('pointerleave', () => { if (cur) reset(cur); cur = null; });
})();

(async function boot() {
  applyUnit(); renderAuthBtn(); updateCartBadge();
  try { S.products = (await api('/products')).products; }
  catch { return view(`<div class="wrap empty"><h2>Cannot reach the server</h2><p class="muted">Start it with <code>npm start</code> and refresh this page.</p></div>`); }
  S.cart = S.cart.filter(i => S.products.some(p => p.id === i.productId)); saveCart();
  route();
})();
