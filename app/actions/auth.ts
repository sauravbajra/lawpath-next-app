'use server';

import { headers, cookies } from 'next/headers';
import { AuthUtils } from '@/lib/services/auth';
import { prisma } from '@/lib/db/prisma';
import { logger } from '@/lib/services/logger';
import { loginSchema, registerSchema } from '@/lib/validations';
import { authRateLimiter } from '@/lib/services/rate-limiter';
import { COOKIE_CONFIG } from '@/lib/config';
import { getClientIp, getTraceIds } from '@/lib/utils/request';
import { logAuthSuccess, logAuthFailure, logRegisterFailure } from '@/lib/utils/auth-logger';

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
  _prevState: AuthState | null,
  formData: FormData
): Promise<AuthState> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;

  const headersList = await headers();
  const { traceId, correlationId } = getTraceIds(headersList);

  const clientIp = getClientIp(headersList);

  const rateLimitResult = await authRateLimiter.checkLimit(
    `login:${clientIp}`,
    {
      operation: 'login',
      email,
      traceId,
      correlationId,
    }
  );

  if (!rateLimitResult.allowed) {
    return {
      error: 'Too many login attempts. Please try again later.',
      success: false,
    };
  }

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
      await logAuthFailure('User not found', email, traceId, correlationId);

      return {
        error: 'Invalid credentials',
        success: false,
      };
    }

    const validPassword = await AuthUtils.verifyPassword(password, user.password);

    if (!validPassword) {
      await logAuthFailure('Invalid password', user.email, traceId, correlationId, user.id);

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

    await logAuthSuccess('login', user.id, user.email, traceId, correlationId);

    const cookieStore = await cookies();
    cookieStore.set(COOKIE_CONFIG.name, token, {
      httpOnly: COOKIE_CONFIG.httpOnly,
      secure: COOKIE_CONFIG.secure,
      sameSite: COOKIE_CONFIG.sameSite,
      maxAge: COOKIE_CONFIG.maxAge,
      path: COOKIE_CONFIG.path,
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
  _prevState: AuthState | null,
  formData: FormData
): Promise<AuthState> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const firstName = formData.get('firstName') as string;
  const lastName = formData.get('lastName') as string;

  const headersList = await headers();
  const { traceId, correlationId } = getTraceIds(headersList);

  const clientIp = getClientIp(headersList);

  const rateLimitResult = await authRateLimiter.checkLimit(
    `register:${clientIp}`,
    {
      operation: 'register',
      email,
      traceId,
      correlationId,
    }
  );

  if (!rateLimitResult.allowed) {
    return {
      error: 'Too many registration attempts. Please try again later.',
      success: false,
    };
  }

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
      await logRegisterFailure('Email already exists', email, traceId, correlationId);

      return {
        error: 'Email already exists',
        success: false,
      };
    }

    const hashedPassword = await AuthUtils.hashPassword(password);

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

    await logAuthSuccess('register', user.id, user.email, traceId, correlationId);

    const cookieStore = await cookies();
    cookieStore.set(COOKIE_CONFIG.name, token, {
      httpOnly: COOKIE_CONFIG.httpOnly,
      secure: COOKIE_CONFIG.secure,
      sameSite: COOKIE_CONFIG.sameSite,
      maxAge: COOKIE_CONFIG.maxAge,
      path: COOKIE_CONFIG.path,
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
  cookieStore.delete(COOKIE_CONFIG.name);
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_CONFIG.name)?.value;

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
