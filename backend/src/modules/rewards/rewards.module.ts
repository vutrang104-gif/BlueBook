import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RewardsController } from './rewards.controller';
import { RewardsClock, RewardsService } from './rewards.service';

@Module({ imports: [AuthModule], controllers: [RewardsController], providers: [RewardsService, RewardsClock] })
export class RewardsModule {}
