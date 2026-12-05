import { z } from 'zod';
import { NAMES } from './localities.js';

export const HABITS = {
  sleep: ['early', 'late', 'flexible'],
  cleanliness: ['relaxed', 'tidy', 'spotless'],
  guests: ['rarely', 'sometimes', 'often'],
  smoking: ['no', 'outside', 'yes'],
  pets: ['fine', 'none'],
  kitchen: ['vegetarian', 'mixed', 'either'],
};

// Phone numbers, emails, links and messaging handles stay out of public text.
const CONTACT = /([\w.+-]+@[\w-]+(\.[\w-]+)*)|((\d[\s().-]*){10,})|(https?:\/\/|www\.|wa\.me|t\.me)/i;
export const hasContact = (s) => CONTACT.test(s);

const text = (min, max) => z.string().trim().min(min, `Write at least ${min} characters`).max(max, `Keep it under ${max} characters`);
const publicText = (min, max) => text(min, max).refine((s) => !hasContact(s), 'Remove phone numbers, emails and links. Share those in chat after you connect.');
const locality = z.enum(NAMES, { message: 'Choose a locality from the list' });
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date').refine((s) => !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s), 'Choose a real date');
const habits = z.object(Object.fromEntries(Object.entries(HABITS).map(([k, v]) => [k, z.enum(v)]))).partial().strict();
const money = (min, max) => z.coerce.number().int().min(min, `Enter at least ${min}`).max(max, `Enter at most ${max}`);

export const signup = z.object({
  name: publicText(2, 40),
  email: z.string().trim().toLowerCase().email('Enter a valid email').max(120),
  password: z.string().min(10, 'Use at least 10 characters').max(128),
  adult: z.literal(true, { message: 'You must be 18 or older' }),
}).strict();
export const login = z.object({ email: z.string().trim().toLowerCase().max(120), password: z.string().max(128) }).strict();

export const profile = z.object({
  name: publicText(2, 40),
  bio: publicText(0, 500),
  occupation: publicText(0, 60),
  gender: z.enum(['', 'woman', 'man', 'nonbinary']),
  area: z.union([locality, z.literal('')]),
  budget: z.union([z.literal(0), money(1000, 200000)]),
  moveIn: z.union([date, z.literal('')]),
  habits,
  discoverable: z.boolean(),
}).strict().refine((p) => !p.discoverable || (p.area && p.budget && p.moveIn), { path: ['discoverable'], message: 'Add area, budget and move-in date before appearing in search' });

export const listing = z.object({
  title: publicText(8, 80),
  description: publicText(30, 1200),
  area: locality,
  roomType: z.enum(['private', 'shared', 'flat']),
  rent: money(1000, 200000),
  deposit: money(0, 1000000),
  moveIn: date,
  furnishing: z.enum(['furnished', 'semi', 'unfurnished']),
  household: z.enum(['anyone', 'women', 'men']),
  flatmates: money(0, 10),
  habits,
}).strict();

export const interest = z.object({ listingId: z.number().int().positive(), seekerId: z.number().int().positive().optional(), note: publicText(10, 400) }).strict();
export const decision = z.object({ status: z.enum(['accepted', 'declined', 'withdrawn']) }).strict();
export const message = z.object({ body: text(1, 1000) }).strict();
export const report = z.object({
  targetType: z.enum(['listing', 'user']), targetId: z.number().int().positive(),
  reason: z.enum(['scam', 'fake', 'harassment', 'discrimination', 'other']), details: text(0, 500),
}).strict();
export const passwordChange = z.object({ current: z.string().max(128), next: z.string().min(10, 'Use at least 10 characters').max(128) }).strict();
export const confirmPassword = z.object({ password: z.string().max(128) }).strict();
