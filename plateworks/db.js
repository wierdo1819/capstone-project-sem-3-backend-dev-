// Database layer: SQLite schema + one-time seed data
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const db = new Database(path.join(__dirname, 'gym.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  art TEXT NOT NULL,
  color TEXT NOT NULL,
  image TEXT,
  brief TEXT NOT NULL,
  description TEXT NOT NULL,
  specs TEXT NOT NULL,
  rating REAL NOT NULL DEFAULT 4.5,
  reviews INTEGER NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0,
  variants TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  shipping INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'Confirmed',
  payment_method TEXT NOT NULL,
  address TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  kg REAL,
  label TEXT,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'workout',
  date TEXT NOT NULL,
  time TEXT NOT NULL DEFAULT '07:00',
  notes TEXT NOT NULL DEFAULT '',
  done INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS diet_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_events_user_date ON events(user_id, date);
`);

// ---------- seed ----------
const kgs = (slug, list, base, per) =>
  list.map(k => ({ sku: `${slug}-${String(k).replace('.', '_')}`, kg: k, price: Math.round((base + per * k) / 10) * 10 }));
const one = (slug, price, label = 'Standard') => [{ sku: slug, kg: null, label, price }];
const many = (slug, arr) => arr.map(([label, price], i) => ({ sku: `${slug}-${i + 1}`, kg: null, label, price }));

const PRODUCTS = [
  ['hex-dumbbell', 'Hex Rubber Dumbbell (each)', 'dumbbells', 'dumbbell', '#2A57F5', 'Rubber-coated hex heads that do not roll.', 'Chrome-plated knurled handle, virgin-rubber hex heads and a stamped weight on each end. Built for daily floor use in a home gym or a commercial rack.', ['Knurled steel handle', 'Anti-roll hex head', 'Sold individually'], 4.8, 412, 120, 1, kgs('hexdb', [2, 4, 6, 8, 10, 12, 15, 20, 25, 30], 250, 190)],
  ['adjustable-dumbbell', 'Quick-Dial Adjustable Dumbbell Pair', 'dumbbells', 'dumbbell', '#E4572E', 'One pair that replaces twelve.', 'Turn the dial to switch weight in 2 kg steps. Includes a tray. Saves floor space in small rooms.', ['Dial selector', '2 kg increments', 'Tray included'], 4.6, 188, 35, 1, kgs('adj', [20, 32], 4200, 330)],
  ['vinyl-kettlebell', 'Cast-Iron Kettlebell, Vinyl Coated', 'dumbbells', 'kettlebell', '#1F9D6B', 'Wide handle, flat base, no floor damage.', 'Single-piece cast iron with a smooth powder-coated handle for swings, cleans and goblet squats.', ['Single-piece cast', 'Flat base', 'Colour-coded by weight'], 4.7, 301, 90, 1, kgs('kb', [4, 8, 12, 16, 20, 24], 300, 170)],
  ['olympic-barbell', 'Olympic Barbell, 7 ft', 'barbells', 'barbell', '#15191E', 'Dual-marked knurl, 450 kg rated.', 'Needle-bearing sleeves, 28 mm shaft and medium-depth knurling. Rated for heavy squats and deadlifts.', ['28 mm shaft', 'Dual knurl marks', '450 kg capacity'], 4.9, 266, 40, 1, kgs('bar', [15, 20], 7800, 350)],
  ['bumper-plate', 'Rubber Bumper Plate (pair)', 'barbells', 'plate', '#C23B3B', 'Drop-safe plates with a steel insert.', 'Colour-banded bumper plates for Olympic lifts. 50 mm hole, steel insert, low bounce.', ['Pair of two', 'Steel hub', 'Low-bounce rubber'], 4.7, 220, 80, 0, kgs('bump', [5, 10, 15, 20, 25], 600, 330)],
  ['cast-iron-plate', 'Cast-Iron Weight Plate 2" (each)', 'barbells', 'plate', '#4B5563', 'Classic painted iron for the long haul.', 'Machined centre hole and smooth edges. Fits any 50 mm Olympic bar.', ['50 mm hole', 'Sold individually', 'Powder-coated'], 4.5, 150, 140, 0, kgs('iron', [1.25, 2.5, 5, 10, 20], 100, 140)],
  ['ez-curl-bar', 'EZ Curl Bar', 'barbells', 'barbell', '#7C5CFF', 'Easier on the wrists for curls and skull-crushers.', 'Chrome finish, 25 mm bar with spring collars included.', ['Spring collars included', 'Fits 25 mm plates'], 4.4, 95, 55, 0, kgs('ez', [7], 1900, 0)],
  ['power-rack', 'Four-Post Power Rack', 'racks', 'rack', '#15191E', '11-gauge steel, 500 kg rated.', 'Numbered uprights, J-hooks, safety spotter arms and a pull-up bar. Bolt-down or free-standing with weight horns.', ['11-gauge steel', 'Pull-up bar', 'Safety arms included'], 4.8, 134, 18, 1, one('rack', 38900)],
  ['adjustable-bench', 'Flat / Incline / Decline Bench', 'racks', 'bench', '#2A57F5', '7 back angles, 300 kg user capacity.', 'Thick pad, steady base and quick-pin adjustment. Rolls on transport wheels.', ['7 positions', '300 kg capacity', 'Transport wheels'], 4.6, 240, 45, 1, one('bench', 12400)],
  ['squat-stand', 'Foldable Squat Stand Pair', 'racks', 'rack', '#E4572E', 'Wall-mount stands that fold flat.', 'For small rooms. Folds against the wall when not in use.', ['Wall mount', 'Folds flat'], 4.3, 77, 25, 0, one('squat', 16500)],
  ['folding-treadmill', 'Motorised Folding Treadmill', 'cardio', 'treadmill', '#1F9D6B', '3.0 HP motor, 0-16 km/h, 12 programs.', 'Cushioned deck, 15% power incline and a bright console. Folds up for storage.', ['3.0 HP peak', '15% incline', 'Foldable'], 4.5, 320, 22, 1, many('tm', [['Standard', 42900], ['With auto-incline', 51900]])],
  ['spin-bike', 'Magnetic Spin Bike', 'cardio', 'bike', '#C23B3B', 'Silent resistance, 18 kg flywheel.', 'Four-way adjustable seat and handlebar, dual-sided pedals and a heart-rate sensor.', ['18 kg flywheel', 'Magnetic resistance', 'Heart-rate sensor'], 4.6, 210, 30, 0, one('bike', 27900)],
  ['rowing-machine', 'Air + Magnetic Rowing Machine', 'cardio', 'bike', '#7C5CFF', 'Full-body cardio in a compact frame.', 'Quiet dual-resistance flywheel with a clear performance monitor.', ['Dual resistance', 'Folds upright'], 4.7, 88, 15, 0, one('row', 34900)],
  ['resistance-bands', 'Loop Resistance Band Set', 'accessories', 'loop', '#E4572E', 'Five bands, from light to very heavy.', 'Natural latex loops with a carry bag. For warm-ups, pull-up assistance and mobility.', ['Natural latex', 'Carry bag included'], 4.6, 502, 300, 0, many('band', [['Light (5-15 kg)', 399], ['Medium (15-35 kg)', 549], ['Full set of 5', 1299]])],
  ['lifting-straps', 'Cotton Lifting Straps + Chalk Block', 'accessories', 'loop', '#4B5563', 'Hold heavier deadlifts and rows.', 'Padded neoprene straps with a 60 g chalk block.', ['Padded neoprene', 'Chalk included'], 4.4, 140, 210, 0, one('straps', 699)],
  ['rubber-tiles', 'Interlocking Rubber Floor Tiles (4 pcs)', 'accessories', 'mat', '#15191E', 'Protects floors and cuts noise.', 'Dense 15 mm rubber tiles, each 50 x 50 cm. Snap together to size.', ['15 mm thick', '4 tiles = 1 m²'], 4.5, 190, 160, 0, one('tiles', 2999)],
  ['speed-rope', 'Ball-Bearing Speed Rope', 'accessories', 'loop', '#2A57F5', 'Fast, smooth skipping.', 'Adjustable steel cable with a ball-bearing swivel and foam grips.', ['Adjustable length', 'Ball-bearing swivel'], 4.4, 260, 280, 0, one('rope', 499)],
  ['yoga-mat', 'Non-Slip TPE Yoga Mat 8 mm', 'accessories', 'mat', '#1F9D6B', 'Comfortable for stretching and floor work.', 'Closed-cell TPE with a textured surface and carry strap.', ['8 mm thick', 'Carry strap'], 4.5, 330, 200, 0, one('yoga', 1299)]
].map(p => ({ slug: p[0], name: p[1], category: p[2], art: p[3], color: p[4], brief: p[5], description: p[6], specs: p[7], rating: p[8], reviews: p[9], stock: p[10], featured: p[11], variants: p[12] }));

function seed() {
  const count = db.prepare('SELECT COUNT(*) c FROM products').get().c;
  if (count === 0) {
    const ins = db.prepare(`INSERT INTO products (slug,name,category,art,color,brief,description,specs,rating,reviews,stock,featured,variants)
      VALUES (@slug,@name,@category,@art,@color,@brief,@description,@specs,@rating,@reviews,@stock,@featured,@variants)`);
    db.transaction(() => PRODUCTS.forEach(p => ins.run({ ...p, specs: JSON.stringify(p.specs), variants: JSON.stringify(p.variants) })))();
    console.log(`Seeded ${PRODUCTS.length} products`);
  }
  if (!db.prepare('SELECT 1 FROM users WHERE email = ?').get('demo@plateworks.in')) {
    db.prepare('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)').run('Demo Lifter', 'demo@plateworks.in', bcrypt.hashSync('demo1234', 10));
  }
}
seed();

module.exports = db;
