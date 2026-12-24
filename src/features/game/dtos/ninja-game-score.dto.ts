import { IsInt, Max, Min } from 'class-validator';

export class CreateNinjaGameScoreDto {
  @IsInt()
  @Min(1)
  @Max(120)
  completedJumps: number;
}
