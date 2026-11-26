# RepairPulse – Real-Time Local Repair Technician Availability & Service Coordination Platform

MERN stack app that connects customers with nearby repair technicians based on service category, location and
**live availability**, and tracks every repair from request to completion in real time.

**Stack:** React (Vite) · Tailwind CSS · Node.js · Express · MongoDB (Mongoose) · Socket.IO · JWT · Leaflet + OpenStreetMap

---

## Quick start

Requires Node.js 18+.

```bash
npm run setup     # install root, server and client dependencies
npm run dev       # API on :5050 + web app on http://localhost:5173
```

No database setup is needed for development: without `MONGO_URI`, the server starts an **embedded MongoDB**
(downloaded on first run, ~150 MB). The MongoDB binary and the data both live in `server/.data/`.
An empty database is filled with demo data around Chennai.

| Role | Email | Password |
|---|---|---|
| Customer | `priya@repairpulse.dev` (also `arun@…`) | `demo123` |
| Technician | `selvi@repairpulse.dev` (plumber) · `karthik@…` (electrician) · `ramesh@…` (AC) … | `demo123` |
| Admin | `admin@repairpulse.dev` | `admin123` |

**Seeing real-time updates:** the login is kept per browser tab, so log in as a customer in one tab and as a
technician (e.g. Selvi) in another. Send a plumber request from the customer tab and watch it arrive, get accepted
and move through the stages live.

Reset demo data: stop `npm run dev`, then `npm run seed`.

---

## Features

### Customers
- **Nearby technician finder** – service, location (GPS, area or map pin), availability (Available now / online / all),
  search radius, sorting (nearest, fastest arrival, most reliable, top rated, lowest fee); list + live map
- **Technician cards** – specialisation, experience, rating, distance, live status, estimated arrival, usual response time, completed jobs, reliability score
- **Technician profile** – reliability breakdown, verification badges, availability calendar (free slots for 7 days), reviews
- **Repair request** – category, description, optional photo, location, address, Now / Today / Tomorrow / date + time slot, urgency, contact
- **Smart request broadcasting** – one request goes to every eligible available technician nearby; the first to accept gets it
  (atomic, so two technicians can never both get the job). Or send it directly to a chosen technician.
- **Response timer** – "Waiting for technician response · 02:35"; after the timeout (default 3 min) the customer can
  expand the search radius or choose a technician
- **Live tracking** – Submitted → Accepted → On the way → Repair in progress → Completed, with ETA, technician phone and map
- **Reschedule handling** – accept or decline a technician's proposed time
- **Repair service history** and **reviews** (only after a completed repair)

### Technicians
- **Availability toggle** – 🟢 Available / 🟠 Busy / 🔴 Offline, shown to customers instantly. Automatically Busy while on a job and Available again after.
- **Incoming requests** with waiting timer, distance, urgency – **Accept / Propose another time / Decline**
- **Accepted jobs** – customer details (phone and exact address revealed only after accepting), status updates, completion with amount
- **Today's schedule**, **job history**, **earnings summary** (demo), **profile & weekly availability calendar**

### Admin
Overview (users, technicians available now, requests by status/service, average time to accept), technician
verification (ID / background / certified), suspend users, all requests.

### Live notifications
New request · request accepted · rejected · technician on the way · appointment rescheduled · repair in progress ·
completed · cancellation · new review. Shown as toasts and in the bell menu, and as browser notifications when the tab is in the background (if allowed).

### Technician Reliability Score (0–100)
`server/src/services/reliability.js`

| Signal | Points |
|---|---|
| Customer feedback (Bayesian average – few reviews are pulled toward 3.5★) | 30 |
| Completed vs. cancelled-by-technician jobs | 25 |
| Responds to requests (accept / decline / propose vs. received) | 15 |
| Average response time | 15 |
| Verification (ID, background check, certification) | 15 |

Technicians with fewer than 10 jobs or 5 reviews are labelled "New – limited history".

---

## Project structure

```
server/src
  index.js                 Express app, routes, Socket.IO, serves client/dist in production
  config/index.js          categories, response timeout, radius limits
  models/                  User, Technician, RepairRequest, Review, Notification, Counter
  routes/                  auth, technicians, requests, reviews, notifications, admin
  services/reliability.js  reliability score
  services/serialize.js    API shapes (hides contact details until a job is accepted)
  realtime.js              Socket.IO rooms and events
  seed.js                  demo data
client/src
  pages/                   Home, TechnicianProfile, NewRequest, RequestTracking, MyRequests,
                           TechDashboard, TechSetup, Admin, AuthPage
  components/              TechCard, TechMap, LocationPicker, RequestTimeline, ResponseTimer, JobActions, Layout, ui
  context/AuthContext.jsx  auth, Socket.IO connection, notifications, saved location
```

## API

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` · GET `/api/auth/me` | Auth (JWT) |
| GET | `/api/technicians` | Search (`category, lat, lng, radius, availability, sort, q`) |
| GET | `/api/technicians/nearby` | Nearby finder (`lat`, `lng` required) |
| GET / PUT | `/api/technicians/me` | Technician's own profile & schedule |
| PATCH | `/api/technicians/availability` | Available / busy / offline |
| GET | `/api/technicians/:id`, `/api/technicians/:id/reviews` | Profile (+ booked slots), reviews |
| POST | `/api/requests` | Create (multipart, optional `photo`; `technicianId` = direct, otherwise broadcast) |
| GET | `/api/requests/my` · `/incoming` · `/assigned` · `/:id` | Customer requests · technician inbox · technician jobs · detail |
| PATCH | `/api/requests/:id/accept` · `/reject` · `/propose` · `/status` | Technician actions |
| PATCH | `/api/requests/:id/cancel` | Customer or assigned technician |
| PATCH | `/api/requests/:id/proposal` · `/expand` · `/assign` | Customer: answer proposed time, widen radius, choose technician |
| POST | `/api/reviews` | Review a completed repair |
| GET / POST | `/api/notifications`, `/api/notifications/read-all` | Notifications |
| GET / PATCH | `/api/admin/...` | Admin |

**Socket.IO** – server → client: `technician:updated`, `request:new`, `request:accepted`, `request:rejected`,
`request:statusUpdated`, `request:taken`, `notification:new`. Client → server: `request:subscribe` /
`request:unsubscribe` (live tracking room). Actions (accept, status, availability …) go through the REST API,
which then broadcasts the socket events.

---

## Production

1. Create a MongoDB database (e.g. MongoDB Atlas free tier).
2. `cp server/.env.example server/.env` and set `MONGO_URI`, a long random `JWT_SECRET`, and `SEED_DEMO=false`.
3. `npm run build && NODE_ENV=production npm start` – the API serves the built React app on one port (5050).

Photos are stored in `server/uploads/`. On hosts without a persistent disk, switch `server/src/upload.js` to Cloudinary or S3.
Distances and arrival times are straight-line estimates (20 km/h city speed + 10 min preparation).
