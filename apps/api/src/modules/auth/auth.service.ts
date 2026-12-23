import {
  ErrorCode,
  type LoginPayload,
  type RegisterPayload,
  type User as UserDto,
} from '@mcp-ai/shared';
import { AppError } from '../../common/errors/app-error.js';
import type { PasswordHasher } from '../../common/security/password-hasher.js';
import type { IssuedTokens } from './auth.cookies.js';
import { toUserDto } from './auth.mapper.js';
import type { AuthRepository } from './auth.repository.js';
import type { TokenService } from './token.service.js';

export interface AuthResult {
  user: UserDto;
  tokens: IssuedTokens;
}

export class AuthService {
  private readonly repository: AuthRepository;
  private readonly tokens: TokenService;
  private readonly hasher: PasswordHasher;

  constructor(
    repository: AuthRepository,
    tokens: TokenService,
    hasher: PasswordHasher,
  ) {
    this.repository = repository;
    this.tokens = tokens;
    this.hasher = hasher;
  }

  async register(payload: RegisterPayload): Promise<AuthResult> {
    const existing = await this.repository.findUserByEmail(payload.email);
    if (existing) {
      throw AppError.conflict('An account with this email already exists', [
        { path: 'email', message: 'This email is already registered' },
      ]);
    }

    const user = await this.repository.createUser({
      email: payload.email,
      name: payload.name,
      passwordHash: await this.hasher.hash(payload.password),
    });

    return { user: toUserDto(user), tokens: await this.tokens.issue(user) };
  }

  async login(payload: LoginPayload): Promise<AuthResult> {
    const user = await this.repository.findUserByEmail(payload.email);
    const isValid = user
      ? await this.hasher.verify(user.passwordHash, payload.password)
      : await this.hasher.verifyAgainstDummy(payload.password);

    if (!user || !isValid) {
      throw AppError.unauthorized(
        'Invalid email or password',
        ErrorCode.InvalidCredentials,
      );
    }

    return { user: toUserDto(user), tokens: await this.tokens.issue(user) };
  }

  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    const { user, tokens } = await this.tokens.rotate(refreshToken);
    return { user: toUserDto(user), tokens };
  }

  logout(refreshToken: string | undefined) {
    return this.tokens.revoke(refreshToken);
  }

  async getCurrentUser(userId: string): Promise<UserDto> {
    const user = await this.repository.findUserById(userId);
    if (!user) {
      throw AppError.unauthorized();
    }
    return toUserDto(user);
  }
}
