import { Controller, Get, Req } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request } from 'express';

/** Hosts call this often, so it doesn't wake the database. */
@Controller('health')
@ApiExcludeController()
export class HealthController {
  @Get()
  check() {
    return { status: 'ok' };
  }

  /** Shows visitors only their own address, to check that TRUST_PROXY is right. */
  @Get('address')
  address(@Req() request: Request) {
    const forwarded = request.headers['x-forwarded-for'];
    return {
      address: request.ip,
      forwardedFor: forwarded ? String(forwarded).split(',').length : 0,
    };
  }
}
