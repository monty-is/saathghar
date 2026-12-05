import { openDb } from './db.js';
import { hashPassword } from './auth.js';
if (process.env.NODE_ENV === 'production') { console.error('Sample data is blocked in production.'); process.exit(1); }
const db = openDb();
if (db.prepare('SELECT COUNT(*) n FROM users').get().n) { console.log('Database already has data. Delete the data/ folder to reseed.'); process.exit(0); }
const pass = await hashPassword('demo-password-123');
const H = (sleep, cleanliness, guests, smoking, pets, kitchen) => ({ sleep, cleanliness, guests, smoking, pets, kitchen });
const people = [
  ['Asha', 'asha', 'Product designer', 'woman', 'Baner', 16000, '2027-01-01', H('early', 'tidy', 'sometimes', 'no', 'fine', 'either'), 'I cook most evenings and like a calm weeknight.'],
  ['Rohan', 'rohan', 'Software engineer', 'man', 'Kothrud', 12000, '2026-12-20', H('late', 'tidy', 'sometimes', 'no', 'fine', 'mixed'), 'Hybrid job, weekend cricket, happy to split chores.'],
  ['Meera', 'meera', 'Postgraduate student', 'woman', 'SPPU campus area', 9000, '2027-01-05', H('flexible', 'spotless', 'rarely', 'no', 'none', 'vegetarian'), 'Looking for a quiet room close to campus.'],
  ['Kabir', 'kabir', 'Analyst', 'man', 'Viman Nagar', 18000, '2027-02-01', H('early', 'relaxed', 'often', 'outside', 'fine', 'mixed'), 'Friendly, social, and out of the house by eight.'],
];
const ids = people.map(([name, handle, occ, g, area, budget, date, h, bio]) => Number(db.prepare('INSERT INTO users(email,pass,name,occupation,gender,area,budget,move_in,habits,bio,discoverable,sample) VALUES (?,?,?,?,?,?,?,?,?,?,1,1)')
  .run(`${handle}@example.com`, pass, name, occ, g, area, budget, date, JSON.stringify(h), bio).lastInsertRowid));
const L = [
  [0, 'Sunny room in a quiet Baner 2BHK', 'Baner', 'private', 14500, 29000, '2027-01-01', 'furnished', 'women', 1, H('early','tidy','sometimes','no','fine','either'), 'East-facing room with a wardrobe and study desk. We share the cook and take turns with groceries.'],
  [1, 'Private room near Kothrud metro side', 'Kothrud', 'private', 11000, 22000, '2026-12-20', 'semi', 'anyone', 2, H('late','tidy','sometimes','no','fine','mixed'), 'Three-bedroom flat with a big balcony. Wi-Fi and a washing machine are already set up.'],
  [2, 'Shared room for a student near campus', 'SPPU campus area', 'shared', 7000, 10000, '2027-01-05', 'furnished', 'women', 2, H('flexible','spotless','rarely','no','none','vegetarian'), 'Calm study-friendly home. Twin sharing with separate cupboards and a fixed cleaning rota.'],
  [3, 'Whole 1BHK handover in Viman Nagar', 'Viman Nagar', 'flat', 21000, 60000, '2027-02-01', 'semi', 'anyone', 0, H('early','relaxed','often','outside','fine','mixed'), 'Moving cities, so the full flat is available. Good light, covered parking and a small terrace.'],
  [1, 'Room with a work desk in Aundh', 'Aundh', 'private', 13000, 26000, '2027-01-10', 'furnished', 'anyone', 1, H('flexible','tidy','rarely','no','none','either'), 'Made for hybrid work: a proper chair, backup power for the router and a quiet lane outside.'],
  [3, 'Friendly flat share close to Hinjawadi', 'Wakad', 'private', 9500, 19000, '2026-12-15', 'unfurnished', 'men', 2, H('late','relaxed','often','outside','fine','mixed'), 'Easy-going household of working people. Short commute to the IT park and shared dinners on Sundays.'],
];
L.forEach(([o, title, area, type, rent, dep, date, furn, hh, n, h, desc], i) => db.prepare('INSERT INTO listings(owner_id,title,area,room_type,rent,deposit,move_in,furnishing,household,flatmates,habits,description,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
  .run(ids[o], title, area, type, rent, dep, date, furn, hh, n, JSON.stringify(h), desc, Date.now() - i * 3600e3));
console.log('Sample data added. Log in as asha@example.com or rohan@example.com with: demo-password-123');
