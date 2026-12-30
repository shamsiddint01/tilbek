import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { Type } from "class-transformer";
import { CefrLevel, ThesaurusRelationType } from "../../../core/database/enums";

export class CreateDictionaryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  @ApiProperty({ example: "English-Uzbek Dictionary" })
  title: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    nullable: true,
    example: "A dictionary for learners.",
  })
  description?: string | null;

  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  sourceLanguageId: number;

  @IsInt()
  @Min(1)
  @ApiProperty({ example: 2 })
  targetLanguageId: number;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ default: false, example: true })
  isActive?: boolean;
}

export class UpdateDictionaryDto extends PartialType(CreateDictionaryDto) {}

export class CreateWordDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  dictionaryId: number;

  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  partOfSpeechId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  @ApiProperty({ example: "book" })
  value: string;
}

export class UpdateWordDto extends PartialType(CreateWordDto) {}

export const wordParts = ["translation", "definition", "example", "pronunciation"] as const;

export class WordSearchQueryDto {
  @ApiPropertyOptional({
    enum: wordParts,
    description: "Faqat shu qismi yo‘q so‘zlar.",
  })
  @IsOptional()
  @IsIn(wordParts)
  missing?: (typeof wordParts)[number];

  @ApiPropertyOptional({
    description: "So‘z yoki tarjimaning boshlanishi.",
    example: "boo",
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  search?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  dictionaryId?: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  partOfSpeechId?: number;

  @ApiPropertyOptional({ enum: CefrLevel })
  @IsOptional()
  @IsEnum(CefrLevel)
  cefrLevel?: CefrLevel;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    enum: ["none", "practised"],
    description:
      "`none`: foydalanuvchi hali boshlamagan so‘zlar; `practised`: o‘rganilayotgan yoki o‘zlashtirilganlar.",
  })
  @IsOptional()
  @IsIn(["none", "practised"])
  progress?: "none" | "practised";

  @ApiPropertyOptional({
    enum: ["true"],
    description: "Natijani tasodifiy tartibda qaytaradi.",
  })
  @IsOptional()
  @IsIn(["true"])
  random?: "true";

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}

export class PracticeSentencesQueryDto {
  @ApiProperty({ enum: CefrLevel })
  @IsEnum(CefrLevel)
  cefrLevel: CefrLevel;

  @ApiPropertyOptional({ minimum: 1, maximum: 20, default: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  count?: number;
}

export class CreatePronunciationDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  wordId: number;

  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  categoryId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  @ApiProperty({ example: "bʊk" })
  value: string;

  @IsOptional()
  @IsString()
  @MaxLength(256)
  @ApiPropertyOptional({ nullable: true, example: null })
  audio?: string | null;
}

export class UpdatePronunciationDto extends PartialType(
  CreatePronunciationDto,
) {}

export class CreateMeaningDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  wordId: number;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  @ApiPropertyOptional({ nullable: true, example: null })
  shortValue?: string | null;

  @IsString()
  @MinLength(1)
  @ApiProperty({ example: "A bound set of pages." })
  value: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, example: "A book." })
  notes?: string | null;

  @IsOptional()
  @IsEnum(CefrLevel)
  @ApiPropertyOptional({
    enum: CefrLevel,
    nullable: true,
    example: CefrLevel.a1,
  })
  cefrLevel?: CefrLevel | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ default: 1, example: 1 })
  position?: number;
}

export class UpdateMeaningDto extends PartialType(CreateMeaningDto) {}

export class CreateExampleDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  meaningId: number;

  @IsString()
  @MinLength(1)
  @ApiProperty({ example: "A book on the table." })
  value: string;

  @IsString()
  @MinLength(1)
  @ApiProperty({ example: "literal" })
  usage: string;
}

export class UpdateExampleDto extends PartialType(CreateExampleDto) {}

export class CreateTranslationDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  dictionaryId: number;

  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  wordId: number;

  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  meaningId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(512)
  @ApiProperty({ example: "kitob" })
  value: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, example: null })
  notes?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ default: 1, example: 1 })
  position?: number;
}

export class UpdateTranslationDto extends PartialType(CreateTranslationDto) {}

export class CreateCollocationDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  meaningId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(256)
  @ApiProperty({ example: "make a decision" })
  value: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ nullable: true, example: "Common phrase." })
  notes?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ default: 1, example: 1 })
  position?: number;
}

export class UpdateCollocationDto extends PartialType(CreateCollocationDto) {}

export class CreateMeaningPhraseDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  meaningId: number;

  @IsString()
  @MinLength(1)
  @MaxLength(256)
  @ApiProperty({ example: "by the book" })
  value: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    nullable: true,
    example: "Strictly following the rules.",
  })
  notes?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ default: 1, example: 1 })
  position?: number;
}

export class UpdateMeaningPhraseDto extends PartialType(
  CreateMeaningPhraseDto,
) {}

export class MeaningDomainDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  domainId: number;
}

export class MeaningPropertyDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 1 })
  propertyId: number;
}

export class MeaningRelationDto {
  @IsInt()
  @Min(1)
  @ApiProperty({ example: 2 })
  targetMeaningId: number;

  @IsEnum(ThesaurusRelationType)
  @ApiProperty({
    enum: ThesaurusRelationType,
    example: ThesaurusRelationType.synonym,
  })
  relationType: ThesaurusRelationType;
}
