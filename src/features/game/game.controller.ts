import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CreateNinjaGameScoreDto } from './dtos/ninja-game-score.dto';
import { GameService } from './game.service';

type AuthenticatedRequest = Request & { user?: { id: number } };

@Controller('v1/game')
@ApiTags('Game')
export class GameController {
  constructor(private readonly service: GameService) {}

  @Get('leaderboard')
  @ApiBearerAuth('bearer')
  @ApiUnauthorizedResponse({ description: 'Kirish tokeni yo‘q yoki noto‘g‘ri.' })
  @ApiOperation({ summary: 'Ninja o‘yini yetakchilar jadvali' })
  @ApiOkResponse({ description: 'Eng yaxshi 10 ta o‘yin natijasi.' })
  listLeaderboard(@Req() request: AuthenticatedRequest) {
    // Usernames are sign-in names, so visitors must not see them.
    if (!request.user?.id) throw new UnauthorizedException();
    return this.service.listLeaderboard();
  }

  @Post('leaderboard')
  @ApiBearerAuth('bearer')
  @ApiOperation({ summary: 'Ninja o‘yini natijasini saqlash' })
  @ApiCreatedResponse({ description: 'O‘yin natijasi saqlandi.' })
  @ApiUnauthorizedResponse({ description: 'Kirish tokeni yo‘q yoki noto‘g‘ri.' })
  recordScore(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateNinjaGameScoreDto,
  ) {
    if (!request.user?.id) {
      throw new UnauthorizedException();
    }
    return this.service.recordScore(request.user.id, dto.completedJumps);
  }
}
