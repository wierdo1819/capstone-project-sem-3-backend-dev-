// PlateWorks - Express API + static frontend
const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');
const { calcPlan } = require('./diet');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET = process.env.JWT_SECRET || 'change-this-secret-before-deploying';

app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---------- helpers ----------
const fail = (res, code, msg) => res.status(code).json({ error: msg });
const wrap = fn => (req, res) => { try { fn(req, res); } catch (e) { console.error(e); fail(res, 500, 'Something went wrong on the server'); } };
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const signToken = u => jwt.sign({ id: u.id }, SECRET, { expiresIn: '7d' });
const publicUser = u => ({ id: u.id, name: u.name, email: u.email });

function auth(req, res, next) {
  const h = req.headers.authorization || '';
  try {
    const { id } = jwt.verify(h.replace('Bearer ', ''), SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!user) throw new Error('no user');
    req.user = user; next();
  } catch { fail(res, 401, 'Please log in to continue'); }
}
function optionalAuth(req, _res, next) {
  try {
    const { id } = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET);
    req.user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  } catch { /* guest */ }
  next();
}
const toProduct = r => ({ ...r, specs: JSON.parse(r.specs), variants: JSON.parse(r.variants), featured: !!r.featured });

// ---------- auth ----------
app.post('/api/auth/register', wrap((req, res) => {
  const name = str(req.body.name, 60), email = str(req.body.email, 120).toLowerCase(), password = String(req.body.password || '');
  if (name.length < 2) return fail(res, 400, 'Enter your name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 400, 'Enter a valid email address');
  if (password.length < 6) return fail(res, 400, 'Password must be at least 6 characters');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) return fail(res, 409, 'An account with this email already exists');
  const info = db.prepare('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)').run(name, email, bcrypt.hashSync(password, 10));
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

app.post('/api/auth/login', wrap((req, res) => {
  const email = str(req.body.email, 120).toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(String(req.body.password || ''), user.password_hash)) return fail(res, 401, 'Wrong email or password');
  res.json({ token: signToken(user), user: publicUser(user) });
}));

app.get('/api/auth/me', auth, wrap((req, res) => res.json({ user: publicUser(req.user) })));

// ---------- products ----------
app.get('/api/products', wrap((req, res) => {
  const { category, q, sort } = req.query;
  let rows = db.prepare('SELECT * FROM products').all().map(toProduct);
  if (category && category !== 'all') rows = rows.filter(p => p.category === category);
  if (q) { const s = String(q).toLowerCase(); rows = rows.filter(p => (p.name + ' ' + p.brief).toLowerCase().includes(s)); }
  const min = p => Math.min(...p.variants.map(v => v.price));
  if (sort === 'price-asc') rows.sort((a, b) => min(a) - min(b));
  else if (sort === 'price-desc') rows.sort((a, b) => min(b) - min(a));
  else if (sort === 'rating') rows.sort((a, b) => b.rating - a.rating);
  res.json({ products: rows });
}));

app.get('/api/products/:id', wrap((req, res) => {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(req.params.id));
  if (!row) return fail(res, 404, 'Product not found');
  res.json({ product: toProduct(row) });
}));

// ---------- orders ----------
const COUPONS = { FIT10: 0.10, NEWLIFT: 0.05 };
const FREE_SHIPPING_ABOVE = 5000, SHIPPING_FEE = 199;

app.post('/api/orders', auth, wrap((req, res) => {
  const { items, address, payment, coupon } = req.body;
  if (!Array.isArray(items) || !items.length) return fail(res, 400, 'Your cart is empty');
  if (items.length > 30) return fail(res, 400, 'Too many items in one order');
  const a = { name: str(address?.name, 80), phone: str(address?.phone, 15), line: str(address?.line, 200), city: str(address?.city, 60), pincode: str(address?.pincode, 6) };
  if (a.name.length < 2 || !/^[6-9]\d{9}$/.test(a.phone) || a.line.length < 5 || a.city.length < 2 || !/^\d{6}$/.test(a.pincode))
    return fail(res, 400, 'Check your delivery details: name, 10-digit mobile, address, city and 6-digit pincode');
  if (!['cod', 'upi', 'card'].includes(payment)) return fail(res, 400, 'Choose a payment method');

  const run = db.transaction(() => {
    const lines = [];
    for (const it of items) {
      const qty = Math.floor(Number(it.qty));
      if (!(qty >= 1 && qty <= 20)) throw new Error('Quantity must be between 1 and 20');
      const p = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(it.productId));
      if (!p) throw new Error('A product in your cart no longer exists');
      const v = JSON.parse(p.variants).find(x => x.sku === it.sku);
      if (!v) throw new Error(`Option not available for ${p.name}`);
      lines.push({ p, v, qty });
    }
    // stock is tracked per product, so add up quantities of all variants of the same product
    const need = {};
    lines.forEach(l => { need[l.p.id] = (need[l.p.id] || 0) + l.qty; });
    for (const l of lines) if (need[l.p.id] > l.p.stock) throw new Error(`Only ${l.p.stock} left of ${l.p.name}`);

    const subtotal = lines.reduce((s, l) => s + l.v.price * l.qty, 0);
    const rate = COUPONS[str(coupon, 20).toUpperCase()] || 0;
    const discount = Math.round(subtotal * rate);
    const shipping = subtotal - discount >= FREE_SHIPPING_ABOVE ? 0 : SHIPPING_FEE;
    const total = subtotal - discount + shipping;

    const o = db.prepare('INSERT INTO orders (user_id,subtotal,discount,shipping,total,payment_method,address) VALUES (?,?,?,?,?,?,?)')
      .run(req.user.id, subtotal, discount, shipping, total, payment, JSON.stringify(a));
    const insItem = db.prepare('INSERT INTO order_items (order_id,product_id,sku,name,kg,label,price,qty) VALUES (?,?,?,?,?,?,?,?)');
    for (const l of lines) {
      insItem.run(o.lastInsertRowid, l.p.id, l.v.sku, l.p.name, l.v.kg, l.v.label || null, l.v.price, l.qty);
      db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(l.qty, l.p.id);
    }
    return { id: o.lastInsertRowid, subtotal, discount, shipping, total };
  });

  try { res.status(201).json({ order: run() }); }
  catch (e) { fail(res, 400, e.message); }
}));

app.get('/api/orders', auth, wrap((req, res) => {
  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(req.user.id).map(o => ({
    ...o, address: JSON.parse(o.address),
    items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id)
  }));
  res.json({ orders });
}));

// ---------- calendar ----------
const CLASSES = [
  { id: 1, dow: 1, time: '06:30', title: 'Strength Foundations', coach: 'Rohan', minutes: 60 },
  { id: 2, dow: 2, time: '18:30', title: 'HIIT Burn', coach: 'Meera', minutes: 45 },
  { id: 3, dow: 3, time: '07:00', title: 'Powerlifting Technique', coach: 'Karan', minutes: 75 },
  { id: 4, dow: 4, time: '19:00', title: 'Mobility and Core', coach: 'Ananya', minutes: 45 },
  { id: 5, dow: 5, time: '18:00', title: 'Kettlebell Conditioning', coach: 'Rohan', minutes: 50 },
  { id: 6, dow: 6, time: '08:00', title: 'Full-Body Circuit', coach: 'Meera', minutes: 60 },
  { id: 7, dow: 0, time: '09:00', title: 'Yoga and Recovery', coach: 'Ananya', minutes: 60 }
];
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s + 'T00:00:00'));
const isTime = s => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const TYPES = ['workout', 'class', 'rest', 'checkin', 'other'];

app.get('/api/classes', (_req, res) => res.json({ classes: CLASSES }));

app.get('/api/events', auth, wrap((req, res) => {
  const month = str(req.query.month, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) return fail(res, 400, 'month must look like 2026-12');
  res.json({ events: db.prepare('SELECT * FROM events WHERE user_id = ? AND date LIKE ? ORDER BY date, time').all(req.user.id, month + '-%') });
}));

app.post('/api/events', auth, wrap((req, res) => {
  const title = str(req.body.title, 80), date = str(req.body.date, 10), time = str(req.body.time || '07:00', 5);
  const type = TYPES.includes(req.body.type) ? req.body.type : 'workout';
  if (title.length < 2) return fail(res, 400, 'Give the session a title');
  if (!isDate(date) || !isTime(time)) return fail(res, 400, 'Enter a valid date and time');
  const info = db.prepare('INSERT INTO events (user_id,title,type,date,time,notes) VALUES (?,?,?,?,?,?)').run(req.user.id, title, type, date, time, str(req.body.notes, 300));
  res.status(201).json({ event: db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid) });
}));

app.post('/api/classes/book', auth, wrap((req, res) => {
  const cls = CLASSES.find(c => c.id === Number(req.body.classId));
  const date = str(req.body.date, 10);
  if (!cls) return fail(res, 404, 'Class not found');
  if (!isDate(date) || new Date(date + 'T00:00:00').getDay() !== cls.dow) return fail(res, 400, `${cls.title} runs on a different weekday`);
  if (db.prepare('SELECT 1 FROM events WHERE user_id = ? AND date = ? AND title = ?').get(req.user.id, date, cls.title)) return fail(res, 409, 'You have already booked this class');
  const info = db.prepare('INSERT INTO events (user_id,title,type,date,time,notes) VALUES (?,?,?,?,?,?)').run(req.user.id, cls.title, 'class', date, cls.time, `Coach ${cls.coach}, ${cls.minutes} min`);
  res.status(201).json({ event: db.prepare('SELECT * FROM events WHERE id = ?').get(info.lastInsertRowid) });
}));

app.patch('/api/events/:id/done', auth, wrap((req, res) => {
  const r = db.prepare('UPDATE events SET done = 1 - done WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  if (!r.changes) return fail(res, 404, 'Session not found');
  res.json({ event: db.prepare('SELECT * FROM events WHERE id = ?').get(Number(req.params.id)) });
}));

app.delete('/api/events/:id', auth, wrap((req, res) => {
  const r = db.prepare('DELETE FROM events WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  if (!r.changes) return fail(res, 404, 'Session not found');
  res.json({ ok: true });
}));

// ---------- diet ----------
app.post('/api/diet/plan', optionalAuth, wrap((req, res) => {
  let plan;
  try { plan = calcPlan(req.body || {}); } catch (e) { return fail(res, 400, e.message); }
  if (req.user) db.prepare('INSERT INTO diet_plans (user_id,data) VALUES (?,?)').run(req.user.id, JSON.stringify(plan));
  res.json({ plan, saved: !!req.user });
}));

app.get('/api/diet/latest', auth, wrap((req, res) => {
  const row = db.prepare('SELECT data, created_at FROM diet_plans WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(req.user.id);
  res.json({ plan: row ? JSON.parse(row.data) : null, createdAt: row?.created_at || null });
}));

app.use('/api', (_req, res) => fail(res, 404, 'Unknown API route'));

app.listen(PORT, () => console.log(`PlateWorks running at http://localhost:${PORT}`));
