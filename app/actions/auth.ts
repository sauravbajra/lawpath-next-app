'use server';

import { headers, cookies } from 'next/headers';
import { AuthUtils } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { loginSchema, registerSchema } from '@/lib/validations';

export interface AuthState {
  error?: string;
  success?: boolean;
  token?: string;
  user?: {
    id: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
  };
}

export async function loginAction(
  prevState: AuthState | null,
  formData: FormData
): Promise<AuthState> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  // Get trace ID and correlation ID from headers or generate them
  const headersList = await headers();
  const traceId = headersList.get('x-trace-id') || crypto.randomUUID();
  const correlationId = headersList.get('x-correlation-id') || crypto.randomUUID();

  // Validate input
  const validationResult = loginSchema.safeParse({ email, password });
  if (!validationResult.success) {
    const firstError = validationResult.error.issues[0];
    return {
      error: firstError.message,
      success: false,
    };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        password: true,
        firstName: true,
        lastName: true,
        role: true,
      },
    });

    if (!user) {
      await logger.logAuthEvent({
        timestamp: new Date().toISOString(),
        event: 'failed_login',
        email,
        success: false,
        metadata: { reason: 'User not found' },
        traceId,
        correlationId,
      });

      return {
        error: 'Invalid credentials',
        success: false,
      };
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
        traceId,
        correlationId,
      });

      return {
        error: 'Invalid credentials',
        success: false,
      };
    }

    const token = AuthUtils.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    await logger.logAuthEvent({
      timestamp: new Date().toISOString(),
      event: 'login',
      userId: user.id,
      email: user.email,
      success: true,
      traceId,
      correlationId,
    });

    // Set HTTP-only cookie for server-side auth
    const cookieStore = await cookies();
    cookieStore.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: '/',
    });

    return {
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    };
  } catch (error: any) {
    await logger.error('Login error', error, 'AuthAction', traceId, correlationId);

    return {
      error: 'Authentication failed. Please try again.',
      success: false,
    };
  }
}

export async function registerAction(
  prevState: AuthState | null,
  formData: FormData
): Promise<AuthState> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const firstName = formData.get('firstName') as string;
  const lastName = formData.get('lastName') as string;

  // Get trace ID and correlation ID from headers or generate them
  const headersList = await headers();
  const traceId = headersList.get('x-trace-id') || crypto.randomUUID();
  const correlationId = headersList.get('x-correlation-id') || crypto.randomUUID();

  // Validate input
  const validationResult = registerSchema.safeParse({ email, password, firstName, lastName });
  if (!validationResult.success) {
    const firstError = validationResult.error.issues[0];
    return {
      error: firstError.message,
      success: false,
    };
  }

  try {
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
        traceId,
        correlationId,
      });

      return {
        error: 'Email already exists',
        success: false,
      };
    }

    const hashedPassword = await AuthUtils.hashPassword(password);

    // Check if this is the first user to assign SUPER_ADMIN role
    const userCount = await prisma.user.count();
    const isFirstUser = userCount === 0;

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        firstName: firstName || null,
        lastName: lastName || null,
        role: isFirstUser ? 'SUPER_ADMIN' : 'USER',
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
      },
    });

    const token = AuthUtils.generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    await logger.logAuthEvent({
      timestamp: new Date().toISOString(),
      event: 'register',
      userId: user.id,
      email: user.email,
      success: true,
      traceId,
      correlationId,
    });

    // Set HTTP-only cookie for server-side auth
    const cookieStore = await cookies();
    cookieStore.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: '/',
    });

    return {
      success: true,
      token,
      user,
    };
  } catch (error: any) {
    await logger.error('Register error', error, 'AuthAction', traceId, correlationId);

    return {
      error: 'Registration failed. Please try again.',
      success: false,
    };
  }
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.delete('auth-token');
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth-token')?.value;

  if (!token) {
    return null;
  }

  const decoded = AuthUtils.verifyToken(token);
  if (!decoded) {
    return null;
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
      },
    });

    return user;
  } catch (error) {
    return null;
  }
}

export async function isSuperAdmin(): Promise<boolean> {
  const user = await getCurrentUser();
  return user?.role === 'SUPER_ADMIN';
}
