import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { CefrLevel } from "../../../core/database/enums";
import { roundActivities } from "../badges";
import type { RoundActivity } from "../badges";

export const dailyGoals = [5, 10, 20, 30];

export class SaveProgressDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  wordId: number;
}

export class ReviewQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  @ApiPropertyOptional({ example: 20, default: 20 })
  limit?: number;
}

export class ActivityQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  @ApiPropertyOptional({ example: 'Asia/Samarkand', default: 'UTC' })
  timeZone?: string;
}

export class AnswerReviewDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  wordId: number;

  /** The translation the learner chose. The server decides if it is right. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  @ApiProperty({ example: 'do‘st' })
  answer: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  @ApiPropertyOptional({ example: 'Asia/Samarkand', default: 'UTC' })
  timeZone?: string;
}

export class FinishRoundDto {
  @IsIn(roundActivities)
  @ApiProperty({ enum: roundActivities, example: 'game' })
  activity: RoundActivity;
}

export class LearnerSettingsDto {
  @IsOptional()
  @IsIn(dailyGoals)
  @ApiPropertyOptional({ enum: dailyGoals, example: 10 })
  dailyGoal?: number;

  @IsOptional()
  @IsEnum(CefrLevel)
  @ApiPropertyOptional({ enum: CefrLevel, example: CefrLevel.a2 })
  level?: CefrLevel;
}

export class CreateWordListCategoryDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  dictionaryId: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ nullable: true, example: null })
  parentId?: number | null;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  @ApiProperty({ example: "Weekly words" })
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @ApiPropertyOptional({
    nullable: true,
    example: "Words to review this week.",
  })
  description?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ default: 1, example: 1 })
  position?: number;
}

export class UpdateWordListCategoryDto extends PartialType(
  CreateWordListCategoryDto,
) {}

export class CreateWordListDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  categoryId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  @ApiProperty({ example: "Week 1" })
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @ApiPropertyOptional({ nullable: true, example: null })
  description?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ default: 1, example: 1 })
  position?: number;
}

export class UpdateWordListDto extends PartialType(CreateWordListDto) {}

export class AddWordListItemDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 42 })
  wordId: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ default: 1, example: 1 })
  position?: number;
}

export class UpdateWordListItemDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 2 })
  position: number;
}
