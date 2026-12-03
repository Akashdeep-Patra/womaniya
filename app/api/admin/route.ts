import { db } from '@/lib/db';
import { admins } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';

// GET /api/admin/admins - list all admins (root only)
export async function GET(request: Request) {
  try {
    const allAdmins = await db.select().from(admins);
    return NextResponse.json(allAdmins);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch admins' }, { status: 500 });
  }
}

// POST /api/admin/admins - create new admin (root only)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password, is_root } = body;
    
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password required' }, { status: 400 });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const [newAdmin] = await db.insert(admins).values({
      email,
      password_hash: hashedPassword,
      is_root: is_root || false,
    }).returning();
    
    return NextResponse.json(newAdmin, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create admin' }, { status: 500 });
  }
}
