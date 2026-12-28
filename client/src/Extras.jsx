import React, { useEffect, useState } from 'react';
import { api, money } from './main.jsx';

export function Sales({ orders }) {
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 864e5);
    const value = orders.filter(o => new Date(o.createdAt).toDateString() === d.toDateString()).reduce((t, o) => t + o.total, 0);
    return { day: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), date: d.getDate(), value };
  });
  const top = Math.max(1, ...days.map(d => d.value));
  const sold = {};
  orders.forEach(o => o.items.forEach(i => { sold[i.name] = (sold[i.name] || 0) + i.qty; }));
  const best = Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return <div className="sales">
    <section className="order"><h3>Sales, last 14 days: {money(days.reduce((t, d) => t + d.value, 0))}</h3>
      <small>Highest day: {money(Math.max(...days.map(d => d.value)))}</small>
      <div className="bars">{days.map(d => <div key={d.day} title={`${d.day}: ${money(d.value)}`}><i style={{ height: d.value ? Math.max(3, 100 * d.value / top) + '%' : 0 }} /><span>{d.date}</span></div>)}</div></section>
    <section className="order"><h3>Best sellers</h3>
      {best.length ? best.map(([name, qty]) => <p className="bill" key={name}><span>{name}</span><span>{qty} sold</span></p>) : <p>No sales yet.</p>}</section>
  </div>;
}

export function Coupons({ onChange }) {
  const [list, setList] = useState([]);
  const [err, setErr] = useState('');
  const load = () => api('/coupons').then(setList).catch(e => setErr(e.message));
  useEffect(() => { load(); }, []);
  const run = async f => { try { setErr(''); await f(); await load(); onChange(); } catch (e) { setErr(e.message); } };
  const add = e => { e.preventDefault(); const form = e.target; run(async () => { await api('/coupons', Object.fromEntries(new FormData(form))); form.reset(); }); };
  return <section className="narrow"><h3>Coupons</h3>
    <form onSubmit={add}>
      <input name="code" placeholder="Code, for example SAVE10" required />
      <input name="percent" type="number" min="1" max="90" placeholder="Percent off" required />
      <input name="minOrder" type="number" min="0" placeholder="Minimum order in ₹ (optional)" />
      <input name="maxOff" type="number" min="0" placeholder="Maximum discount in ₹ (optional)" />
      {err && <p className="msg" role="alert">{err}</p>}
      <button>Add coupon</button>
    </form>
    {list.map(c => <div className="row" key={c._id}><span>{c.code}</span><span>{c.percent}% off{c.minOrder ? `, min ${money(c.minOrder)}` : ''}{c.maxOff ? `, up to ${money(c.maxOff)}` : ''}</span>
      <button className="link" onClick={() => run(() => api('/coupons/' + c._id, undefined, 'DELETE'))}>Delete</button></div>)}
  </section>;
}
