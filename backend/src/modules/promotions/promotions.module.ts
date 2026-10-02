import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PromotionDiscoveryController, PromotionsController } from './promotions.controller';
import { PromotionsService } from './promotions.service';

@Module({imports:[AuthModule],controllers:[PromotionsController,PromotionDiscoveryController],providers:[PromotionsService],exports:[PromotionsService]})
export class PromotionsModule {}
