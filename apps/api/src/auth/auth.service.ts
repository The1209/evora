import {
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
  type OnModuleInit,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { Prisma, type User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma.service.js';
import { hashPassword, verifyPassword } from './password.js';
import type { ChangePasswordInput, LoginInput, RegisterInput } from './schemas.js';

export const SESSION_DAYS = 30;

export interface Account {
  id: string;
  email: string;
  firstName: string;
}

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const toAccount = ({ id, email, firstName }: User): Account => ({ id, email, firstName });
const invalidCredentials = () => new UnauthorizedException({ code: 'invalid_credentials' });

@Injectable()
export class AuthService implements OnModuleInit {
  /** Vérifiée quand l'adresse est inconnue, pour que la réponse prenne le même temps. */
  private decoyHash = '';

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async onModuleInit() {
    this.decoyHash = await hashPassword(randomBytes(16).toString('hex'));
  }

  async register({ email, firstName, password }: RegisterInput) {
    const passwordHash = await hashPassword(password);
    try {
      const user = await this.prisma.user.create({ data: { email, firstName, passwordHash } });
      return { user: toAccount(user), token: await this.openSession(user.id) };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: 'email_taken' });
      }
      throw error;
    }
  }

  async login({ email, password }: LoginInput) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const isValid = await verifyPassword(password, user?.passwordHash ?? this.decoyHash);
    if (!user || !isValid) throw invalidCredentials();
    await this.prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    return { user: toAccount(user), token: await this.openSession(user.id) };
  }

  async findAccount(token: string | null): Promise<Account | null> {
    if (!token) return null;
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    return session && toAccount(session.user);
  }

  async requireAccount(token: string | null): Promise<Account> {
    const account = await this.findAccount(token);
    if (!account) throw new UnauthorizedException({ code: 'signed_out' });
    return account;
  }

  async logout(token: string | null) {
    if (token) await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  /** Ferme toutes les sessions, y compris sur les autres appareils, et en ouvre une nouvelle. */
  async changePassword(userId: string, { currentPassword, newPassword }: ChangePasswordInput) {
    await this.confirmPassword(userId, currentPassword);
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.session.deleteMany({ where: { userId } }),
    ]);
    return this.openSession(userId);
  }

  async deleteAccount(userId: string, password: string) {
    await this.confirmPassword(userId, password);
    await this.prisma.user.delete({ where: { id: userId } });
  }

  private async confirmPassword(userId: string, password: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(password, user.passwordHash))) throw invalidCredentials();
  }

  private async openSession(userId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
    await this.prisma.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt } });
    return token;
  }
}
