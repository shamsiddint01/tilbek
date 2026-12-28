import { Module } from '@nestjs/common';
import { LearningController } from './learning.controller';
import { LearningService } from './learning.service';
import { ReviewService } from './review.service';

@Module({
  controllers: [LearningController],
  providers: [LearningService, ReviewService],
})
export class LearningModule {}
