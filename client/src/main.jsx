import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import Admin from './Admin.jsx';
import ProductPage from './Product.jsx';
import Logo from './Logo.jsx';
import Invoice from './Invoice.jsx';
import { Policy, policies, Password } from './Pages.jsx';
import './styles.css';

export const money = n => '₹' + n.toLocaleString('en-IN');
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export async function api(url, body, method = body ? 'POST' : 'GET') {
  const r = await fetch('/api' + url, { method, body: body && JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${load('session')?.token}` } });
  const data = await r.json().catch(() => null);
  if (r.status === 401) dispatchEvent(new Event('session-expired'));
  if (!r.ok || data === null) throw new Error(data?.error || 'The server is not responding. Try again in a minute.');
  return data;
}
const Pic = ({ p }) => <div className="pic"><span>No photo yet</span>{p.image && <img key={p.image} src={p.image} alt={p.name} referrerPolicy="no-referrer" onError={e => e.target.style.display = 'none'} />}</div>;
const avg = p => p.reviews?.length ? p.reviews.reduce((t, r) => t + r.rating, 0) / p.reviews.length : 0;
const Stars = ({ p }) => p.reviews?.length ? <small className="stars">★ {avg(p).toFixed(1)} ({p.reviews.length})</small> : null;
const icons = ['🎧', '👟', '📱', '📚', '⌚', '👜', '🪴', '🎮', '☕', '🕶️', '💻', '🧸', '📷', '🛋️'];

function fly(button) {
  const pic = button.closest('.product').querySelector('.pic');
  const from = pic.getBoundingClientRect(), to = document.getElementById('cart').getBoundingClientRect();
  if (!from.width) return;
  const ghost = pic.cloneNode(true);
  Object.assign(ghost.style, { position: 'fixed', left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px', zIndex: 20, pointerEvents: 'none' });
  document.body.append(ghost);
  ghost.animate([{ transform: 'none' }, { transform: `translate(${to.left - from.left - from.width / 2}px, ${to.top - from.top - from.height / 2}px) scale(.05) rotate(20deg)`, opacity: .4 }],
    { duration: 800, easing: 'cubic-bezier(.5,-.2,.7,1)' }).onfinish = () => ghost.remove();
}

function App() {
  const [page, setPage] = useState(location.hash.slice(1) || 'shop');
  const [session, setSession] = useState(load('session'));
  const [cart, setCart] = useState(load('cart') || []);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [msg, setMsg] = useState('');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [step, setStep] = useState(1);
  const [address, setAddress] = useState(load('address') || {});
  const [payment, setPayment] = useState('online');
  const [busy, setBusy] = useState(false);
  const [sort, setSort] = useState('new');
  const [toast, setToast] = useState('');
  const [ready, setReady] = useState(false);
  const [wish, setWish] = useState(load('wish') || []);
  const [seen, setSeen] = useState(load('seen') || []);
  const [max, setMax] = useState(0);
  const [inStock, setInStock] = useState(false);
  const [compare, setCompare] = useState([]);
  const [offers, setOffers] = useState([]);
  const [code, setCode] = useState('');
  const [typed, setTyped] = useState('');
  const [couponNote, setCouponNote] = useState('');
  const [saved, setSaved] = useState([]);
  const [retFor, setRetFor] = useState('');
  const [bill, setBill] = useState(null);
  const loadOffers = () => api('/coupons').then(setOffers).catch(() => {});
  useEffect(() => { loadOffers(); }, [page]);
  useEffect(() => { if (page === 'checkout' && session) api('/addresses').then(setSaved).catch(e => setMsg(e.message)); }, [page, session]);
  const pickCompare = id => setCompare(c => c.includes(id) ? c.filter(i => i !== id) : c.length < 3 ? [...c, id] : c);
  useEffect(() => localStorage.setItem('wish', JSON.stringify(wish)), [wish]);
  useEffect(() => localStorage.setItem('seen', JSON.stringify(seen)), [seen]);
  useEffect(() => { if (page.startsWith('item-')) setSeen(v => [page.slice(5), ...v.filter(i => i !== page.slice(5))].slice(0, 6)); }, [page]);
  const toggle = id => setWish(w => w.includes(id) ? w.filter(i => i !== id) : [...w, id]);
  const byIds = ids => ids.map(id => products.find(p => p._id === id)).filter(Boolean);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);
  const go = p => { location.hash = p; setMsg(''); };
  useEffect(() => {
    const f = () => { if (!localStorage.getItem('session')) return; localStorage.removeItem('session'); setSession(null); location.hash = 'account'; setTimeout(() => setMsg('Please sign in again.'), 0); };
    addEventListener('session-expired', f);
    return () => removeEventListener('session-expired', f);
  }, []);
  const refresh = () => api('/products').then(setProducts).catch(e => setMsg(e.message)).finally(() => setReady(true));
  const loadOrders = () => api('/orders/mine').then(setOrders).catch(e => setMsg(e.message));
  useEffect(() => { const f = () => { setPage(location.hash.slice(1) || 'shop'); scrollTo(0, 0); }; addEventListener('hashchange', f); refresh(); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => localStorage.setItem('cart', JSON.stringify(cart)), [cart]);
  useEffect(() => { if (page === 'orders' && session) loadOrders(); if (page !== 'checkout') setStep(1); }, [page, session]);
  const setQty = (id, qty) => setCart(c => qty < 1 ? c.filter(i => i.id !== id) : c.some(i => i.id === id) ? c.map(i => i.id === id ? { id, qty } : i) : [...c, { id, qty }]);
  const known = cart.map(i => ({ ...products.find(p => p._id === i.id), id: i.id, qty: i.qty })).filter(l => l.name);
  const lines = known.map(l => ({ ...l, qty: Math.min(l.qty, l.stock) })).filter(l => l.qty > 0);
  const soldOut = known.filter(l => l.stock < 1);
  const count = lines.reduce((s, i) => s + i.qty, 0);
  const sum = lines.reduce((s, i) => s + i.price * i.qty, 0);
  const fee = sum && sum < 499 ? 40 : 0;
  const coupon = offers.find(c => c.code === code);
  const off = coupon && sum >= coupon.minOrder ? Math.min(Math.round(sum * coupon.percent / 100), coupon.maxOff || Infinity) : 0;
  const total = sum - off + fee;
  const offerText = c => `${c.percent}% off${c.maxOff ? ' up to ' + money(c.maxOff) : ''}${c.minOrder ? ' on orders of ' + money(c.minOrder) + '+' : ''}`;
  const applyCoupon = value => {
    const c = offers.find(o => o.code === value.trim().toUpperCase());
    if (!c) return setCouponNote('That code is not valid');
    if (sum < c.minOrder) return setCouponNote(`Add ${money(c.minOrder - sum)} more to use ${c.code}`);
    setCode(c.code); setTyped(''); setCouponNote('');
  };
  const add = (p, e) => { const have = cart.find(i => i.id === p._id)?.qty || 0; if (have < p.stock) { fly(e.currentTarget); setQty(p._id, have + 1); setToast(p.name + ' added to cart'); } else setMsg('No more stock of ' + p.name); };
  const buy = p => { if (!cart.some(i => i.id === p._id)) setQty(p._id, 1); go('checkout'); };
  const Actions = ({ p }) => p.stock ? <div className="actions"><button onClick={e => add(p, e)}>Add to cart</button><button className="gold" onClick={() => buy(p)}>Buy now</button></div> : <p className="price">Out of stock</p>;

  const card = p => <article className="product" key={p._id}>
    <button className="heart" aria-label={wish.includes(p._id) ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={wish.includes(p._id)} onClick={() => toggle(p._id)}>{wish.includes(p._id) ? '♥' : '♡'}</button>
    <a href={'#item-' + p._id}><Pic p={p} /><small>{p.category}</small><h3>{p.name}</h3></a><Stars p={p} />
    {p.stock > 0 && p.stock <= 5 && <small className="low">Only {p.stock} left</small>}<p className="price">{money(p.price)}</p><label className="cmp"><input type="checkbox" checked={compare.includes(p._id)} disabled={!compare.includes(p._id) && compare.length >= 3} onChange={() => pickCompare(p._id)} /> Compare</label><Actions p={p} /></article>;
  const rail = (title, list) => list.length > 0 && <section><h2>{title}</h2><div className="grid">{(title === 'Your wishlist' ? list : list.slice(0, 4)).map(card)}</div></section>;
  const again = o => { o.items.forEach(i => { const p = products.find(p => p._id === i.product); if (p?.stock) setQty(p._id, Math.min(i.qty, p.stock)); }); go('cart'); };
  async function signIn(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try {
      const s = await api(e.nativeEvent.submitter.value === 'register' ? '/register' : '/login', f);
      localStorage.setItem('session', JSON.stringify(s)); setSession(s); go(cart.length ? 'cart' : 'shop');
    } catch (x) { setMsg(x.message); }
  }
  const done = () => { setCart([]); setCode(''); refresh(); go('orders'); if (page === 'orders') loadOrders(); };
  async function place() {
    setBusy(true); setMsg('');
    try {
      const o = await api('/orders', { address, payment, coupon: off ? code : '', total, items: lines.map(i => ({ id: i.id, qty: i.qty })) });
      if (o.cod) done();
      else if (!window.Razorpay) setMsg('The payment window could not load. Check your connection, refresh the page and try again.');
      else new window.Razorpay({ ...o, currency: 'INR', name: 'The Velvet Club', prefill: { name: address.name, contact: address.phone }, theme: { color: '#49235F' },
        handler: async r => { try { await api('/orders/verify', r); done(); } catch (x) { refresh(); go('orders'); setTimeout(() => setMsg(x.message), 100); } } }).open();
    } catch (x) { setMsg(x.message); refresh(); loadOffers(); }
    setBusy(false);
  }
  const useAddress = d => { setAddress(d); localStorage.setItem('address', JSON.stringify(d)); setStep(2); };
  async function saveAddress(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    try { setMsg(''); setSaved(await api('/addresses', d)); useAddress(d); } catch (x) { setMsg(x.message); }
  }
  const signOut = () => { ['session', 'address'].forEach(k => localStorage.removeItem(k)); setSession(null); setAddress({}); setSaved([]); setOrders([]); setCode(''); go('shop'); };
  async function askReturn(e, o) {
    e.preventDefault();
    try { await api(`/orders/${o._id}/return`, Object.fromEntries(new FormData(e.target))); setRetFor(''); setMsg(''); loadOrders(); }
    catch (x) { setMsg(x.message); }
  }
  const canReturn = o => o.status === 'delivered' && !o.ret?.state && Date.now() - new Date(o.deliveredAt || o.updatedAt) <= 7 * 864e5;
  const retText = o => ({ requested: `${o.ret.type} requested. Waiting for approval.`, approved: `${o.ret.type} approved.`, rejected: `${o.ret.type} request declined.`,
    completed: o.ret.type === 'replacement' ? 'Replacement sent.' : o.paymentId ? 'Returned. Refund started to your original payment method.' : 'Returned. The store will pay your refund directly.' })[o.ret.state];
  const itemsTotal = o => o.items.reduce((t, i) => t + i.price * i.qty, 0);
  const cats = [...new Set(products.map(p => p.category).filter(Boolean))];
  const item = page.startsWith('item-') && products.find(p => p._id === page.slice(5));
  const tax = lines.reduce((t, l) => t + l.price * l.qty * (l.gst ?? 18) / (100 + (l.gst ?? 18)), 0);
  const rs = n => money(Math.round(n * 100) / 100);
  const summary = <aside><h3>Order summary</h3>{lines.map(l => <p className="bill" key={l.id}><span>{l.name} × {l.qty}</span><span>{money(l.price * l.qty)}</span></p>)}
    <hr /><p className="bill"><span>Items ({count})</span><span>{money(sum)}</span></p>
    {off > 0 && <p className="bill save"><span>Coupon {code}</span><span>−{money(off)}</span></p>}
    <p className="bill"><span>Delivery</span><span>{fee ? money(fee) : 'Free'}</span></p><h3 className="bill"><span>Total</span><span>{money(total)}</span></h3>
    <small>Includes GST of {rs(sum ? tax * (sum - off) / sum : 0)} on items</small>
    {off > 0 ? <p className="save">You save {money(off)}. <button className="link" onClick={() => setCode('')}>Remove coupon</button></p> : <>
      <form className="coupon" onSubmit={e => { e.preventDefault(); applyCoupon(typed); }}><input aria-label="Coupon code" placeholder="Coupon code" value={typed} onChange={e => setTyped(e.target.value)} /><button className="ghost">Apply</button></form>
      {(couponNote || coupon) && <small className="low">{couponNote || `Add ${money(coupon.minOrder - sum)} more to use ${code}`}</small>}
      {offers.map(c => <p className="offer" key={c._id}><span><b>{c.code}</b><small>{offerText(c)}</small></span><button className="link" onClick={() => applyCoupon(c.code)}>Apply</button></p>)}</>}
  </aside>;

  return <>
    <div className="floaties" aria-hidden="true">{icons.map((c, i) => <span key={c} style={{ left: (i * 37) % 95 + '%', top: (i * 53) % 92 + '%', animationDelay: -i * 2 + 's' }}>{c}</span>)}</div>
    <div className="topbar">Free delivery on orders over ₹499. Cash on Delivery available.</div>
    <header>
      <a className="logo" href="#shop"><Logo />The Velvet Club</a>
      <input className="search" list="names" placeholder="Search The Velvet Club" value={q} onChange={e => { setQ(e.target.value); if (page !== 'shop') go('shop'); }} />
      <datalist id="names">{products.map(p => <option key={p._id} value={p.name} />)}</datalist>
      <nav>
        {session ? <><a href="#orders">Orders</a>{session.user.role === 'admin' && <a href="#admin">Admin</a>}<a href="#account">Account</a><button className="link" onClick={signOut}>Sign out</button></> : <a href="#account">Sign in</a>}
        <a href="#wishlist">♡ Wishlist ({byIds(wish).length})</a>
        <a id="cart" href="#cart">🛒 Cart <b key={count} className="badge">{count}</b></a>
      </nav>
    </header>
    <main>
      {msg && <p className="msg" role="alert">{msg}</p>}
      {page === 'shop' && <>
        {!q && <section className="hero">
          <div><h1>Everything, in one club.</h1><p>Electronics, fashion, home, books and more, delivered to your door. Free delivery over ₹499.</p></div>
          <div className="arches" aria-hidden="true"><i>🎧</i><i>👜</i><i>📚</i></div>
        </section>}
        {!q && offers.length > 0 && <div className="offers">{offers.map(c => <p className="offer" key={c._id}><span><b>{c.code}</b><small>{offerText(c)}</small></span></p>)}</div>}
        <div className="chips">{['', ...cats].map(c => <button key={c} className={c === cat ? 'on' : ''} onClick={() => setCat(c)}>{c || 'All'}</button>)}</div>
        <div className="filters"><select aria-label="Price" value={max} onChange={e => setMax(+e.target.value)}><option value="0">Any price</option>{[500, 1000, 5000, 20000].map(v => <option key={v} value={v}>Under {money(v)}</option>)}</select>
          <label><input type="checkbox" checked={inStock} onChange={e => setInStock(e.target.checked)} /> In stock only</label>
          {(q || cat || max > 0 || inStock) && <button className="link" onClick={() => { setQ(''); setCat(''); setMax(0); setInStock(false); }}>Clear all filters</button>}</div>
        <div className="toolbar"><h2>{q ? `Results for “${q}”` : cat || 'All products'}</h2>
          <select aria-label="Sort products" value={sort} onChange={e => setSort(e.target.value)}><option value="new">Newest first</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="rated">Top rated</option></select></div>
        <div className="grid">
          {!ready && [1, 2, 3, 4].map(n => <div className="skeleton" key={n} />)}
          {[...products].sort((x, y) => sort === 'low' ? x.price - y.price : sort === 'high' ? y.price - x.price : sort === 'rated' ? avg(y) - avg(x) : 0).filter(p => (!max || p.price < max) && (!inStock || p.stock > 0) && (!cat || p.category === cat) && `${p.name} ${p.category}`.toLowerCase().includes(q.toLowerCase())).map(p =>
            card(p))}
        </div>
        {!q && rail('Recently viewed', byIds(seen))}
        {ready && !products.length && <p>No products yet. Sign in as admin to add the first one.</p>}
      </>}
      {item && <ProductPage key={item._id} item={item} session={session} refresh={refresh} actions={<Actions p={item} />} pic={<Pic p={item} />} toast={setToast} />}
      {item && rail('You may also like', products.filter(p => p._id !== item._id && p.category === item.category))}
      {item && rail('Recently viewed', byIds(seen.filter(i => i !== item._id)))}
      {page === 'wishlist' && (wish.length ? rail('Your wishlist', byIds(wish)) || null : <p className="narrow">Tap the heart on any product to save it here. <a href="#shop">Browse products</a></p>)}
      {page === 'compare' && <section><h2>Compare products</h2><div className="scroll"><table><tbody>
        {[['Product', p => <><div className="thumb"><Pic p={p} /></div><a href={'#item-' + p._id}>{p.name}</a></>], ['Price', p => money(p.price)], ['Category', p => p.category || '-'], ['Rating', p => avg(p) ? '★ ' + avg(p).toFixed(1) : 'Not rated'], ['Stock', p => p.stock ? 'In stock' : 'Out of stock'], ['Details', p => p.description || '-'], ['', p => <Actions p={p} />]].map(([k, show]) =>
          <tr key={k}><th>{k}</th>{byIds(compare).map(p => <td className="product" key={p._id}>{k !== 'Product' && <span hidden><Pic p={p} /></span>}{show(p)}</td>)}</tr>)}
      </tbody></table></div><a href="#shop">Add or change products</a></section>}
      {item && <button className="ghost" onClick={() => navigator.share ? navigator.share({ title: item.name, url: location.href }).catch(() => {}) : navigator.clipboard.writeText(location.href).then(() => setToast('Link copied'))}>Share this product</button>}
      {(page === 'cart' || page === 'checkout') && soldOut.map(l => <p className="msg" key={l.id}>{l.name} is out of stock and will not be ordered. <button className="ghost" onClick={() => setQty(l.id, 0)}>Remove</button></p>)}
      {(page === 'cart' || page === 'checkout') && (!lines.length ? <p className="narrow">Your cart is empty. <a href="#shop">Start shopping</a></p> : <div className="split">
        <section>
          {page === 'cart' ? <><h2>Shopping cart</h2>
            <p>{fee ? `Add ${money(499 - sum)} more for free delivery` : '✓ You get free delivery'}</p><progress max="499" value={Math.min(sum, 499)} />
            {lines.map(i => <div className="row" key={i.id}><div className="thumb"><Pic p={i} /></div><span>{i.name}<br />{money(i.price)}</span>
              <span className="qty"><button aria-label="Less" onClick={() => setQty(i.id, i.qty - 1)}>−</button> {i.qty} <button aria-label="More" disabled={i.qty >= i.stock} onClick={() => setQty(i.id, i.qty + 1)}>+</button></span>
              <button className="link" onClick={() => { if (!wish.includes(i.id)) toggle(i.id); setQty(i.id, 0); }}>Save for later</button><button className="link" onClick={() => setQty(i.id, 0)}>Delete</button></div>)}
            <button className="gold" onClick={() => go(session ? 'checkout' : 'account')}>Proceed to buy</button></>
          : !session ? <p><a href="#account">Sign in to check out</a></p> : <>
            <ol className="steps">{['Address', 'Payment', 'Review'].map((t, i) => <li key={t} className={step > i ? 'on' : ''}>{t}</li>)}</ol>
            {step === 1 && saved.map(a => <div className="order" key={a._id}><b>{a.name}</b><p>{a.line}, {a.city}, {a.state} {a.pin}<br />Phone {a.phone}</p>
              <button className="gold" onClick={() => useAddress(a)}>Deliver here</button>{' '}<button className="link" onClick={() => api('/addresses/' + a._id, undefined, 'DELETE').then(setSaved).catch(e => setMsg(e.message))}>Remove</button></div>)}
            {step === 1 && <form onSubmit={saveAddress}><h3>{saved.length ? 'Add a new address' : 'Delivery address'}</h3>
              {[['name', 'Full name'], ['phone', '10-digit mobile number'], ['pin', 'PIN code'], ['line', 'House, street, area'], ['city', 'City'], ['state', 'State']].map(([k, t]) =>
                <input key={k} name={k} placeholder={t} defaultValue={saved.length ? '' : address[k]} required pattern={k === 'phone' ? '\\d{10}' : k === 'pin' ? '\\d{6}' : undefined} />)}
              <button className="gold">Use this address</button></form>}
            {step === 2 && <form onSubmit={e => { e.preventDefault(); setStep(3); }}>
              {[['online', 'UPI, card or net banking'], ['cod', 'Cash on Delivery']].map(([v, t]) => <label key={v} className="choice"><input type="radio" checked={payment === v} onChange={() => setPayment(v)} /> {t}</label>)}
              <button className="gold">Use this payment method</button></form>}
            {step === 3 && <>
              <p><b>Deliver to:</b> {address.name}, {address.line}, {address.city} {address.pin} <button className="link" onClick={() => setStep(1)}>Change</button></p>
              <p><b>Pay by:</b> {payment === 'cod' ? 'Cash on Delivery' : 'Online'} <button className="link" onClick={() => setStep(2)}>Change</button></p>
              {lines.map(i => <p key={i.id}>{i.name} × {i.qty}</p>)}
              <button className="gold" disabled={busy} onClick={place}>{busy ? 'Placing order…' : 'Place your order'}</button></>}
          </>}
        </section>{summary}</div>)}
      {page === 'account' && session && <Password session={session} />}
      {page === 'account' && !session && <form className="narrow" onSubmit={signIn}><h2>Sign in or join</h2>
        <input name="name" placeholder="Name (new members)" /><input name="email" type="email" placeholder="Email" required /><input name="password" type="password" placeholder="Password (8 or more characters)" required />
        <button value="login">Sign in</button><button value="register" className="ghost">Create account</button></form>}
      {page === 'orders' && !session && <p className="narrow"><a href="#account">Sign in</a> to see your orders.</p>}
      {page === 'orders' && session && <section className="narrow"><h2>Your orders</h2>
        {!orders.some(o => o.status !== 'pending') && <p>No orders yet. <a href="#shop">Start shopping</a></p>}
        {orders.filter(o => o.status !== 'pending').map(o => <div className="order" key={o._id}>
          <p>{new Date(o.createdAt).toLocaleDateString('en-IN')} · {money(o.total)} · {o.payment === 'cod' ? 'Cash on Delivery' : 'Paid online'}</p>
          <h3>{o.items.map(i => `${i.name} × ${i.qty}`).join(', ')}</h3>
          <div className="breakdown"><p className="bill"><span>Items</span><span>{money(itemsTotal(o))}</span></p>
            {o.discount > 0 && <p className="bill"><span>Coupon {o.coupon}</span><span>−{money(o.discount)}</span></p>}
            <p className="bill"><span>Delivery</span><span>{o.total + (o.discount || 0) > itemsTotal(o) ? money(o.total + (o.discount || 0) - itemsTotal(o)) : 'Free'}</span></p></div>
          {o.ret?.state && <p className="notice">{retText(o)}</p>}
          {!['cancelled', 'delivered'].includes(o.status) && <p>Estimated delivery by {new Date(+new Date(o.createdAt) + 5 * 864e5).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>}
          {o.status === 'cancelled' ? <p>Cancelled</p> : <ol className="steps">{['Ordered', 'Shipped', 'Delivered'].map((t, i) => <li key={t} className={i <= ['shipped', 'delivered'].indexOf(o.status) + 1 ? 'on' : ''}>{t}</li>)}</ol>}
          <button className="link" onClick={() => again(o)}>Buy again</button>{' '}
          <button className="link" onClick={() => setBill(o)}>View invoice</button>{' '}
          {['placed', 'paid'].includes(o.status) && <button className="link" onClick={() => api(`/orders/${o._id}/cancel`, {}, 'PUT').then(() => { loadOrders(); refresh(); }).catch(e => setMsg(e.message))}>Cancel order</button>}
          {canReturn(o) && <button className="link" onClick={() => setRetFor(retFor === o._id ? '' : o._id)}>Return or replace</button>}
          {retFor === o._id && canReturn(o) && <form className="retform" onSubmit={e => askReturn(e, o)}>
            <select name="type" aria-label="Request type"><option value="return">Return for a refund</option><option value="replacement">Replace the items</option></select>
            <textarea name="reason" required maxLength="300" placeholder="What went wrong?" />
            <small>This applies to the whole order.</small><button>Send request</button></form>}
        </div>)}
      </section>}
      {page === 'admin' && session?.user.role === 'admin' && <Admin products={products} refresh={refresh} refreshOffers={loadOffers} />}
      {policies[page] && <Policy name={page} />}
      {ready && (page.startsWith('item-') ? !item : !['shop', 'cart', 'checkout', 'account', 'orders', 'wishlist', 'compare', ...Object.keys(policies)].includes(page) && !(page === 'admin' && session?.user.role === 'admin')) && <p className="narrow">That page is not available. <a href="#shop">Go to the shop</a></p>}
    </main>
    {toast && <div className="toast" role="status">✓ {toast} <a href="#cart">View cart</a></div>}
    {compare.length > 1 && page !== 'compare' && <a className="float left" href="#compare">Compare {compare.length} products</a>}
    <button className="float" aria-label="Back to top" onClick={() => scrollTo({ top: 0, behavior: 'smooth' })}>↑</button>
    {bill && page === 'orders' && <Invoice o={bill} onClose={() => setBill(null)} />}
    <footer>
      <div><b className="logo"><Logo />The Velvet Club</b><p>Everything you need, delivered.</p></div>
      <div><b>Shop</b><a href="#shop">All products</a><a href="#cart">Your cart</a></div>
      <div><b>Account</b><a href="#orders">Your orders</a><a href="#account">{session ? 'Your account' : 'Sign in'}</a></div>
      <div><b>Help</b>{Object.entries(policies).map(([k, p]) => <a key={k} href={'#' + k}>{p.title}</a>)}</div>
      <div><b>Payment</b><p>UPI, cards, net banking and Cash on Delivery</p></div>
    </footer>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
