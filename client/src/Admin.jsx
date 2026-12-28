import React, { useEffect, useState } from 'react';
import { api, money } from './main.jsx';
import { upload } from './Product.jsx';
import { Sales, Coupons } from './Extras.jsx';

const clean = v => { try { return new URL(v).searchParams.get('imgurl') || v.trim(); } catch { return v.trim(); } };

export default function Admin({ products, refresh, refreshOffers }) {
  const [orders, setOrders] = useState([]);
  const [edit, setEdit] = useState({});
  const [err, setErr] = useState('');
  const [image, setImage] = useState('');
  const [photos, setPhotos] = useState([]);
  const [busy, setBusy] = useState(false);
  const addPhotos = e => run(async () => {
    const files = [...e.target.files].slice(0, 4 - photos.length);
    e.target.value = '';
    setBusy(true);
    try { for (const f of files) { const id = await upload(f); setPhotos(p => [...p, id]); } } finally { setBusy(false); }
  });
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
  const paid = orders.filter(o => o.status !== 'cancelled' && (o.paymentId || o.status === 'delivered') && !(o.ret?.type === 'return' && o.ret.state === 'completed'));
  const act = (o, action) => run(async () => {
    if (action === 'complete' && !window.confirm(o.ret.type === 'return' ? 'Confirm you received the items. This refunds online payments and restocks.' : 'Confirm you are sending the replacement now.')) return;
    try { await api(`/admin/orders/${o._id}/return`, { action }, 'PUT'); } finally { load(); refresh(); }
  });
  const save = e => {
    e.preventDefault();
    const body = { ...Object.fromEntries(new FormData(e.target)), image, photos };
    // Only send stock if it was changed here, so sales made while editing are not undone
    if (edit._id && Number(body.stock) === edit.stock) delete body.stock;
    run(async () => { if (image) await new Promise((ok, no) => { const t = new Image(); t.referrerPolicy = 'no-referrer'; t.onload = ok; t.onerror = () => no(new Error('That link is not an image. Upload the photo instead.')); t.src = image; }); await api('/products' + (edit._id ? '/' + edit._id : ''), body, edit._id ? 'PUT' : 'POST'); setEdit({}); setImage(''); setPhotos([]); e.target.reset(); refresh(); });
  };
  return <section>
    <h2>Dashboard</h2>{err && <p className="msg">{err}</p>}
    <div className="stats">
      <p><b>{money(paid.reduce((s, o) => s + o.total, 0))}</b>Revenue</p>
      <p><b>{paid.length}</b>Paid orders</p>
      <p><b>{products.length}</b>Products</p>
      <p><b>{products.filter(p => p.stock < 1).length}</b>Sold out</p>
    </div>
    <Sales orders={paid} />
    <Coupons onChange={refreshOffers} />
    <form key={edit._id || 'new'} className="narrow" onSubmit={save}>
      <h3>{edit._id ? 'Edit product' : 'Add product'}</h3>
      {['name', 'category', 'description', 'price', 'stock'].map(k => k === 'description'
        ? <textarea key={k} name={k} rows="3" placeholder="Description (one point per line)" defaultValue={edit[k]} />
        : <input key={k} name={k} placeholder={k[0].toUpperCase() + k.slice(1)} defaultValue={edit[k]}
          type={k === 'price' || k === 'stock' ? 'number' : 'text'} min={k === 'price' ? 1 : k === 'stock' ? 0 : undefined} step={k === 'price' ? '0.01' : undefined} required={k === 'name' || k === 'price' || k === 'stock'} />)}
      <label>GST rate <select name="gst" defaultValue={edit.gst ?? 18}>{[0, 5, 18, 40].map(r => <option key={r} value={r}>{r}%</option>)}</select></label>
      <label>Product photo <input type="file" accept="image/*" onChange={pick} /></label>
      <input placeholder="Or paste a direct image link" value={image.startsWith('data:') ? '' : image} onChange={e => setImage(clean(e.target.value))} />
      {image && <img key={image} className="preview" src={image} alt="Preview" referrerPolicy="no-referrer" onLoad={() => setErr('')} onError={() => setErr('That link is not an image. Choose a photo from your computer instead.')} />}
      <label>More photos (up to 4) <input type="file" accept="image/*" multiple disabled={busy || photos.length >= 4} onChange={addPhotos} /></label>
      {photos.length > 0 && <div className="media">{photos.map(id => <span key={id}><img src={'/api/media/' + id} alt="Product" /><button type="button" className="link" onClick={() => setPhotos(p => p.filter(i => i !== id))}>Remove</button></span>)}</div>}
      {err && <p className="msg" role="alert">{err}</p>}
      <button disabled={busy}>{busy ? 'Uploading photos…' : 'Save product'}</button>
    </form>
    {products.map(p => <div className="row" key={p._id}><span>{p.name}</span><span>{money(p.price)} · stock {p.stock}</span>
      <button className="link" onClick={() => { setEdit(p); setImage(p.image || ''); setPhotos(p.photos || []); }}>Edit</button>
      <button className="link" onClick={() => window.confirm(`Delete ${p.name}? This also removes its reviews.`) && run(async () => { await api('/products/' + p._id, undefined, 'DELETE'); refresh(); })}>Delete</button></div>)}
    <h3>Orders</h3>
    {orders.map(o => <div className="row" key={o._id}><span>{o.user?.email}: {o.items.map(i => `${i.name} × ${i.qty}`).join(', ')}<br />{o.address}{o.ret?.state && <span className="notice">{o.ret.type}: {o.ret.state}. Reason: {o.ret.reason}{o.ret.type === 'return' && o.ret.state === 'completed' && !o.paymentId && '. Pay the customer their refund yourself (Cash on Delivery).'}</span>}
      {o.ret?.state === 'requested' && <><button className="link" onClick={() => act(o, 'approve')}>Approve</button> <button className="link" onClick={() => act(o, 'reject')}>Reject</button></>}
      {o.ret?.state === 'approved' && <button className="link" onClick={() => act(o, 'complete')}>{o.ret.type === 'return' ? 'Items received, refund' : 'Send replacement'}</button>}</span><span>{money(o.total)}</span>
      {['pending', 'cancelled', 'delivered'].includes(o.status) ? <span>{o.status}</span> : <select value={o.status} onChange={e => run(async () => { try { await api('/admin/orders/' + o._id, { status: e.target.value }, 'PUT'); } finally { load(); } })}>
        <option disabled value={o.status}>{o.status}</option>{o.status !== 'shipped' && <option>shipped</option>}<option>delivered</option></select>}</div>)}
  </section>;
}
