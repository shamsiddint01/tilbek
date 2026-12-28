import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { Requires } from '../../../core/decorators/requires.decorator';
import { AnswerRoomDto, CreateRoomDto } from '../dtos/room.dto';
import { RoomService } from './room.service';

type AuthenticatedRequest = Request & { user: { id: number } };

@Controller('v1/game/rooms')
@Requires('word:get-all', 'translation:get-all')
@ApiTags('Game')
@ApiBearerAuth('bearer')
@ApiUnauthorizedResponse({ description: 'Kirish tokeni yo‘q yoki noto‘g‘ri.' })
@ApiForbiddenResponse({ description: 'Ruxsat yo‘q yoki o‘yinga qo‘shilmagansiz.' })
@ApiNotFoundResponse({ description: 'Bunday kodli o‘yin yo‘q.' })
export class RoomController {
  constructor(private readonly rooms: RoomService) {}

  @Post()
  @ApiOperation({ summary: 'Do‘stlar bilan o‘yin ochish' })
  @ApiCreatedResponse({ description: 'O‘yin holati va uning kodi.' })
  create(@Req() request: AuthenticatedRequest, @Body() dto: CreateRoomDto) {
    return this.rooms.create(request.user.id, dto.level);
  }

  @Get(':code')
  @ApiOperation({ summary: 'O‘yin holati (sekundiga bir marta so‘raladi)' })
  @ApiOkResponse({ description: 'O‘yin holati.' })
  view(@Req() request: AuthenticatedRequest, @Param('code') code: string) {
    return this.rooms.view(request.user.id, code);
  }

  @Post(':code/join')
  @HttpCode(200)
  @ApiOperation({ summary: 'Kod bilan o‘yinga qo‘shilish' })
  @ApiOkResponse({ description: 'O‘yin holati.' })
  @ApiConflictResponse({ description: 'O‘yin boshlangan yoki joy qolmagan.' })
  join(@Req() request: AuthenticatedRequest, @Param('code') code: string) {
    return this.rooms.join(request.user.id, code);
  }

  @Post(':code/start')
  @HttpCode(200)
  @ApiOperation({ summary: 'O‘yinni boshlash yoki qayta o‘ynash (faqat ochgan kishi)' })
  @ApiOkResponse({ description: 'O‘yin holati.' })
  @ApiConflictResponse({ description: 'O‘yin boshlangan yoki so‘z yetarli emas.' })
  start(@Req() request: AuthenticatedRequest, @Param('code') code: string) {
    return this.rooms.start(request.user.id, code);
  }

  @Post(':code/answer')
  @HttpCode(200)
  @ApiOperation({ summary: 'Savolga javob berish; faqat birinchi javob hisoblanadi' })
  @ApiOkResponse({ description: 'O‘yin holati.' })
  @ApiConflictResponse({ description: 'Bu savol vaqti tugagan.' })
  answer(
    @Req() request: AuthenticatedRequest,
    @Param('code') code: string,
    @Body() dto: AnswerRoomDto,
  ) {
    return this.rooms.answer(request.user.id, code, dto.questionIndex, dto.choice);
  }

  @Delete(':code/players/me')
  @HttpCode(204)
  @ApiOperation({ summary: 'O‘yindan chiqish' })
  @ApiNoContentResponse({ description: 'O‘yindan chiqildi.' })
  leave(@Req() request: AuthenticatedRequest, @Param('code') code: string) {
    this.rooms.leave(request.user.id, code);
  }
}
