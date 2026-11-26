import 'dotenv/config';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import Counter, { nextRequestCode } from './models/Counter.js';
import Notification from './models/Notification.js';
import RepairRequest from './models/RepairRequest.js';
import Review from './models/Review.js';
import Technician from './models/Technician.js';
import User from './models/User.js';

// Demo data around Chennai. Change coordinates for your city.
const AREAS = {
  'Anna Nagar': [13.085, 80.21],
  'T. Nagar': [13.0418, 80.2341],
  Velachery: [12.9815, 80.218],
  Adyar: [13.0012, 80.2565],
  Mylapore: [13.0368, 80.2676],
  Tambaram: [12.9249, 80.1],
  Porur: [13.0382, 80.1565],
  Guindy: [13.0067, 80.2206],
  Sholinganallur: [12.901, 80.2279],
  Kodambakkam: [13.0524, 80.2253],
  Chromepet: [12.9516, 80.1462],
};
const WEEKDAYS = [1, 2, 3, 4, 5, 6];
const ALL_WEEK = [0, 1, 2, 3, 4, 5, 6];
const day = 864e5;

const TECHS = [
  { name: 'Ramesh Kumar', email: 'ramesh', area: 'Anna Nagar', services: ['ac', 'refrigerator'], experience: 12, visitFee: 199, hourlyRate: 400,
    bio: 'Split and window AC specialist. Gas refill, PCB repair and annual servicing. Carries common spare parts.', status: 'available',
    schedule: { days: WEEKDAYS, start: 9, end: 19 }, verification: { id: true, background: true, certified: true },
    stats: { completedJobs: 412, cancelledJobs: 6, requestsReceived: 520, responses: 505, avgSec: 95 }, rating: [4.8, 186] },
  { name: 'Selvi Plumbing Works', email: 'selvi', area: 'T. Nagar', services: ['plumber'], experience: 9, visitFee: 149, hourlyRate: 350,
    bio: 'Leak fixing, tap and pipe replacement, bathroom fittings, motor and tank connections. Same-day emergency visits.', status: 'available',
    schedule: { days: ALL_WEEK, start: 7, end: 21 }, verification: { id: true, background: true, certified: false },
    stats: { completedJobs: 288, cancelledJobs: 9, requestsReceived: 360, responses: 340, avgSec: 160 }, rating: [4.6, 132] },
  { name: 'Vijay Electricals', email: 'vijay', area: 'Velachery', services: ['electrician'], experience: 15, visitFee: 149, hourlyRate: 350,
    bio: 'Licensed electrician. Wiring, MCB/DB, inverter and UPS installation, fans and lights, short circuit fixing.', status: 'busy',
    schedule: { days: WEEKDAYS, start: 8, end: 20 }, verification: { id: true, background: true, certified: true },
    stats: { completedJobs: 530, cancelledJobs: 4, requestsReceived: 610, responses: 600, avgSec: 70 }, rating: [4.9, 241] },
  { name: 'Karthik Electric Services', email: 'karthik', area: 'T. Nagar', services: ['electrician'], experience: 6, visitFee: 99, hourlyRate: 300,
    bio: 'Switches, sockets, fans, lights, doorbells and inverter connections. Quick response in T. Nagar and nearby.', status: 'available',
    schedule: { days: ALL_WEEK, start: 8, end: 22 }, verification: { id: true, background: false, certified: true },
    stats: { completedJobs: 140, cancelledJobs: 7, requestsReceived: 210, responses: 180, avgSec: 240 }, rating: [4.4, 61] },
  { name: 'QuickFix Mobiles', email: 'quickfix', area: 'T. Nagar', services: ['mobile'], experience: 6, visitFee: 0, hourlyRate: 300,
    bio: 'Screen and battery replacement, charging port and water damage. Doorstep pickup available.', status: 'available',
    schedule: { days: WEEKDAYS, start: 10, end: 21 }, verification: { id: true, background: false, certified: false },
    stats: { completedJobs: 690, cancelledJobs: 30, requestsReceived: 900, responses: 780, avgSec: 420 }, rating: [4.4, 310] },
  { name: 'Murugan Carpentry', email: 'murugan', area: 'Mylapore', services: ['carpenter'], experience: 20, visitFee: 199, hourlyRate: 450,
    bio: 'Furniture repair, door and window fixing, locks, modular kitchen hinges and custom shelves.', status: 'offline',
    schedule: { days: [1, 2, 3, 4, 5], start: 9, end: 18 }, verification: { id: true, background: true, certified: false },
    stats: { completedJobs: 360, cancelledJobs: 8, requestsReceived: 420, responses: 380, avgSec: 900 }, rating: [4.7, 98] },
  { name: 'CoolCare AC Services', email: 'coolcare', area: 'Sholinganallur', services: ['ac'], experience: 7, visitFee: 249, hourlyRate: 450,
    bio: 'AC installation, uninstallation, deep cleaning with jet pump and gas top-up for all brands.', status: 'available',
    schedule: { days: ALL_WEEK, start: 8, end: 20 }, verification: { id: true, background: false, certified: true },
    stats: { completedJobs: 205, cancelledJobs: 22, requestsReceived: 330, responses: 250, avgSec: 600 }, rating: [4.2, 87] },
  { name: 'Pure Water RO Care', email: 'purewater', area: 'Adyar', services: ['ro'], experience: 8, visitFee: 199, hourlyRate: 300,
    bio: 'RO filter change, membrane replacement, TDS adjustment and installation for all brands.', status: 'available',
    schedule: { days: WEEKDAYS, start: 9, end: 19 }, verification: { id: true, background: true, certified: true },
    stats: { completedJobs: 175, cancelledJobs: 3, requestsReceived: 200, responses: 196, avgSec: 110 }, rating: [4.7, 64] },
  { name: 'Senthil Appliance Repair', email: 'senthil', area: 'Kodambakkam', services: ['washing_machine', 'refrigerator'], experience: 11, visitFee: 199, hourlyRate: 350,
    bio: 'Washing machine, refrigerator and microwave repairs. Front-load specialist.', status: 'available',
    schedule: { days: WEEKDAYS, start: 9, end: 19 }, verification: { id: true, background: true, certified: false },
    stats: { completedJobs: 298, cancelledJobs: 10, requestsReceived: 360, responses: 330, avgSec: 300 }, rating: [4.5, 120] },
  { name: 'Ravi Plumbing & Sanitary', email: 'ravi', area: 'Anna Nagar', services: ['plumber'], experience: 14, visitFee: 149, hourlyRate: 400,
    bio: 'Bathroom renovation, concealed leak detection, water heater installation and drainage blocks.', status: 'available',
    schedule: { days: WEEKDAYS, start: 8, end: 19 }, verification: { id: true, background: true, certified: true },
    stats: { completedJobs: 340, cancelledJobs: 5, requestsReceived: 400, responses: 390, avgSec: 130 }, rating: [4.7, 150] },
  { name: 'TechDoc Laptop Clinic', email: 'techdoc', area: 'Guindy', services: ['laptop', 'mobile'], experience: 9, visitFee: 0, hourlyRate: 400,
    bio: 'Chip-level laptop and MacBook repair, motherboard, data recovery and OS installation.', status: 'available',
    schedule: { days: WEEKDAYS, start: 10, end: 20 }, verification: { id: true, background: true, certified: true },
    stats: { completedJobs: 455, cancelledJobs: 9, requestsReceived: 520, responses: 500, avgSec: 150 }, rating: [4.6, 205] },
  { name: 'Bright Spark Electric', email: 'brightspark', area: 'Tambaram', services: ['electrician'], experience: 4, visitFee: 99, hourlyRate: 250,
    bio: 'Affordable electrical repairs: switches, sockets, fans and lights.', status: 'available',
    schedule: { days: ALL_WEEK, start: 8, end: 21 }, verification: { id: true, background: false, certified: false },
    stats: { completedJobs: 64, cancelledJobs: 9, requestsReceived: 120, responses: 85, avgSec: 1200 }, rating: [4.1, 23] },
  { name: 'Anand Home Appliances', email: 'anand', area: 'Porur', services: ['washing_machine', 'refrigerator', 'ro'], experience: 10, visitFee: 149, hourlyRate: 350,
    bio: 'All major washing machine, fridge and RO brands. Genuine spare parts with warranty.', status: 'busy',
    schedule: { days: WEEKDAYS, start: 9, end: 20 }, verification: { id: true, background: true, certified: false },
    stats: { completedJobs: 260, cancelledJobs: 11, requestsReceived: 330, responses: 300, avgSec: 280 }, rating: [4.5, 110] },
  { name: 'New Star Carpenters', email: 'newstar', area: 'Chromepet', services: ['carpenter'], experience: 3, visitFee: 99, hourlyRate: 300,
    bio: 'Furniture assembly, door alignment and minor repairs.', status: 'available',
    schedule: { days: ALL_WEEK, start: 9, end: 20 }, verification: { id: false, background: false, certified: false },
    stats: { completedJobs: 6, cancelledJobs: 1, requestsReceived: 9, responses: 7, avgSec: 1500 }, rating: [4.0, 3] },
];

const REVIEW_TEXTS = [
  [5, 'Came quickly, found the problem and fixed it the same day. Charged exactly what was quoted.', ['On time', 'Fair price']],
  [5, 'Very professional and explained everything clearly.', ['Explained the problem', 'Quality work']],
  [4, 'Good work. Was a little late but informed me in advance.', ['Quality work', 'Polite']],
  [5, 'Neat work and cleaned up afterwards.', ['Clean work', 'Polite']],
  [4, 'Solved the issue, slightly expensive for parts.', ['Quality work']],
];

const jitter = () => (Math.random() - 0.5) * 0.012;

export async function seedDemo({ reset = false } = {}) {
  if (reset) {
    await Promise.all([User, Technician, RepairRequest, Review, Notification, Counter].map((M) => M.deleteMany({})));
  }
  const hash = await bcrypt.hash('demo123', 10);

  await User.create({ name: 'Admin', email: 'admin@repairpulse.dev', phone: '90000 00000', role: 'admin', passwordHash: await bcrypt.hash('admin123', 10) });
  const [priya, arun] = await User.insertMany([
    { name: 'Priya Sharma', email: 'priya@repairpulse.dev', phone: '98765 43210', role: 'customer', passwordHash: hash },
    { name: 'Arun Mehta', email: 'arun@repairpulse.dev', phone: '98765 12345', role: 'customer', passwordHash: hash },
  ]);

  const techs = [];
  for (const [i, t] of TECHS.entries()) {
    const user = await User.create({
      name: t.name, email: `${t.email}@repairpulse.dev`, phone: `98${String(40000000 + i * 1234567).slice(0, 8)}`, role: 'technician', passwordHash: hash,
    });
    const [lat, lng] = AREAS[t.area];
    techs.push(
      await Technician.create({
        user: user._id, services: t.services, experience: t.experience, bio: t.bio, languages: ['Tamil', 'English'],
        visitFee: t.visitFee, hourlyRate: t.hourlyRate, status: t.status, statusUpdatedAt: new Date(Date.now() - (i + 1) * 7 * 60e3),
        location: { type: 'Point', coordinates: [lng + jitter(), lat + jitter()] }, areaName: t.area, serviceRadius: 12,
        schedule: t.schedule, verification: t.verification,
        stats: {
          completedJobs: t.stats.completedJobs, cancelledJobs: t.stats.cancelledJobs, requestsReceived: t.stats.requestsReceived,
          responses: t.stats.responses, responseSecondsTotal: t.stats.responses * t.stats.avgSec,
          earnings: t.stats.completedJobs * (t.visitFee + t.hourlyRate),
        },
        ratingSum: Math.round(t.rating[0] * t.rating[1]), ratingCount: t.rating[1], createdAt: new Date(Date.now() - (400 + i * 60) * day),
      })
    );
  }

  // Past completed repairs with reviews (repair service history + reviews on profiles).
  const point = (area) => ({ type: 'Point', coordinates: [AREAS[area][1] + jitter(), AREAS[area][0] + jitter()] });
  const DESCRIPTIONS = {
    ac: 'AC is not cooling, making a noise', refrigerator: 'Fridge not cooling, freezer works', plumber: 'Kitchen sink pipe leaking',
    electrician: 'Fan and two lights stopped working', mobile: 'Phone screen cracked', carpenter: 'Wardrobe door hinge broken',
    ro: 'RO water tastes salty', washing_machine: 'Washing machine not spinning', laptop: 'Laptop not turning on',
  };
  let k = 0;
  for (const [i, t] of techs.entries()) {
    for (let j = 0; j < 3; j++) {
      const customer = (i + j) % 2 ? arun : priya;
      const created = new Date(Date.now() - (3 + i * 2 + j * 9) * day);
      const accepted = new Date(created.getTime() + (2 + j) * 60e3);
      const done = new Date(accepted.getTime() + 95 * 60e3);
      const amount = t.visitFee + t.hourlyRate + j * 150;
      const category = t.services[j % t.services.length];
      const r = await RepairRequest.create({
        code: await nextRequestCode(), customer: customer._id, technician: t._id, mode: 'broadcast', candidates: [t._id],
        category, description: DESCRIPTIONS[category], location: point(t.areaName), address: `${12 + j} Main Road, ${t.areaName}`,
        contactPhone: customer.phone, urgency: 'normal', preferredType: 'now', scheduledAt: created, status: 'completed',
        acceptedAt: accepted, completedAt: done, amount, reviewed: !(customer === priya && i === 8 && j === 0),
        timeline: [
          { status: 'submitted', by: 'customer', at: created, note: 'Sent to nearby technicians' },
          { status: 'accepted', by: 'technician', at: accepted, note: 'Technician confirmed the service' },
          { status: 'on_the_way', by: 'technician', at: new Date(accepted.getTime() + 5 * 60e3), note: 'On the way' },
          { status: 'in_progress', by: 'technician', at: new Date(accepted.getTime() + 30 * 60e3), note: 'Repair started' },
          { status: 'completed', by: 'technician', at: done, note: `Amount: ₹${amount}` },
        ],
        createdAt: created,
      });
      if (r.reviewed) {
        const [rating, review, tags] = REVIEW_TEXTS[k++ % REVIEW_TEXTS.length];
        await Review.create({ customer: customer._id, technician: t._id, repairRequest: r._id, rating, review, tags, createdAt: done });
      }
    }
  }

  console.log(
    '[seed] demo data created.\n' +
      '  Customer:   priya@repairpulse.dev / demo123\n' +
      '  Technician: selvi@repairpulse.dev / demo123 (plumber, T. Nagar) – also ramesh, vijay, karthik, …\n' +
      '  Admin:      admin@repairpulse.dev / admin123'
  );
}

// `npm run seed` – wipes and reseeds (stop the dev server first when using the embedded DB).
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { connectDb, disconnectDb } = await import('./db.js');
  await connectDb();
  await seedDemo({ reset: true });
  await disconnectDb();
}
