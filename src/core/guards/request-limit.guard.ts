import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ThrottlerStorage } from '@nestjs/throttler';
import type { Request, Response } from 'express';

const minute = 60_000;

/** A page can ask for several things at once, so one person needs well over 60. */
export const signedInPerMinute = 300;
/** A whole class may share one address. */
export const anonymousPerMinute = 600;

/** Counts all requests of one person, or of one address before sign-in. */
@Injectable()
export class RequestLimitGuard implements CanActivate {
  constructor(
    @Inject(ThrottlerStorage) private readonly storage: ThrottlerStorage,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request & { user?: { id: number } }>();
    const response = http.getResponse<Response>();

    if (request.user) {
      await this.count(`user:${request.user.id}`, signedInPerMinute, minute, response);
    } else {
      await this.count(`address:${request.ip}`, anonymousPerMinute, minute, response);
    }

    return true;
  }

  private async count(key: string, limit: number, ttl: number, response: Response) {
    const { isBlocked, timeToBlockExpire } = await this.storage.increment(
      key,
      ttl,
      limit,
      ttl,
      'requests',
    );
    if (!isBlocked) return;
    response.set('Retry-After', String(timeToBlockExpire));
    throw new HttpException('Too many requests. Try again later.', HttpStatus.TOO_MANY_REQUESTS);
  }
}
