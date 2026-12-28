import React, { useEffect, useState } from 'react';
import { api, money } from './main.jsx';

export async function upload(file) {
  let body = file;
  if (file.type.startsWith('image/')) {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: bmp.width * s, height: bmp.height * s });
    const x = c.getContext('2d');
    x.fillStyle = '#F2EDE4'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(bmp, 0, 0, c.width, c.height);
    body = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.8));
  } else if (!['video/mp4', 'video/webm'].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error('Videos must be MP4 or WebM, under 5 MB');
  const r = await fetch('/api/media', { method: 'POST', body, headers: { 'Content-Type': body.type, Authorization: `Bearer ${JSON.parse(localStorage.getItem('session'))?.token}` } });
  if (!r.ok) throw new Error('Upload failed. Sign in again or use a smaller file.');
  return (await r.json()).id;
}
const Media = ({ m }) => m.type.startsWith('video') ? <video src={'/api/media/' + m.id} controls preload="metadata" /> : <a href={'/api/media/' + m.id} target="_blank" rel="noreferrer"><img src={'/api/media/' + m.id} alt="From a customer" loading="lazy" /></a>;
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);

export default function ProductPage({ item, session, refresh, actions, pic, toast }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [mine, setMine] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [shot, setShot] = useState('');
  const list = item.reviews || [];
  const average = list.length ? list.reduce((t, r) => t + r.rating, 0) / list.length : 0;
  const check = () => session && api(`/products/${item._id}/my-review`).then(r => setMine(r.id)).catch(() => {});
  useEffect(() => { check(); }, [session]);

  async function submit(e) {
    e.preventDefault();
    const form = e.target, files = [...form.files.files];
    if (!rating) return setErr('Tap a star to rate');
    if (files.length > 4) return setErr('Add up to 4 files');
    setBusy(true); setErr('');
    try {
      const media = [];
      for (const f of files) media.push(await upload(f));
      await api(`/products/${item._id}/review`, { rating, text: form.text.value, media });
      form.reset(); setRating(0); await refresh(); check(); toast('Review saved');
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  async function remove(id) {
    try { await api(`/products/${item._id}/reviews/${id}`, undefined, 'DELETE'); setMine(null); await refresh(); toast('Review removed'); }
    catch (x) { setErr(x.message); }
  }
  const about = (item.description || '').split(/[.\n]+/).map(t => t.trim()).filter(Boolean);

  return <>
    <p className="crumbs"><a href="#shop">Home</a> › {item.category || 'Products'} › {item.name}</p>
    <section className="product pdp">
      <div className="gallery">
        {shot ? <div className="pic"><img src={'/api/media/' + shot} alt={item.name} /></div> : pic}
        {item.photos?.length > 0 && <div className="shots">{['', ...item.photos].map((id, i) => <button type="button" key={id || 'main'} className={shot === id ? 'on' : ''} aria-label={'Photo ' + (i + 1)} aria-pressed={shot === id} onClick={() => setShot(id)}>
          {id || item.image ? <img src={id ? '/api/media/' + id : item.image} alt="" referrerPolicy="no-referrer" /> : 'Main'}</button>)}</div>}
      </div>
      <div>
        <h2>{item.name}</h2>
        <a className="stars" href={'#item-' + item._id} onClick={e => { e.preventDefault(); document.getElementById('reviews').scrollIntoView(); }}>{list.length ? `${stars(Math.round(average))} ${average.toFixed(1)} · ${list.length} reviews` : 'No ratings yet'}</a>
        <p className="price">{money(item.price)}</p><small>Price includes GST</small>
        {about.length > 0 && <><h3>About this item</h3><ul>{about.map((t, i) => <li key={i}>{t}</li>)}</ul></>}
      </div>
      <aside>
        <p className="price">{money(item.price)}</p>
        <p>{item.price >= 499 ? 'Free delivery' : 'Delivery ₹40 on orders under ₹499'}. Estimated in 5 days.</p>
        <p>{item.stock ? (item.stock <= 5 ? `Only ${item.stock} left` : 'In stock') : ''}</p>
        {actions}
        <small>Cash on Delivery or online payment. Cancel any time before shipping. Return or replace within 7 days of delivery.</small>
      </aside>
    </section>
    <section><h2>Product details</h2>
      <table><tbody>{[['Product', item.name], ['Category', item.category || 'General'], ['GST rate', (item.gst ?? 18) + '%'], ['Availability', item.stock ? 'In stock' : 'Out of stock']].map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
    </section>
    {list.some(r => r.media?.length) && <section><h2>Customer photos and videos</h2><div className="media">{list.flatMap(r => r.media || []).map(m => <Media key={m.id} m={m} />)}</div></section>}
    <section id="reviews" className="split"><div className="ratings">
      <h2>Customer ratings</h2>
      <p className="stars">{stars(Math.round(average))} {average.toFixed(1)} out of 5</p>
      {[5, 4, 3, 2, 1].map(n => { const share = list.length ? Math.round(100 * list.filter(r => r.rating === n).length / list.length) : 0;
        return <p className="meter" key={n}>{n} ★ <progress max="100" value={share} /> {share}%</p>; })}
      {session ? <form onSubmit={submit}>
        <h3>{mine ? 'Update your review' : 'Write a review'}</h3>
        <div className="picker" onMouseLeave={() => setHover(0)}>{[1, 2, 3, 4, 5].map(n =>
          <button type="button" key={n} aria-label={n + ' stars'} aria-pressed={rating === n} className={n <= (hover || rating) ? 'lit' : ''} style={{ transitionDelay: n * 40 + 'ms' }} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)}>★</button>)}</div>
        <textarea name="text" maxLength="500" placeholder="What did you think?" />
        <label>Photos or videos (up to 4)<input name="files" type="file" multiple accept="image/*,video/mp4,video/webm" /></label>
        {err && <p className="msg" role="alert">{err}</p>}
        <button disabled={busy}>{busy ? 'Uploading…' : 'Submit review'}</button>
      </form> : <p><a href="#account">Sign in</a> to review a delivered order.</p>}
    </div>
    <section>{list.map(r => <div className="order" key={r._id}>
      <b className="stars">{stars(r.rating)}</b> {r.name} <small>Verified purchase</small><p>{r.text}</p>
      <div className="media">{r.media?.map(m => <Media key={m.id} m={m} />)}</div>
      {(r._id === mine || session?.user.role === 'admin') && <button className="link" onClick={() => remove(r._id)}>Remove review</button>}
    </div>)}</section></section>
  </>;
}
