/**
 * Seeds the catalog (services + default categories) and a demo + admin account.
 * Idempotent: it wipes the catalog and the two demo accounts (and their data)
 * before reinserting. Run with `npm run seed`.
 */
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../src/config/env';
import {
  Budget,
  Category,
  Service,
  Subscription,
  User,
} from '../src/models';
import { type BillingCycle } from '../src/utils/billing';
import { toPaisa } from '../src/utils/money';

const BCRYPT_COST = 12;

/** Midnight UTC, `n` days from now. */
function daysFromNow(n: number): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + n);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/** Midnight UTC, `n` days ago. */
function daysAgo(n: number): Date {
  return daysFromNow(-n);
}

interface SeedService {
  name: string;
  slug: string;
  category: string;
  price: number; // rupees
  cycle: BillingCycle;
  website: string;
  cancellationUrl: string;
  cancellationSteps: string[];
}

const CATEGORIES: Array<{ name: string; color: string; icon: string }> = [
  { name: 'Streaming', color: '#4338CA', icon: 'play' },
  { name: 'Music', color: '#059669', icon: 'music' },
  { name: 'Software', color: '#64748B', icon: 'code' },
  { name: 'Cloud', color: '#0EA5E9', icon: 'cloud' },
  { name: 'Productivity', color: '#14B8A6', icon: 'check-square' },
  { name: 'Utilities', color: '#D97706', icon: 'smartphone' },
  { name: 'Design', color: '#F97316', icon: 'pen-tool' },
  { name: 'Health & Fitness', color: '#8B5CF6', icon: 'activity' },
  { name: 'News & Media', color: '#DB2777', icon: 'newspaper' },
  { name: 'Entertainment', color: '#6366F1', icon: 'clapperboard' },
];

const SERVICES: SeedService[] = [
  { name: 'Netflix', slug: 'netflix', category: 'Streaming', price: 699, cycle: 'monthly', website: 'netflix.com', cancellationUrl: 'https://netflix.com/account', cancellationSteps: ['Go to netflix.com/account', "Select 'Cancel Membership'", 'Confirm to stop billing at period end'] },
  { name: 'Spotify', slug: 'spotify', category: 'Music', price: 450, cycle: 'monthly', website: 'spotify.com', cancellationUrl: 'https://spotify.com/account', cancellationSteps: ['Open your Spotify account page', 'Go to Subscription', 'Select Cancel Premium'] },
  { name: 'YouTube Premium', slug: 'youtube-premium', category: 'Streaming', price: 399, cycle: 'monthly', website: 'youtube.com', cancellationUrl: 'https://youtube.com/paid_memberships', cancellationSteps: ['Open YouTube Paid memberships', 'Select Manage', 'Deactivate'] },
  { name: 'Amazon Prime', slug: 'amazon-prime', category: 'Streaming', price: 1499, cycle: 'yearly', website: 'amazon.com', cancellationUrl: 'https://amazon.com/prime', cancellationSteps: ['Go to Prime membership settings', 'Select End membership'] },
  { name: 'Disney+ Hotstar', slug: 'disney-hotstar', category: 'Streaming', price: 899, cycle: 'yearly', website: 'hotstar.com', cancellationUrl: 'https://hotstar.com/subscribe/manage', cancellationSteps: ['Open Subscriptions', 'Select Cancel'] },
  { name: 'iCloud+', slug: 'icloud-plus', category: 'Cloud', price: 399, cycle: 'monthly', website: 'icloud.com', cancellationUrl: 'https://support.apple.com/icloud', cancellationSteps: ['Open Settings → Apple ID → iCloud', 'Manage Storage', 'Downgrade or cancel'] },
  { name: 'Google One', slug: 'google-one', category: 'Cloud', price: 350, cycle: 'monthly', website: 'one.google.com', cancellationUrl: 'https://one.google.com', cancellationSteps: ['Open Google One', 'Settings → Cancel membership'] },
  { name: 'Dropbox Plus', slug: 'dropbox-plus', category: 'Cloud', price: 1200, cycle: 'monthly', website: 'dropbox.com', cancellationUrl: 'https://dropbox.com/account/plan', cancellationSteps: ['Open Account → Plan', 'Select Cancel plan'] },
  { name: 'Adobe Creative Cloud', slug: 'adobe-cc', category: 'Design', price: 2400, cycle: 'monthly', website: 'adobe.com', cancellationUrl: 'https://account.adobe.com/plans', cancellationSteps: ['Open Adobe account → Plans', 'Manage plan', 'Cancel plan'] },
  { name: 'Figma Professional', slug: 'figma', category: 'Design', price: 1850, cycle: 'monthly', website: 'figma.com', cancellationUrl: 'https://figma.com/settings', cancellationSteps: ['Open Settings → Billing', 'Cancel subscription'] },
  { name: 'Canva Pro', slug: 'canva-pro', category: 'Design', price: 999, cycle: 'monthly', website: 'canva.com', cancellationUrl: 'https://canva.com/settings/billing', cancellationSteps: ['Open Billing & plans', 'Cancel subscription'] },
  { name: 'ChatGPT Plus', slug: 'chatgpt-plus', category: 'Software', price: 2750, cycle: 'monthly', website: 'openai.com', cancellationUrl: 'https://chatgpt.com', cancellationSteps: ['Open Settings → Subscription', 'Manage → Cancel plan'] },
  { name: 'Microsoft 365', slug: 'microsoft-365', category: 'Software', price: 620, cycle: 'monthly', website: 'microsoft.com', cancellationUrl: 'https://account.microsoft.com/services', cancellationSteps: ['Open Services & subscriptions', 'Manage → Cancel'] },
  { name: 'Notion', slug: 'notion', category: 'Productivity', price: 450, cycle: 'monthly', website: 'notion.so', cancellationUrl: 'https://notion.so/my-account', cancellationSteps: ['Open Settings → Plans', 'Downgrade to Free'] },
  { name: 'GitHub Pro', slug: 'github-pro', category: 'Software', price: 820, cycle: 'monthly', website: 'github.com', cancellationUrl: 'https://github.com/settings/billing', cancellationSteps: ['Open Billing and plans', 'Edit → Downgrade'] },
  { name: 'Audible', slug: 'audible', category: 'Entertainment', price: 900, cycle: 'monthly', website: 'audible.com', cancellationUrl: 'https://audible.com/account', cancellationSteps: ['Open Account Details', 'Cancel membership'] },
  { name: 'LinkedIn Premium', slug: 'linkedin-premium', category: 'Productivity', price: 3200, cycle: 'monthly', website: 'linkedin.com', cancellationUrl: 'https://linkedin.com/premium', cancellationSteps: ['Open Premium settings', 'Cancel subscription'] },
  { name: 'Ncell Prepaid Pack', slug: 'ncell', category: 'Utilities', price: 599, cycle: 'monthly', website: 'ncell.com.np', cancellationUrl: 'https://ncell.com.np', cancellationSteps: ['Dial the pack management USSD', 'Deactivate auto-renew'] },
  { name: 'Nepal Telecom Data', slug: 'ntc', category: 'Utilities', price: 500, cycle: 'monthly', website: 'ntc.net.np', cancellationUrl: 'https://ntc.net.np', cancellationSteps: ['Open MyNTC app', 'Manage pack → Turn off renewal'] },
  { name: 'Fitness Club Membership', slug: 'gym', category: 'Health & Fitness', price: 2500, cycle: 'monthly', website: '', cancellationUrl: '', cancellationSteps: ['Visit the front desk', 'Request membership cancellation'] },
];

interface SeedSubscription {
  serviceSlug: string;
  name: string;
  planName?: string;
  amount: number; // rupees
  cycle: BillingCycle;
  category: string;
  nextInDays: number;
  isTrial?: boolean;
  trialInDays?: number;
  paymentMethod?: string;
  priceHistory?: Array<{ amount: number; daysAgo: number }>;
}

const DEMO_SUBSCRIPTIONS: SeedSubscription[] = [
  { serviceSlug: 'netflix', name: 'Netflix', planName: 'Premium', amount: 699, cycle: 'monthly', category: 'Streaming', nextInDays: 3, paymentMethod: 'Visa •••• 4242', priceHistory: [{ amount: 599, daysAgo: 150 }] },
  { serviceSlug: 'spotify', name: 'Spotify Family', planName: 'Family', amount: 450, cycle: 'monthly', category: 'Music', nextInDays: 9, paymentMethod: 'Visa •••• 4242' },
  { serviceSlug: 'adobe-cc', name: 'Adobe Creative Cloud', planName: 'Photography', amount: 2400, cycle: 'monthly', category: 'Design', nextInDays: 14, paymentMethod: 'Mastercard •••• 8899' },
  { serviceSlug: 'icloud-plus', name: 'iCloud+ 200GB', planName: '200GB', amount: 399, cycle: 'monthly', category: 'Cloud', nextInDays: 19, paymentMethod: 'Apple Pay' },
  { serviceSlug: 'chatgpt-plus', name: 'ChatGPT Plus', amount: 2750, cycle: 'monthly', category: 'Software', nextInDays: 22, paymentMethod: 'Visa •••• 4242' },
  { serviceSlug: 'youtube-premium', name: 'YouTube Premium', amount: 399, cycle: 'monthly', category: 'Streaming', nextInDays: 1, isTrial: true, trialInDays: 1, paymentMethod: 'Visa •••• 4242' },
  { serviceSlug: 'notion', name: 'Notion Personal', planName: 'Plus', amount: 5400, cycle: 'yearly', category: 'Productivity', nextInDays: 28, paymentMethod: 'Mastercard •••• 8899' },
  { serviceSlug: 'gym', name: 'Fitness Club Membership', amount: 2500, cycle: 'monthly', category: 'Health & Fitness', nextInDays: 12, paymentMethod: 'Cash' },
  { serviceSlug: 'ncell', name: 'Ncell Data Pack', amount: 599, cycle: 'monthly', category: 'Utilities', nextInDays: 30, paymentMethod: 'eSewa' },
];

async function seed(): Promise<void> {
  console.log('Connecting to MongoDB…');
  await mongoose.connect(env.MONGODB_URI);
  console.log('✓ Connected');

  // ── Reset seeded data (idempotent) ──────────────────────
  const emails = ['demo@trackly.app', 'admin@trackly.app'];
  const existingUsers = await User.find({ email: { $in: emails } }).select('_id');
  const existingIds = existingUsers.map((u) => u._id);
  await Promise.all([
    Service.deleteMany({}),
    Category.deleteMany({ isDefault: true }),
    Subscription.deleteMany({ userId: { $in: existingIds } }),
    Budget.deleteMany({ userId: { $in: existingIds } }),
    User.deleteMany({ email: { $in: emails } }),
  ]);

  // ── Categories ──────────────────────────────────────────
  await Category.insertMany(
    CATEGORIES.map((c) => ({ ...c, userId: null, isDefault: true })),
  );
  console.log(`✓ Seeded ${CATEGORIES.length} default categories`);

  // ── Services ────────────────────────────────────────────
  const services = await Service.insertMany(
    SERVICES.map((s) => ({
      name: s.name,
      slug: s.slug,
      category: s.category,
      website: s.website || undefined,
      defaultPrice: toPaisa(s.price),
      defaultCurrency: 'NPR',
      defaultCycle: s.cycle,
      cancellationUrl: s.cancellationUrl || undefined,
      cancellationSteps: s.cancellationSteps,
      isActive: true,
      usageCount: 0,
    })),
  );
  const serviceBySlug = new Map(services.map((s) => [s.slug, s]));
  console.log(`✓ Seeded ${services.length} catalog services`);

  // ── Users ───────────────────────────────────────────────
  const [demoHash, adminHash] = await Promise.all([
    bcrypt.hash('Password123', BCRYPT_COST),
    bcrypt.hash('Admin12345', BCRYPT_COST),
  ]);

  const demoUser = await User.create({
    name: 'Sundar Pariyar',
    email: 'demo@trackly.app',
    passwordHash: demoHash,
    emailVerified: true,
    role: 'user',
    baseCurrency: 'NPR',
    timezone: 'Asia/Kathmandu',
    lastActiveAt: new Date(),
  });

  await User.create({
    name: 'Trackly Admin',
    email: 'admin@trackly.app',
    passwordHash: adminHash,
    emailVerified: true,
    role: 'superadmin',
    baseCurrency: 'NPR',
    timezone: 'Asia/Kathmandu',
    lastActiveAt: new Date(),
  });
  console.log('✓ Seeded demo user (demo@trackly.app) and admin (admin@trackly.app)');

  // ── Demo subscriptions ──────────────────────────────────
  const usageCounts = new Map<string, number>();
  for (const sub of DEMO_SUBSCRIPTIONS) {
    const service = serviceBySlug.get(sub.serviceSlug);
    await Subscription.create({
      userId: demoUser._id,
      serviceId: service?._id,
      name: sub.name,
      planName: sub.planName,
      amount: toPaisa(sub.amount),
      currency: 'NPR',
      billingCycle: sub.cycle,
      nextBillingDate: daysFromNow(sub.nextInDays),
      startedAt: daysAgo(180),
      category: sub.category,
      paymentMethod: sub.paymentMethod,
      status: 'active',
      isTrial: sub.isTrial ?? false,
      trialEndsAt: sub.trialInDays != null ? daysFromNow(sub.trialInDays) : undefined,
      priceHistory:
        sub.priceHistory?.map((p) => ({ amount: toPaisa(p.amount), changedAt: daysAgo(p.daysAgo) })) ??
        [],
    });
    usageCounts.set(sub.serviceSlug, (usageCounts.get(sub.serviceSlug) ?? 0) + 1);
  }
  console.log(`✓ Seeded ${DEMO_SUBSCRIPTIONS.length} subscriptions for the demo user`);

  // Reflect usage on the catalog.
  await Promise.all(
    [...usageCounts.entries()].map(([slug, count]) =>
      Service.updateOne({ slug }, { $set: { usageCount: count } }),
    ),
  );

  // ── Demo budget ─────────────────────────────────────────
  await Budget.create({
    userId: demoUser._id,
    monthlyLimit: toPaisa(6000),
    currency: 'NPR',
    thresholds: [80, 100],
    categoryBudgets: [
      { category: 'Streaming', limit: toPaisa(1800) },
      { category: 'Software', limit: toPaisa(1500) },
      { category: 'Utilities', limit: toPaisa(1200) },
    ],
  });
  console.log('✓ Seeded demo budget');

  console.log('\nSeed complete.');
  console.log('  Demo login:  demo@trackly.app  / Password123');
  console.log('  Admin login: admin@trackly.app / Admin12345  (role: superadmin)');

  await mongoose.disconnect();
}

seed()
  .then(() => process.exit(0))
  .catch((err: unknown) => {
    console.error('✗ Seed failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
