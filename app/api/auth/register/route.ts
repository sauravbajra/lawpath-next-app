import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AuthUtils } from '@/lib/auth';
import { logger } from '@/lib/logger';

export async function POST(req: NextRequest) {
  const startTime = Date.now();

  try {
    const body = await req.json();
    const { email, password, firstName, lastName } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long' },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      await logger.logAuthEvent({
        timestamp: new Date().toISOString(),
        event: 'failed_register',
        email,
        success: false,
        metadata: { reason: 'Email already exists' },
      });

      return NextResponse.json(
        { error: 'Email already exists' },
        { status: 409 }
      );
    }

    const hashedPassword = await AuthUtils.hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName,
        lastName,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        createdAt: true,
      },
    });

    const token = AuthUtils.generateToken({
      userId: user.id,
      email: user.email,
    });

    const duration = Date.now() - startTime;

    await logger.logAuthEvent({
      timestamp: new Date().toISOString(),
      event: 'register',
      userId: user.id,
      email: user.email,
      success: true,
    });

    await logger.logApiCall({
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/api/auth/register',
      statusCode: 201,
      duration,
      userId: user.id,
    });

    return NextResponse.json(
      { token, user },
      { status: 201 }
    );
  } catch (error: any) {
    const duration = Date.now() - startTime;

    await logger.error('Register API error', error, 'AuthAPI');

    await logger.logApiCall({
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/api/auth/register',
      statusCode: 500,
      duration,
      error: error.message,
    });

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
