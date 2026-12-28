import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type { ApiConfig } from '../config.js';
import { API_CONFIG } from '../prisma.service.js';
import { AuthService, SESSION_DAYS } from './auth.service.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  loginSchema,
  registerSchema,
  Validate,
  type ChangePasswordInput,
  type DeleteAccountInput,
  type LoginInput,
  type RegisterInput,
} from './schemas.js';
import { readSessionToken, SESSION_COOKIE } from './session-cookie.js';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(API_CONFIG) private readonly config: ApiConfig,
  ) {}

  @Post('register')
  @UseGuards(ThrottlerGuard)
  async register(
    @Body(new Validate(registerSchema)) input: RegisterInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { user, token } = await this.auth.register(input);
    this.setCookie(response, token);
    return { user };
  }

  @Post('login')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  async login(
    @Body(new Validate(loginSchema)) input: LoginInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { user, token } = await this.auth.login(input);
    this.setCookie(response, token);
    return { user };
  }

  /** Répond toujours 200 : ne pas être connecté n'est pas une erreur. */
  @Get('me')
  async me(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const token = readSessionToken(request);
    const user = await this.auth.findAccount(token);
    if (token && !user) this.clearCookie(response);
    return { user };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(readSessionToken(request));
    this.clearCookie(response);
  }

  @Post('password')
  @HttpCode(204)
  @UseGuards(ThrottlerGuard)
  async changePassword(
    @Req() request: Request,
    @Body(new Validate(changePasswordSchema)) input: ChangePasswordInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.requireAccount(request);
    this.setCookie(response, await this.auth.changePassword(user.id, input));
  }

  @Post('delete-account')
  @HttpCode(204)
  @UseGuards(ThrottlerGuard)
  async deleteAccount(
    @Req() request: Request,
    @Body(new Validate(deleteAccountSchema)) { password }: DeleteAccountInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.requireAccount(request);
    await this.auth.deleteAccount(user.id, password);
    this.clearCookie(response);
  }

  private async requireAccount(request: Request) {
    const user = await this.auth.findAccount(readSessionToken(request));
    if (!user) throw new UnauthorizedException({ code: 'signed_out' });
    return user;
  }

  private cookieOptions() {
    return {
      httpOnly: true,
      secure: this.config.isCookieSecure,
      sameSite: 'lax',
      path: '/',
    } as const;
  }

  private setCookie(response: Response, token: string) {
    response.cookie(SESSION_COOKIE, token, {
      ...this.cookieOptions(),
      maxAge: SESSION_DAYS * 86_400_000,
    });
  }

  private clearCookie(response: Response) {
    response.clearCookie(SESSION_COOKIE, this.cookieOptions());
  }
}
