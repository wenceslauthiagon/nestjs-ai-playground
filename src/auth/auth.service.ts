import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SignJWT, jwtVerify } from 'jose';
import { secureEquals } from '../common/utils/secure-equals';
import { AUTH } from './constants/auth.constants';
import { AUTH_MESSAGES } from './constants/auth-messages.constants';
import { LoginDto } from './dto/login.dto';
import type { LoginResult } from './interfaces/login-result.interface';
import type { JwtPayload } from './interfaces/jwt-payload.interface';

@Injectable()
export class AuthService {
  constructor(private readonly config: ConfigService) {}

  async login(dto: LoginDto): Promise<LoginResult> {
    const username = this.config.getOrThrow<string>('AUTH_USER_USERNAME');
    const password = this.config.getOrThrow<string>('AUTH_USER_PASSWORD');
    const validUsername = secureEquals(dto.username, username);
    const validPassword = secureEquals(dto.password, password);
    if (!validUsername || !validPassword) {
      throw new UnauthorizedException(AUTH_MESSAGES.invalidCredentials);
    }

    const expiresIn = this.config.getOrThrow<string>('AUTH_JWT_EXPIRES_IN');
    const payload: JwtPayload = { sub: username };
    const accessToken = await new SignJWT(payload)
      .setProtectedHeader({ alg: AUTH.jwt.algorithm })
      .setIssuedAt()
      .setIssuer(AUTH.jwt.issuer)
      .setExpirationTime(expiresIn)
      .sign(this.getSecret());

    return { accessToken, tokenType: AUTH.tokenType, expiresIn };
  }

  async verifyToken(token: string): Promise<void> {
    await jwtVerify(token, this.getSecret(), {
      issuer: AUTH.jwt.issuer,
      algorithms: [AUTH.jwt.algorithm],
    });
  }

  private getSecret(): Uint8Array {
    return new TextEncoder().encode(
      this.config.getOrThrow<string>('AUTH_JWT_SECRET'),
    );
  }
}
