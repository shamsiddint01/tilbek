import { Module } from '@nestjs/common';
import { GameController } from './game.controller';
import { GameService } from './game.service';
import { RoomController } from './rooms/room.controller';
import { RoomService } from './rooms/room.service';

@Module({
  controllers: [GameController, RoomController],
  providers: [GameService, RoomService],
})
export class GameModule {}
