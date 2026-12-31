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

- **Frontend:** HTML, CSS, JavaScript
- **Backend:** Node.js, Express
- **Database:** MongoDB Atlas with Mongoose
- **Login:** express-session, bcryptjs
- **Maps:** Leaflet with Google map tiles

## Getting started

### You need
- Node.js 22 or newer
- Git
- A MongoDB Atlas cluster, with your IP address added under Network Access

### Setup

The backend is on the `dev` branch.

```bash
git clone https://github.com/UjjalBal-2005/LastMileDelivery.git
cd LastMileDelivery
git switch dev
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

Start the server:

```bash
node --env-file=.env server.js
```

Then open <http://localhost:3000/login.html>.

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
├── login.*, admin.*, customer.*, driver.*   Web pages
├── index.html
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

- The backend runs locally and is not deployed, so login is not checked on the hosted website
- Some figures and records on the admin page, including its map, are sample data
- Pickup and drop map positions are approximate and based on known area names
- The driver's "In service / Out of service" switch is not saved to the database
- Payments, delivery OTP and document uploads are not implemented
- Driver payout is not calculated

## Team

- **Ujjal Bal:** login, driver management, driver page
- **Adyanshu Aryadeep:** vehicles, orders, tracking, customer page, booking approval
