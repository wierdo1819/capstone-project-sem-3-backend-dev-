# PlateWorks: Gym Equipment E-Commerce (Full Stack)

A complete e-commerce website for gym equipment. Backend: Node.js + Express + SQLite. Frontend: vanilla JavaScript single-page app served by the same server. No build step, no database installation.

---

## 1. Quick start (VS Code)

1. Install **Node.js 18 or newer** (LTS) from https://nodejs.org
2. Extract the zip and open the `plateworks` folder in VS Code (File > Open Folder).
3. Open the terminal (Ctrl + `) and run:

```bash
npm install
npm start
```

4. Open **http://localhost:3000** in your browser.

On first start the server creates `gym.db` and loads 18 products automatically.

| Item | Value |
|---|---|
| Demo login | demo@plateworks.in / demo1234 |
| Coupons | FIT10 (10% off), NEWLIFT (5% off) |
| Free delivery | orders above Rs. 5,000 (otherwise Rs. 199) |

Optional environment variables: `PORT` (default 3000), `JWT_SECRET` (set your own before submitting or deploying).

Development with auto-restart: `npm run dev`

---

## 2. Features

- **3D + glass UI:** floating glass header and panels, 3D plate tower hero (labels switch between kg and lb), tilting product cards with glare and mirror sheen, tactile 3D buttons, animated gradient background, reflective product page
- **Shop:** 5 categories, search, sort (price, rating), weight options per product, stock count
- **kg / lb toggle:** every weight on the site converts instantly (dumbbell options, plates, home page barbell)
- **Dark mode:** toggle in the header, remembered between visits, follows system theme on first visit
- **Accounts:** register, login, logout (passwords hashed with bcrypt, sessions with JWT)
- **Cart and checkout:** quantity controls, coupon codes, delivery form validation, COD / UPI / card (demo only, no real payment)
- **Orders:** order history per user, stock reduces after each order
- **Personalised diet planner:** age, gender, weight (kg or lb), height (cm or ft/in), activity, goal, food preference. Returns calories, protein, carbs, fats, water, BMI and a full day of Indian meals scaled to the user's numbers. Saved to the account if logged in.
- **Gym calendar:** month view, add / delete sessions, mark done, book weekly classes

---

## 3. Project structure

```
plateworks/
├── server.js        Express app: routes, JWT auth middleware, validation
├── db.js            SQLite schema + seed data (products, demo user)
├── diet.js          Diet calculation (Mifflin-St Jeor) and meal scaling
├── package.json
├── README.md
└── public/
    ├── index.html   App shell (header, footer, theme bootstrap)
    ├── style.css    Light/dark themes, responsive layout
    └── app.js       Router, pages, cart, API calls
```

---

## 4. API reference

Auth header for protected routes: `Authorization: Bearer <token>`

| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | /api/auth/register | no | Create account |
| POST | /api/auth/login | no | Log in, returns token |
| GET | /api/auth/me | yes | Current user |
| GET | /api/products?category=&q=&sort= | no | List / filter products |
| GET | /api/products/:id | no | One product |
| POST | /api/orders | yes | Place order (prices and stock verified on server) |
| GET | /api/orders | yes | My orders |
| GET | /api/events?month=YYYY-MM | yes | Calendar sessions for a month |
| POST | /api/events | yes | Add session |
| PATCH | /api/events/:id/done | yes | Toggle done |
| DELETE | /api/events/:id | yes | Delete session |
| GET | /api/classes | no | Weekly class schedule |
| POST | /api/classes/book | yes | Book a class (adds to calendar) |
| POST | /api/diet/plan | optional | Generate plan (saved if logged in) |
| GET | /api/diet/latest | yes | Last saved plan |

---

## 5. Database tables

| Table | Key columns |
|---|---|
| users | id, name, email (unique), password_hash |
| products | id, name, category, variants (JSON: sku, kg, price), stock, rating, image |
| orders | id, user_id, subtotal, discount, shipping, total, payment_method, address |
| order_items | order_id, product_id, sku, name, kg, price, qty |
| events | id, user_id, title, type, date, time, done |
| diet_plans | id, user_id, data (JSON) |

To reset all data: stop the server, delete `gym.db`, start again.

---

## 6. Security notes (useful for viva)

- Passwords hashed with bcrypt; never stored in plain text
- JWT expires in 7 days; protected routes check the token and the user
- All SQL uses prepared statements (prevents SQL injection)
- Client cart is untrusted: the server recalculates prices, checks variants and stock inside one database transaction
- Inputs validated on the server (email, phone, pincode, date, time, ranges)
- Frontend escapes all dynamic text (prevents XSS)
- Users can only read or change their own orders, events and plans

---

## 7. Diet planner formula

- BMR (Mifflin-St Jeor): `10 x weight(kg) + 6.25 x height(cm) - 5 x age + 5` (male) or `- 161` (female)
- TDEE = BMR x activity factor (1.2 to 1.9)
- Goal: lose fat = TDEE - 500, maintain = TDEE, build muscle = TDEE + 300 (never below 1500 kcal male / 1200 kcal female)
- Protein 1.8 to 2.1 g per kg, fats 25% of calories, carbs = the rest
- Water = 35 ml per kg

This is an estimate, not medical advice.

---

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `npm` is not recognised | Install Node.js, then restart VS Code |
| `better-sqlite3` install error | Use Node.js LTS (18, 20 or 22). Delete `node_modules` and run `npm install` again |
| Port 3000 already in use | Run `PORT=4000 npm start` (Mac/Linux) or `set PORT=4000 && npm start` (Windows cmd) |
| Page says "Cannot reach the server" | The server is not running. Run `npm start` and refresh |
| 3D / glass effects look flat | Use a current Chrome, Edge, Safari or Firefox. Tilt effects are off on touch screens and when the OS has "reduce motion" enabled |
| Fonts look different offline | Fonts load from Google Fonts; a fallback font is used without internet |

---

## 9. Adding real product photos

Put an image URL (or a file placed in `public/img/`, e.g. `/img/rack.jpg`) in the product's `image` column. The product card and page show it instead of the drawn illustration.
