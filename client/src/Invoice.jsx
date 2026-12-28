import React, { useEffect } from 'react';
import { money } from './main.jsx';
import Logo from './Logo.jsx';

const rs = n => money(Math.round(n * 100) / 100);
const day = d => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
export const invoiceNo = o => `VC-${new Date(o.createdAt).getFullYear()}-${o._id.slice(-8).toUpperCase()}`;

export default function Invoice({ o, onClose }) {
  useEffect(() => {
    const key = e => e.key === 'Escape' && onClose();
    addEventListener('keydown', key);
    document.body.classList.add('invoicing');
    return () => { removeEventListener('keydown', key); document.body.classList.remove('invoicing'); };
  }, []);
  const items = o.items.reduce((t, i) => t + i.price * i.qty, 0);
  const discount = o.discount || 0;
  const delivery = o.total + discount - items;
  // The coupon is shared across items in proportion to their price, so GST is worked out on what was charged
  const gst = o.items.reduce((t, i) => { const paid = i.price * i.qty * (items - discount) / items, r = i.gst ?? 18; return t + paid * r / (100 + r); }, 0);
  const returned = o.ret?.type === 'return' && o.ret.state === 'completed';
  const state = o.status === 'cancelled' ? 'Cancelled' : returned ? 'Returned' : o.payment !== 'cod' ? 'Paid' : o.status === 'delivered' ? 'Paid on delivery' : 'Due on delivery';

  return <div className="overlay" role="dialog" aria-modal="true" aria-label="Invoice">
    <div className="tools"><button onClick={() => window.print()}>Print or save as PDF</button><button className="ghost" onClick={onClose}>Close</button></div>
    <div className="invoice">
      <header className="inv-top">
        <div className="brand"><Logo size={52} /><div><b>The Velvet Club</b><span>Everything, in one club.</span></div></div>
        <div className="inv-title"><h2>Invoice</h2><b>{invoiceNo(o)}</b><span className="stamp">{state}</span></div>
      </header>
      <div className="inv-meta">
        <div><h4>Deliver to</h4><p>{o.address}</p></div>
        <dl>
          <dt>Invoice date</dt><dd>{day(o.createdAt)}</dd>
          <dt>Order ID</dt><dd>{o._id}</dd>
          <dt>Payment</dt><dd>{o.payment === 'cod' ? 'Cash on Delivery' : 'Online (Razorpay)'}</dd>
          {o.paymentId && <><dt>Payment ID</dt><dd>{o.paymentId}</dd></>}
        </dl>
      </div>
      <table>
        <thead><tr><th>#</th><th>Item</th><th>Qty</th><th>Unit price</th><th>GST</th><th>Amount</th></tr></thead>
        <tbody>{o.items.map((i, n) => <tr key={n}><td>{n + 1}</td><td>{i.name}</td><td>{i.qty}</td><td>{money(i.price)}</td><td>{i.gst ?? 18}%</td><td>{money(i.price * i.qty)}</td></tr>)}</tbody>
      </table>
      <div className="inv-sum">
        <p><span>Items</span><span>{money(items)}</span></p>
        {discount > 0 && <p><span>Coupon {o.coupon}</span><span>−{money(discount)}</span></p>}
        <p><span>Delivery</span><span>{delivery > 0 ? money(delivery) : 'Free'}</span></p>
        <p className="grand"><span>Total</span><span>{money(o.total)}</span></p>
        <p className="fine"><span>Includes GST on items</span><span>{rs(gst)}</span></p>
      </div>
      <footer className="inv-foot"><p>Thank you for shopping with us.</p><p>Prices include GST. This is an order receipt, not a GST tax invoice. It is computer generated and needs no signature.</p></footer>
    </div>
  </div>;
}
