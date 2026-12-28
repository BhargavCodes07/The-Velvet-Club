import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import path from 'path';

const env = process.env;
for (const k of ['MONGO_URI', 'JWT_SECRET']) if (!env[k]) throw new Error(`Missing ${k}`);
const model = (n, s) => mongoose.model(n, new mongoose.Schema(s, { timestamps: true }));
const User = model('User', { name: String, email: { type: String, unique: true, required: true }, password: String, role: { type: String, default: 'customer' },
  addresses: [{ name: String, phone: String, pin: String, line: String, city: String, state: String }] });
const Product = model('Product', { name: { type: String, required: true }, category: String, description: String, image: String,
  photos: [String],
  price: { type: Number, required: true, min: 1 }, stock: { type: Number, default: 0, min: 0, validate: Number.isInteger }, gst: { type: Number, default: 18, enum: [0, 5, 18, 40] },
  reviews: [{ user: mongoose.Schema.Types.ObjectId, name: String, rating: Number, text: String, media: [{ id: String, type: { type: String } }] }] });
const Order = model('Order', { user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, items: [{ product: mongoose.Schema.Types.ObjectId, name: String, price: Number, qty: Number, gst: Number }],
  total: Number, address: String, status: { type: String, default: 'pending' }, razorpayOrderId: String, paymentId: String, payment: String, stocked: Boolean,
  coupon: String, discount: { type: Number, default: 0 }, fee: { type: Number, default: 0 }, deliveredAt: Date,
  ret: { type: { type: String }, reason: String, state: String } });
const Coupon = model('Coupon', { code: { type: String, unique: true, required: true }, percent: { type: Number, required: true, min: 1, max: 90 },
  minOrder: { type: Number, default: 0, min: 0 }, maxOff: { type: Number, default: 0, min: 0 } });

const Media = model('Media', { user: mongoose.Schema.Types.ObjectId, type: { type: String }, data: Buffer });

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render sits in front of the app
app.use((req, res, next) => { res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin' }); next(); });
app.use(express.json({ limit: '2mb' }));
const friendly = e => e.name === 'CastError' ? 'That item could not be found' : e.name === 'ValidationError' ? 'Check the values you entered' : String(e.name).startsWith('Mongo') ? 'Something went wrong, please try again' : e.message || 'Request failed';
const wrap = f => (req, res) => f(req, res).catch(e => { console.error(e); res.status(400).json({ error: friendly(e) }); });
const fail = m => { throw new Error(m); };
const auth = role => wrap_next(async req => {
  const { id } = jwt.verify((req.headers.authorization || '').slice(7), env.JWT_SECRET);
  req.user = await User.findById(id);
  if (!req.user || (role && req.user.role !== role)) fail('Not allowed');
});
function wrap_next(f) { return (req, res, next) => f(req).then(() => next(), () => res.status(401).json({ error: 'Please sign in with an allowed account' })); }
const session = u => ({ token: jwt.sign({ id: u.id }, env.JWT_SECRET, { expiresIn: '7d' }), user: { name: u.name, role: u.role } });

// Slows down password guessing: 10 wrong tries per email and address every 15 minutes
const tries = new Map();
const attempts = key => { const t = tries.get(key); if (t && Date.now() - t.from < 9e5) return t; const fresh = { from: Date.now(), n: 0 }; if (tries.size > 5000) tries.clear(); tries.set(key, fresh); return fresh; };
app.post('/api/register', wrap(async (req, res) => {
  const { name, email, password } = req.body;
  const mail = String(email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(mail) || String(password || '').length < 8) fail('Use a valid email and a password of 8+ characters');
  if (await User.exists({ email: mail })) fail('That email is already registered');
  res.json(session(await User.create({ name: String(name || '').trim().slice(0, 60), email: mail, password: await bcrypt.hash(String(password), 10) })));
}));
app.post('/api/login', wrap(async (req, res) => {
  const mail = String(req.body.email || '').trim().toLowerCase();
  const t = attempts(req.ip + mail);
  if (t.n >= 10) fail('Too many wrong tries. Wait 15 minutes and try again.');
  t.n++; // counted before any waiting, so parallel guesses cannot slip through
  const u = await User.findOne({ email: mail });
  if (!u || !(await bcrypt.compare(String(req.body.password), u.password))) fail('Wrong email or password');
  t.n = 0;
  res.json(session(u));
}));
app.put('/api/password', auth(), wrap(async (req, res) => {
  if (req.user.role === 'admin') fail('Change the admin password with ADMIN_PASSWORD in your environment settings');
  if (!(await bcrypt.compare(String(req.body.current), req.user.password))) fail('Your current password is wrong');
  if (String(req.body.next || '').length < 8) fail('The new password needs 8+ characters');
  req.user.password = await bcrypt.hash(String(req.body.next), 10);
  await req.user.save();
  res.json({ ok: true });
}));

app.get('/api/products', wrap(async (req, res) => res.json(await Product.find().select('-reviews.user').sort('-createdAt'))));
app.post('/api/products', auth('admin'), wrap(async (req, res) => res.json(await Product.create(req.body))));
const dropMedia = ids => Media.deleteMany({ _id: { $in: ids.filter(i => mongoose.isValidObjectId(i)) } });
app.put('/api/products/:id', auth('admin'), wrap(async (req, res) => {
  const before = await Product.findById(req.params.id);
  if (!before) fail('Product not found');
  const p = await Product.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  await dropMedia(before.photos.filter(i => !p.photos.includes(i)));
  res.json(p);
}));
app.delete('/api/products/:id', auth('admin'), wrap(async (req, res) => {
  const p = await Product.findByIdAndDelete(req.params.id);
  if (p) await dropMedia([...p.photos, ...p.reviews.flatMap(r => r.media.map(m => m.id))]);
  res.json({ ok: true });
}));

// Coupons
const discountFor = (c, sum) => sum < c.minOrder ? 0 : Math.min(Math.round(sum * c.percent / 100), c.maxOff || Infinity);
app.get('/api/coupons', wrap(async (req, res) => res.json(await Coupon.find().sort('minOrder'))));
app.post('/api/coupons', auth('admin'), wrap(async (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{3,15}$/.test(code)) fail('Code must be 3 to 15 letters or numbers');
  if (await Coupon.exists({ code })) fail('That code already exists');
  res.json(await Coupon.create({ code, percent: req.body.percent, minOrder: req.body.minOrder || 0, maxOff: req.body.maxOff || 0 }));
}));
app.delete('/api/coupons/:id', auth('admin'), wrap(async (req, res) => { await Coupon.findByIdAndDelete(req.params.id); res.json({ ok: true }); }));

// Saved addresses
const validAddress = d => d.name && d.line && d.city && d.state && /^\d{10}$/.test(d.phone) && /^\d{6}$/.test(d.pin);
app.get('/api/addresses', auth(), wrap(async (req, res) => res.json(req.user.addresses)));
app.post('/api/addresses', auth(), wrap(async (req, res) => {
  const d = Object.fromEntries(['name', 'phone', 'pin', 'line', 'city', 'state'].map(k => [k, String(req.body[k] || '').trim().slice(0, 100)]));
  if (!validAddress(d)) fail('Check your address, 10-digit phone and 6-digit PIN');
  const same = req.user.addresses.some(a => a.line === d.line && a.pin === d.pin && a.name === d.name && a.phone === d.phone);
  if (!same) { req.user.addresses.push(d); if (req.user.addresses.length > 5) req.user.addresses.shift(); await req.user.save(); }
  res.json(req.user.addresses);
}));
app.delete('/api/addresses/:id', auth(), wrap(async (req, res) => {
  req.user.addresses.pull(req.params.id);
  await req.user.save();
  res.json(req.user.addresses);
}));

const razorpay = () => new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
const restock = async lines => { for (const l of lines) await Product.updateOne({ _id: l.product }, { $inc: { stock: l.qty } }); };
// Takes stock for every line, or none. Returns the name of the item that ran out.
const reserve = async lines => {
  const taken = [];
  for (const l of lines) {
    const r = await Product.updateOne({ _id: l.product, stock: { $gte: l.qty } }, { $inc: { stock: -l.qty } });
    if (!r.modifiedCount) { await restock(taken); return l.name; }
    taken.push(l);
  }
};
// Marks an online order as paid exactly once. If an item sold out while the buyer was paying, the money goes back.
const confirmPaid = async (filter, paymentId) => {
  const o = await Order.findOneAndUpdate({ ...filter, status: 'pending' }, { status: 'paid', paymentId, stocked: false }, { returnDocument: 'after' });
  if (!o) return;
  const short = await reserve(o.items);
  if (!short) {
    const kept = await Order.updateOne({ _id: o._id, status: 'paid' }, { stocked: true });
    if (!kept.matchedCount) await restock(o.items); // cancelled in the meantime
    return;
  }
  try {
    await razorpay().payments.refund(paymentId, { amount: Math.round(o.total * 100) });
  } catch (e) {
    console.error(e);
    return `${short} sold out while you were paying. Cancel this order under Your orders to get your refund.`;
  }
  await Order.updateOne({ _id: o._id }, { status: 'cancelled' });
  return `${short} sold out while you were paying. Your payment is being refunded.`;
};
// If the browser closed after payment, ask Razorpay what happened
const recoverPayments = async (filter, limit) => {
  if (!env.RAZORPAY_KEY_ID) return;
  const waiting = await Order.find({ ...filter, status: 'pending', createdAt: { $gt: new Date(Date.now() - 7 * 864e5) } }).sort('-createdAt').limit(limit);
  for (const o of waiting) {
    try {
      const { items } = await razorpay().orders.fetchPayments(o.razorpayOrderId);
      const paid = items.find(p => p.status === 'captured');
      if (paid) await confirmPaid({ _id: o._id }, paid.id);
    } catch (e) { console.error(e); }
  }
};

app.post('/api/products/:id/review', auth(), wrap(async (req, res) => {
  const rating = Number(req.body.rating);
  if (![1, 2, 3, 4, 5].includes(rating)) fail('Choose 1 to 5 stars');
  if (!await Order.exists({ user: req.user._id, status: 'delivered', 'items.product': req.params.id })) fail('You can review a product after it is delivered to you');
  const p = await Product.findById(req.params.id);
  if (!p) fail('Product not found');
  const ids = [].concat(req.body.media || []).slice(0, 4).map(String);
  const old = p.reviews.filter(r => String(r.user) === req.user.id).flatMap(r => r.media);
  // No new files chosen means keep the ones already on the review
  const files = ids.length ? await Media.find({ _id: { $in: ids }, user: req.user._id }).select('type') : old;
  if (ids.length) await Media.deleteMany({ _id: { $in: old.map(x => x.id).filter(i => !ids.includes(i)) } });
  p.reviews = p.reviews.filter(r => String(r.user) !== req.user.id);
  p.reviews.push({ user: req.user._id, media: files.map(f => ({ id: f.id, type: f.type })), name: req.user.name || 'Customer', rating, text: String(req.body.text || '').slice(0, 500) });
  await p.save();
  res.json({ ok: true });
}));

const kinds = ['image/jpeg', 'video/mp4', 'video/webm'];
app.post('/api/media', auth(), express.raw({ type: kinds, limit: '5mb' }), wrap(async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) fail('Use a photo, or an MP4 or WebM video under 5 MB');
  if (req.user.role !== 'admin') {
    if (!await Order.exists({ user: req.user._id, status: 'delivered' })) fail('You can add photos after an order is delivered to you');
    // Clear out this person's leftover files from reviews that were never saved
    const used = (await Product.find({ 'reviews.user': req.user._id }).select('reviews.media')).flatMap(p => p.reviews.flatMap(r => r.media.map(m => m.id)));
    await Media.deleteMany({ user: req.user._id, _id: { $nin: used }, createdAt: { $lt: new Date(Date.now() - 36e5) } });
    if (await Media.countDocuments({ user: req.user._id }) >= 20) fail('You have reached the upload limit. Remove an old review first.');
  }
  const f = await Media.create({ user: req.user._id, type: req.get('content-type'), data: req.body });
  res.json({ id: f.id });
}));
app.get('/api/media/:id', wrap(async (req, res) => {
  const f = await Media.findById(req.params.id);
  if (!f) return res.sendStatus(404);
  res.set({ 'Cache-Control': 'public, max-age=604800', 'Content-Type': f.type, 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes' });
  const range = req.range(f.data.length);
  if (Array.isArray(range)) {
    const { start, end } = range[0];
    return res.status(206).set('Content-Range', `bytes ${start}-${end}/${f.data.length}`).send(f.data.subarray(start, end + 1));
  }
  res.send(f.data);
}));
app.get('/api/products/:id/my-review', auth(), wrap(async (req, res) => {
  const p = await Product.findById(req.params.id);
  res.json({ id: p?.reviews.find(r => String(r.user) === req.user.id)?.id || null });
}));
app.delete('/api/products/:id/reviews/:rid', auth(), wrap(async (req, res) => {
  const p = await Product.findById(req.params.id);
  const r = p?.reviews.id(req.params.rid);
  if (!r || (String(r.user) !== req.user.id && req.user.role !== 'admin')) fail('You cannot remove this review');
  await Media.deleteMany({ _id: { $in: r.media.map(x => x.id) } });
  r.deleteOne();
  await p.save();
  res.json({ ok: true });
}));

app.post('/api/orders', auth(), wrap(async (req, res) => {
  const { items, address: d = {}, payment } = req.body;
  if (!items?.length) fail('Your cart is empty');
  if (!validAddress(d)) fail('Check your address, 10-digit phone and 6-digit PIN');
  if (!['cod', 'online'].includes(payment)) fail('Choose a payment method');
  if (payment === 'online' && !env.RAZORPAY_KEY_ID) fail('Online payment is not set up yet. Choose Cash on Delivery.');
  if (!Array.isArray(items) || items.length > 50 || new Set(items.map(i => i.id)).size !== items.length) fail('Please refresh your cart and try again');
  const lines = [];
  for (const { id, qty } of items) {
    const p = await Product.findById(id);
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > p.stock) fail(`${p?.name || 'An item'} is not available in that quantity`);
    lines.push({ product: p._id, name: p.name, price: p.price, qty, gst: p.gst });
  }
  const sum = lines.reduce((t, l) => t + l.price * l.qty, 0);
  const code = String(req.body.coupon || '').trim().toUpperCase();
  const coupon = code ? await Coupon.findOne({ code }) : null;
  if (code && (!coupon || !discountFor(coupon, sum))) fail('That coupon no longer applies. Remove it and try again.');
  const discount = coupon ? discountFor(coupon, sum) : 0;
  const fee = sum < 499 ? 40 : 0;
  if (req.body.total !== undefined && Math.abs(req.body.total - (sum - discount + fee)) > 0.01) fail('A price or offer changed. Check the new total and place your order again.');
  const order = { user: req.user._id, items: lines, total: sum - discount + fee, payment, coupon: coupon?.code, discount, fee,
    address: `${d.name}, ${d.line}, ${d.city}, ${d.state} ${d.pin}. Phone ${d.phone}` };
  if (payment === 'cod') {
    const short = await reserve(lines);
    if (short) fail(`${short} just sold out`);
    await Order.create({ ...order, status: 'placed', stocked: true }).catch(async e => { await restock(lines); throw e; });
    return res.json({ cod: true });
  }
  const r = await razorpay().orders.create({ amount: Math.round(order.total * 100), currency: 'INR', payment_capture: true });
  await Order.create({ ...order, razorpayOrderId: r.id });
  res.json({ key: env.RAZORPAY_KEY_ID, order_id: r.id, amount: r.amount });
}));
app.put('/api/orders/:id/cancel', auth(), wrap(async (req, res) => {
  const o = await Order.findOneAndUpdate({ _id: req.params.id, user: req.user._id, status: { $in: ['placed', 'paid'] } }, { status: 'cancelled' });
  if (!o) fail('This order can no longer be cancelled');
  if (o.paymentId) await razorpay().payments.refund(o.paymentId, { amount: Math.round(o.total * 100) }).catch(async e => { console.error(e); await Order.updateOne({ _id: o._id }, { status: o.status }); fail(e.error?.description || 'Refund failed, please try again'); });
  if (o.stocked !== false) await restock(o.items);
  res.json({ ok: true });
}));
app.post('/api/orders/verify', auth(), wrap(async (req, res) => {
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = req.body;
  const good = Buffer.from(crypto.createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${oid}|${pid}`).digest('hex'));
  const got = Buffer.from(String(sig));
  if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) fail('Payment could not be verified');
  const problem = await confirmPaid({ razorpayOrderId: String(oid), user: req.user._id }, String(pid));
  if (problem) fail(problem);
  res.json({ ok: true });
}));
app.get('/api/orders/mine', auth(), wrap(async (req, res) => {
  await recoverPayments({ user: req.user._id }, 5);
  res.json(await Order.find({ user: req.user._id }).sort('-createdAt'));
}));
app.get('/api/admin/orders', auth('admin'), wrap(async (req, res) => {
  await recoverPayments({}, 25);
  res.json(await Order.find({ status: { $ne: 'pending' } }).populate('user', 'name email').sort('-createdAt'));
}));
app.put('/api/admin/orders/:id', auth('admin'), wrap(async (req, res) => {
  const { status } = req.body;
  if (!['shipped', 'delivered'].includes(status)) fail('Invalid status');
  const from = status === 'shipped' ? ['placed', 'paid'] : ['placed', 'paid', 'shipped'];
  const change = status === 'delivered' ? { status, deliveredAt: new Date() } : { status };
  const o = await Order.findOneAndUpdate({ _id: req.params.id, status: { $in: from }, stocked: { $ne: false } }, change, { returnDocument: 'after' });
  if (!o) fail('This order cannot be updated. Refresh the page.');
  res.json(o);
}));

// Returns and replacements (whole order, within 7 days of delivery)
app.post('/api/orders/:id/return', auth(), wrap(async (req, res) => {
  const type = req.body.type, reason = String(req.body.reason || '').trim().slice(0, 300);
  if (!['return', 'replacement'].includes(type) || !reason) fail('Choose return or replacement and give a reason');
  const o = await Order.findOne({ _id: req.params.id, user: req.user._id, status: 'delivered' });
  if (!o) fail('Only delivered orders can be returned');
  if (o.ret?.state) fail('A request already exists for this order');
  if (Date.now() - (o.deliveredAt || o.updatedAt) > 7 * 864e5) fail('The 7-day return window has closed');
  o.ret = { type, reason, state: 'requested' };
  await o.save();
  res.json({ ok: true });
}));
app.put('/api/admin/orders/:id/return', auth('admin'), wrap(async (req, res) => {
  const { action } = req.body;
  const step = { approve: ['requested', 'approved'], reject: ['requested', 'rejected'], complete: ['approved', 'completed'] }[action];
  if (!step) fail('Invalid action');
  // Changing the state first means two clicks cannot refund twice
  const o = await Order.findOneAndUpdate({ _id: req.params.id, 'ret.state': step[0] }, { 'ret.state': step[1] });
  if (!o) fail('This request has already been handled');
  const undo = () => Order.updateOne({ _id: o._id }, { 'ret.state': step[0] });
  if (action === 'complete' && o.ret.type === 'return') {
    if (o.paymentId) await razorpay().payments.refund(o.paymentId, { amount: Math.round(o.total * 100) }).catch(async e => { console.error(e); await undo(); fail(e.error?.description || 'Refund failed, please try again'); });
    await restock(o.items);
  }
  if (action === 'complete' && o.ret.type === 'replacement') {
    const taken = [];
    for (const l of o.items) {
      const r = await Product.updateOne({ _id: l.product, stock: { $gte: l.qty } }, { $inc: { stock: -l.qty } });
      if (!r.modifiedCount) { await restock(taken); await undo(); fail(`Not enough stock to replace ${l.name}`); }
      taken.push(l);
    }
  }
  res.json({ ok: true });
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
const dist = path.resolve('client/dist');
app.use(express.static(dist));
app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));

app.use((err, req, res, next) => {
  console.error(err.message);
  res.status(err.status || 500).json({ error: err.type === 'entity.too.large' ? 'That file or photo is too large' : 'Something went wrong' });
});

await mongoose.connect(env.MONGO_URI);
if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD)
  await User.updateOne({ email: env.ADMIN_EMAIL.trim().toLowerCase() }, { name: 'Admin', role: 'admin', password: await bcrypt.hash(env.ADMIN_PASSWORD, 10) }, { upsert: true });
app.listen(env.PORT || 5000, () => console.log('Velvet Club running'));
