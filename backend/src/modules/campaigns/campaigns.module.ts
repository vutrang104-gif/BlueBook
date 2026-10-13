import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminCampaignsController, AdminCampaignCreativesController, CampaignPlacementsController } from './campaigns.controller';
import { CampaignsService } from './campaigns.service';

@Module({imports:[AuthModule],controllers:[AdminCampaignsController,AdminCampaignCreativesController,CampaignPlacementsController],providers:[CampaignsService]})
export class CampaignsModule {}
