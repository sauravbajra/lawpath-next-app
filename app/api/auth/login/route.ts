import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { AuthUtils } from '@/lib/auth';
import { logger } from '@/lib/logger';

export async function POST(req: NextRequest) {
  const startTime = Date.now();

  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      await logger.logAuthEvent({
        timestamp: new Date().toISOString(),
        event: 'failed_login',
        email,
        success: false,
        metadata: { reason: 'User not found' },
      });

      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    const validPassword = await AuthUtils.verifyPassword(password, user.password);

    if (!validPassword) {
      await logger.logAuthEvent({
        timestamp: new Date().toISOString(),
        event: 'failed_login',
        userId: user.id,
        email: user.email,
        success: false,
        metadata: { reason: 'Invalid password' },
      });

      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    const token = AuthUtils.generateToken({
      userId: user.id,
      email: user.email,
    });

    const duration = Date.now() - startTime;

    await logger.logAuthEvent({
      timestamp: new Date().toISOString(),
      event: 'login',
      userId: user.id,
      email: user.email,
      success: true,
    });

    await logger.logApiCall({
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/api/auth/login',
      statusCode: 200,
      duration,
      userId: user.id,
    });

    return NextResponse.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        createdAt: user.createdAt,
      },
    });
  } catch (error: any) {
    const duration = Date.now() - startTime;

    await logger.error('Login API error', error, 'AuthAPI');

    await logger.logApiCall({
      timestamp: new Date().toISOString(),
      method: 'POST',
      path: '/api/auth/login',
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
