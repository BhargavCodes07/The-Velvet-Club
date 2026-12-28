import React, { useState } from 'react';
import { api } from './main.jsx';

export const policies = {
  shipping: { title: 'Shipping', text: ['Delivery is free on orders of ₹499 or more, and ₹40 on smaller orders.', 'The delivery date shown is an estimate, usually 5 days from the order date.', 'You can follow the status of each order under Your orders.'] },
  returns: { title: 'Returns and refunds', text: ['An order can be cancelled any time before it is shipped.', 'After delivery you have 7 days to ask for a return or a replacement, from Your orders. A request covers the whole order.', 'Refunds for online payments go back to the original payment method once the returned items are received. For Cash on Delivery orders, the store arranges the refund with you.'] },
  privacy: { title: 'Privacy', text: ['We store your name, email, a scrambled (hashed) form of your password, delivery addresses, orders, and any reviews, photos or videos you post.', 'Your reviews, the name on them and their photos or videos are visible to everyone.', 'Online payments are handled by Razorpay. This site does not receive or store your card or bank details.', 'Your cart, wishlist and sign-in are saved in your own browser.'] },
  terms: { title: 'Terms of use', text: ['Prices are in Indian rupees and include GST.', 'Orders depend on stock being available. If an item sells out while you pay, the payment is refunded.', 'Post only reviews, photos and videos that are your own and suitable for everyone. The store may remove any of them.'] }
};

export const Policy = ({ name }) => <section className="narrow"><h2>{policies[name].title}</h2>{policies[name].text.map(t => <p key={t}>{t}</p>)}</section>;

export function Password({ session }) {
  const [note, setNote] = useState('');
  async function change(e) {
    e.preventDefault();
    const form = e.target;
    try { await api('/password', Object.fromEntries(new FormData(form)), 'PUT'); form.reset(); setNote('Password changed.'); }
    catch (x) { setNote(x.message); }
  }
  if (session.user.role === 'admin') return <p className="narrow">You are signed in as admin. To change this password, edit ADMIN_PASSWORD in your environment settings and restart the app.</p>;
  return <form className="narrow" onSubmit={change}><h2>Change password</h2>
    <input name="current" type="password" placeholder="Current password" required />
    <input name="next" type="password" placeholder="New password (8 or more characters)" minLength="8" required />
    {note && <p className="msg" role="alert">{note}</p>}
    <button>Change password</button></form>;
}
