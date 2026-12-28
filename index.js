import React, { useEffect, useState } from 'react';
import { api, money } from './main.jsx';

export default function Admin({ products, refresh }) {
  const [orders, setOrders] = useState([]);
  const [edit, setEdit] = useState({});
  const [err, setErr] = useState('');
  const [image, setImage] = useState('');
  const pick = e => run(async () => {
    const file = e.target.files[0];
    if (!file) return;
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: bmp.width * s, height: bmp.height * s });
    const x = c.getContext('2d');
    x.fillStyle = '#F2EDE4'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, 0, 0, c.width, c.height);
    setImage(c.toDataURL('image/jpeg', 0.82));
  });
  const load = () => api('/admin/orders').then(setOrders).catch(e => setErr(e.message));
  useEffect(() => { load(); }, []);
  const run = async f => { try { setErr(''); await f(); } catch (e) { setErr(e.message); } };
  const paid = orders.filter(o => o.status !== 'pending');
  const save = e => {
    e.preventDefault();
    const body = { ...Object.fromEntries(new FormData(e.target)), image };
    run(async () => { await api('/products' + (edit._id ? '/' + edit._id : ''), body, edit._id ? 'PUT' : 'POST'); setEdit({}); setImage(''); e.target.reset(); refresh(); });
  };
  return <section>
    <h2>Dashboard</h2>{err && <p className="msg">{err}</p>}
    <div className="stats">
      <p><b>{money(paid.reduce((s, o) => s + o.total, 0))}</b>Revenue</p>
      <p><b>{paid.length}</b>Paid orders</p>
      <p><b>{products.length}</b>Products</p>
      <p><b>{products.filter(p => p.stock < 1).length}</b>Sold out</p>
    </div>
    <form key={edit._id || 'new'} className="narrow" onSubmit={save}>
      <h3>{edit._id ? 'Edit product' : 'Add product'}</h3>
      {['name', 'category', 'description', 'price', 'stock'].map(k =>
        <input key={k} name={k} placeholder={k[0].toUpperCase() + k.slice(1)} defaultValue={edit[k]}
          type={k === 'price' || k === 'stock' ? 'number' : 'text'} required={k === 'name' || k === 'price' || k === 'stock'} />)}
      <label>Product photo <input type="file" accept="image/*" onChange={pick} /></label>
      <input placeholder="Or paste a direct image link" value={image.startsWith('data:') ? '' : image} onChange={e => setImage(e.target.value)} />
      {image && <img className="preview" src={image} alt="Preview" />}
      <button>Save product</button>
    </form>
    {products.map(p => <div className="row" key={p._id}><span>{p.name}</span><span>{money(p.price)} · stock {p.stock}</span>
      <button className="link" onClick={() => { setEdit(p); setImage(p.image || ''); }}>Edit</button>
      <button className="link" onClick={() => run(async () => { await api('/products/' + p._id, undefined, 'DELETE'); refresh(); })}>Delete</button></div>)}
    <h3>Orders</h3>
    {orders.map(o => <div className="row" key={o._id}><span>{o.user?.email}: {o.items.map(i => `${i.name} × ${i.qty}`).join(', ')}<br />{o.address}</span><span>{money(o.total)}</span>
      {o.status === 'pending' ? <span>pending</span> : <select value={o.status} onChange={e => run(async () => { await api('/admin/orders/' + o._id, { status: e.target.value }, 'PUT'); load(); })}>
        <option disabled>paid</option><option>shipped</option><option>delivered</option></select>}</div>)}
  </section>;
}
