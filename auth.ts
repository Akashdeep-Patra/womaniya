import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { db } from '@/lib/db';
import { admins } from '@/db/schema';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { ratelimit } from '@/lib/ratelimit';
import { headers } from 'next/headers';

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email:    { label: 'Email',    type: 'email'    },
        password: { label: 'Password', type: 'password' },
      },
      authorize: async (credentials) => {
        if (ratelimit) {
          const headersList = await headers();
          const ip = headersList.get('x-forwarded-for') ?? '127.0.0.1';
          const { success } = await ratelimit.limit(`login_${ip}`);
          if (!success) throw new Error('Too many requests. Please try again later.');
        }

        if (!credentials?.email || !credentials?.password) return null;

        const email = credentials.email as string;
        const password = credentials.password as string;

        // Root admin emails (both accounts share the same password of record).
        // ADMIN_EMAILS may be a comma-separated list; falls back to ADMIN_EMAIL.
        const rootEmails = (process.env.ADMIN_EMAILS ?? process.env.ADMIN_EMAIL ?? '')
          .split(',')
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean);
        const isRootEmail = (e: string) => rootEmails.includes(e.trim().toLowerCase());

        // 1. Admin rows in the database (bcrypt hash is the password of record).
        // Select explicit columns: `is_root` is not on every environment's
        // admins table, and selecting it made `select()` fail the whole login.
        try {
          const dbAdmins = await db
            .select({
              id:            admins.id,
              email:         admins.email,
              password_hash: admins.password_hash,
            })
            .from(admins)
            .where(eq(admins.email, email))
            .limit(1);
          const adminUser = dbAdmins[0];

          if (adminUser) {
            const isValid = await bcrypt.compare(password, adminUser.password_hash);
            if (isValid) {
              return {
                id:     adminUser.id.toString(),
                email:  adminUser.email,
                name:   'Womaniya Admin',
                isRoot: isRootEmail(adminUser.email),
              };
            }
            // Found in the DB but the password is wrong. If this is a root
            // admin and the supplied password matches the configured admin
            // password, allow login (keeps the env password authoritative for
            // root accounts without a DB write).
            if (isRootEmail(email) && process.env.ADMIN_PASSWORD && password === process.env.ADMIN_PASSWORD) {
              return {
                id:     adminUser.id.toString(),
                email:  adminUser.email,
                name:   'Womaniya Admin',
                isRoot: true,
              };
            }
            // Found in the DB but the password is wrong: do not fall back to env
            return null;
          }
        } catch (error) {
          // Admins table missing/misprovisioned — keep the env admin usable
          console.error('Admin lookup failed, falling back to env credentials:', error);
        }

        // 2. Root admin from environment variables (see SETUP.md)
        const adminPassword = process.env.ADMIN_PASSWORD;

        if (
          isRootEmail(email) &&
          adminPassword &&
          password === adminPassword
        ) {
          return {
            id:     'env-1',
            email:  email,
            name:   'Womaniya Admin',
            isRoot: true,
          };
        }

        return null;
      },
    }),
  ],
  pages: {
    signIn: '/en/admin/login',
  },
  session: {
    strategy: 'jwt',
  },
  callbacks: {
    authorized({ auth: session, request }) {
      const { pathname } = request.nextUrl;

      const isAdminRoute = pathname.includes('/admin');
      const isLoginPage  = pathname.includes('/admin/login') || pathname.includes('/admin/forgot-password') || pathname.includes('/admin/reset-password');

      // All public routes, login, forgot-password, and reset-password are accessible
      if (!isAdminRoute || isLoginPage) return true;

      // Admin dashboard/add/products require a valid session
      if (session) return true;

      // Redirect to the locale-correct login page (so /bn/admin → /bn/admin/login)
      const firstSegment = pathname.split('/')[1] ?? 'en';
      const locale = ['en', 'bn'].includes(firstSegment) ? firstSegment : 'en';
      const loginUrl = new URL(`/${locale}/admin/login`, request.nextUrl.origin);
      return Response.redirect(loginUrl);
    },
  },
});

