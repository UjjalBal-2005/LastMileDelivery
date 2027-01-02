# 🚚 LastMileDelivery

**Sending a parcel should be easy.** LastMileDelivery lets customers create a delivery order with one short form: enter the pickup, drop, parcel and receiver details, and confirm. The team takes it from there, and the customer simply follows its status.

Behind the scenes, **admins** approve bookings and manage drivers and vehicles, while **drivers** accept and complete deliveries.

## Features

| Role | What they can do |
|---|---|
| **Admin** | Onboard and de-board drivers, register and remove vehicles, allot, release or deactivate vehicles, approve or decline bookings |
| **Customer** | Book a delivery, see its status and assigned driver, follow it on a map |
| **Driver** | Go available or offline, accept or decline requests, share location, mark deliveries as delivered |

Passwords are stored hashed, and the backend checks the user's role before admin, driver or customer actions.

## Delivery flow

```
Customer books → Admin approves → Driver accepts → Driver delivers → Customer sees "Delivered"
```

## Tech stack

- **Frontend:** React, Vite, CSS
- **Backend:** Node.js, Express
- **Database:** MongoDB Atlas with Mongoose
- **Login:** express-session, bcryptjs
- **Maps:** Google Maps JavaScript API when configured; OpenStreetMap fallback

## Getting started

### You need
- Node.js 22 or newer
- Git
- A MongoDB Atlas cluster, with your IP address added under Network Access

### Setup

```bash
git clone https://github.com/UjjalBal-2005/LastMileDelivery.git
cd LastMileDelivery
npm install
cd backend
npm install
```

Create a file named `.env` inside `backend`:

```
MONGO_URI=your-mongodb-connection-string
SESSION_SECRET=any-long-random-text
```

Add the demo accounts (only needed once for a new database):

```bash
node --env-file=.env seed.js
```

Start the backend:

```bash
node --env-file=.env server.js
```

In a second terminal, start the React development server from the repository root:

```bash
npm run dev
```

Then open the URL printed by Vite (normally <http://localhost:5173/login.html>). API requests are proxied to the backend on port 3000.

Google Maps is optional. To enable it locally, create a root `.env.local` with a Google Maps JavaScript API key:

```
VITE_GOOGLE_MAPS_API_KEY=your-restricted-browser-key
```

Enable the Maps JavaScript API and billing in Google Cloud, then restrict the key to the Maps JavaScript API and your allowed HTTP referrers (including localhost for development). This is a browser key and is visible to site visitors, so protect it with those restrictions and quotas; do not use a server-side secret here. Add the same variable in Vercel's project environment settings for each deployment environment and redeploy. Without a key, the app uses OpenStreetMap.

For a production build, run `npm run build` from the repository root. The backend serves the generated `dist` directory when it exists.

## Demo accounts

For local testing only.

| Role | Login | Password |
|---|---|---|
| Admin | `admin1` | `test123` |
| Customer | `cust@test.com` | `test123` |

Driver accounts are created by the admin. The driver ID (`D-xxxxxx`) appears beside the driver's name.

To try all three roles at once, use separate browsers.

## Project structure

```
LastMileDelivery/
├── login.html, admin.html, customer.html, driver.html
├── src/                  React screens and shared styling
├── *.css                 Role-specific styles and shared brand theme
├── package.json          Vite and React toolchain
├── vite.config.js
├── vercel.json           Routes hosted API requests to Render
└── backend/
    ├── server.js        Starts the app
    ├── auth.js          Login and logout
    ├── guard.js         Role check
    ├── drivers.js       Driver routes
    ├── vehicles.js      Vehicle routes
    ├── orders.js        Booking routes
    ├── offers.js        Driver request routes
    ├── tracking.js      Location routes
    ├── seed.js          Demo accounts
    ├── config/          Database connection
    └── models/          Database models
```

## Current limitations

- Vercel hosts the frontend and rewrites `/api` requests to the Render backend. MongoDB credentials stay on Render; do not add them to Vercel.
- Map positions use area-based approximations when live driver coordinates are unavailable
- Payments, delivery OTP and driver document uploads/review are not implemented
- Driver payout is not calculated

## Team

- **Ujjal Bal:** login, driver management, driver page
- **Adyanshu Aryadeep:** vehicles, orders, tracking, customer page, booking approval
