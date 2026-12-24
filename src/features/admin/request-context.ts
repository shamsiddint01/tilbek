import { Request } from 'express';

export interface RequestContext {
  actorId: number | null;
  ipAddress: string | null;
  userAgent: string | null;
}

export type AuthenticatedRequest = Request & { user?: { id: number } };

export function getRequestContext(request?: AuthenticatedRequest): RequestContext {
  if (!request) {
    return { actorId: null, ipAddress: null, userAgent: null };
  }
  const userAgent = request.headers?.['user-agent'];
  return {
    actorId: request.user?.id ?? null,
    ipAddress: (request.ip ?? request.socket?.remoteAddress ?? null)?.slice(0, 64) ?? null,
    userAgent: typeof userAgent === 'string' ? userAgent.slice(0, 256) : null,
  };
}

export function requireActorId(context: RequestContext): number {
  if (context.actorId === null) {
    // Guards guarantee an authenticated user for protected routes.
    throw new Error('An authenticated actor is required for this action.');
  }
  return context.actorId;
}
