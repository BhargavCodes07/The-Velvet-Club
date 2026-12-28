# The Velvet Club (MERN store)

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env` and fill it in.
3. `npm run build && npm start`, then open http://localhost:5000

## Go live
1. **Database:** create a free cluster at MongoDB Atlas, add a database user, allow access from `0.0.0.0/0`, copy the connection string.
2. **Payments:** create a Razorpay account, switch to Test Mode, generate API keys.
3. **Code:** push this folder to a new GitHub repository (never commit `.env`).
4. **Hosting:** on Render choose New > Blueprint, select the repo, enter the variables. Your site gets an `onrender.com` address.
5. Sign in with ADMIN_EMAIL / ADMIN_PASSWORD and add products from Admin.

Test a payment with the test details in Razorpay's documentation. Real payments need Razorpay KYC and live keys.

## Before real customers
Add a Razorpay webhook (a payment is only recorded if the buyer's browser returns), rate limiting on sign-in, and policy pages.
