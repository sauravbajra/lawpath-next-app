import bcrypt from 'bcryptjs';
import jwt, { Secret, SignOptions } from 'jsonwebtoken';
import { AUTH_CONFIG } from '../config';

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
}

export interface DecodedToken extends JWTPayload {
  iat: number;
  exp: number;
}

export class AuthUtils {
  static async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, AUTH_CONFIG.saltRounds);
  }

  static async verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
    return bcrypt.compare(password, hashedPassword);
  }

  static generateToken(payload: JWTPayload): string {
    return jwt.sign(payload, AUTH_CONFIG.jwtSecret as Secret, {
      expiresIn: AUTH_CONFIG.jwtExpiresIn as SignOptions['expiresIn'],
    });
  }

  static verifyToken(token: string): DecodedToken | null {
    try {
      const decoded = jwt.verify(token, AUTH_CONFIG.jwtSecret as Secret) as DecodedToken;
      return decoded;
    } catch (error) {
      return null;
    }
  }
}
