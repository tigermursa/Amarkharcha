// lib/auth.ts
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { nextCookies } from "better-auth/next-js";
import clientPromise from "./mongodb";

export const auth = betterAuth({
  database: mongodbAdapter((await clientPromise).db(), {
    client: await clientPromise,
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
  },
  // Brute-force / credential-stuffing protection. "database" storage keeps
  // counters in MongoDB, so limits are shared across serverless instances
  // (the default in-memory store is per-instance only).
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 5 },
    },
  },
  // Explicit cookie hardening (Better Auth already defaults to HttpOnly;
  // Secure is tied to production HTTPS).
  advanced: {
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  },
  // Explicit trusted origins for CSRF/origin checks (same-origin by
  // default; env URLs only — never wildcard with credentials).
  trustedOrigins: [
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
  ].filter((v): v is string => Boolean(v)),
  session: {
    expiresIn: 60 * 60 * 24 * 7, // ৭ দিন
    updateAge: 60 * 60 * 24, // ১ দিন পর পর রিফ্রেশ
  },
  user: {
    additionalFields: {
      // ভবিষ্যতে ইউজারের জন্য অতিরিক্ত ফিল্ড দরকার হলে এখানে যোগ করবেন
    },
  },
  plugins: [nextCookies()],
});
