# Nexus Banking

A digital banking demo with a React/Bootstrap frontend and an Express/Mongoose API. It supports simulated transactions only: no payment gateway, bill provider, interest calculation, or real funds are connected.

## Requirements

- Node.js 20 or newer
- A MongoDB Atlas connection string (create and manage your own Atlas cluster)

## Setup

1. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` and a long random `JWT_SECRET`. Keep this file private.
2. From the project root, install dependencies:

   ```sh
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

3. Optionally create an administrator. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters in `backend/.env`, then run:

   ```sh
   npm --prefix backend run admin:create
   ```

   Admin accounts are not created through public registration.

4. Start the frontend and API:

   ```sh
   npm run dev
   ```

   The frontend is at `http://localhost:5173` and the API is at `http://localhost:5000`.

## Application features

- Email/password registration and login, hashed passwords, signed JWT sessions, roles, and account status.
- Unique generated 10-digit account numbers and authenticated customer profiles.
- Simulated deposits require administrator approval before they change a customer's balance; withdrawals, transfers, bill payments, loan disbursements/repayments, savings contributions, and fixed deposits are also simulated.
- Customer account numbers are the 10-digit Nigerian phone number with its leading zero removed.
- MongoDB transactions protect multi-document balance changes. Use MongoDB Atlas or another MongoDB replica set; standalone MongoDB does not support these transactions.
- Admin overview, user/account management, transaction monitoring, loan review, and savings/fixed-deposit monitoring.
- Friend invitations, friend lists, instant simulated transfers to friends, and money requests that move funds only when the recipient accepts payment.

For frontend/API hosting on different origins, set `CLIENT_ORIGIN` in the backend environment and `VITE_API_URL` in the frontend build environment.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `GET/PATCH /api/auth/me`
- `GET /api/accounts/summary`, `GET /api/accounts/recipient/:accountNumber`
- `GET /api/friends`, `POST /api/friends/requests`, `PATCH /api/friends/requests/:id`, `DELETE /api/friends/:friendId`
- `GET/POST /api/friends/money-requests`, `PATCH /api/friends/money-requests/:id`
- `GET /api/transactions`, `POST /api/transactions/{deposit,withdraw,transfer}`
- `GET/POST /api/loans`, `POST /api/loans/:id/repay`
- `GET/POST /api/products/savings`, `POST /api/products/savings/:id/contribute`
- `GET/POST /api/products/fixed-deposits`, `POST /api/products/fixed-deposits/:id/claim`
- `POST /api/products/bills`
- Admin endpoints are under `/api/admin` and require an authenticated `ADMIN` user.

