import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { CefrLevel } from '../../../core/database/enums';

export class CreateRoomDto {
  @IsOptional()
  @IsEnum(CefrLevel)
  @ApiPropertyOptional({ enum: CefrLevel, example: CefrLevel.a1 })
  level?: CefrLevel;
}

export class AnswerRoomDto {
  @IsInt()
  @Min(0)
  @Max(99)
  @ApiProperty({ example: 0, description: 'Savol tartib raqami, 0 dan.' })
  questionIndex: number;

  @IsInt()
  @Min(0)
  @Max(3)
  @ApiProperty({ example: 2, description: 'Tanlangan javob, 0 dan 3 gacha.' })
  choice: number;
}
