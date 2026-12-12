import { CookieOptions, Request, Response } from 'express';
import { REFRESH_COOKIE_NAME, REFRESH_COOKIE_PATH } from '../../../common/constants';
import { AppConfig } from '../../../config/environment.config';
import { getValidated } from '../../../middleware/validation.middleware';
import { LoginDto, RegisterDto, loginSchema, registerSchema } from '../dto/auth.dto';
import { AuthResult } from '../interfaces/auth.interfaces';
import { AuthService } from '../services/auth.service';

export class AuthController {
  private readonly cookieOptions: CookieOptions;

  constructor(
    private readonly auth: AuthService,
    config: Pick<AppConfig, 'COOKIE_SECURE' | 'COOKIE_SAME_SITE'>,
  ) {
    this.cookieOptions = {
      httpOnly: true,
      secure: config.COOKIE_SECURE,
      sameSite: config.COOKIE_SAME_SITE,
      path: REFRESH_COOKIE_PATH,
    };
  }

  register = async (_req: Request, res: Response): Promise<void> => {
    const dto: RegisterDto = getValidated(res, 'body', registerSchema);
    res.status(201).json({ success: true, data: await this.auth.register(dto) });
  };

  login = async (_req: Request, res: Response): Promise<void> => {
    const dto: LoginDto = getValidated(res, 'body', loginSchema);
    this.sendSession(res, await this.auth.login(dto));
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    this.sendSession(res, await this.auth.refresh(this.readRefreshToken(req)));
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    await this.auth.logout(this.readRefreshToken(req));
    res.clearCookie(REFRESH_COOKIE_NAME, this.cookieOptions);
    res.json({ success: true, data: { message: 'Logged out' } });
  };

  private sendSession(res: Response, result: AuthResult): void {
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
      ...this.cookieOptions,
      expires: result.refreshExpiresAt,
    });
    res.json({
      success: true,
      data: {
        accessToken: result.accessToken,
        expiresIn: result.accessExpiresInSeconds,
        refreshToken: result.refreshToken,
        user: result.user,
      },
    });
  }

  /** Browser clients use the HTTP-only cookie; non-browser clients may send it in the body. */
  private readRefreshToken(req: Request): string | undefined {
    const fromBody = (req.body as { refreshToken?: unknown } | undefined)?.refreshToken;
    if (typeof fromBody === 'string' && fromBody) return fromBody;
    const fromCookie = (req.cookies as Record<string, unknown> | undefined)?.[REFRESH_COOKIE_NAME];
    return typeof fromCookie === 'string' && fromCookie ? fromCookie : undefined;
  }
}
