import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../common/auth/decorators';
import { Role } from '../../../common/domain/role';
import { PageQueryDto } from '../../../common/presentation/page-query.dto';
import { CampaignsService } from '../application/campaigns.service';
import { CreateCampaignDto, EditCampaignMessageDto } from './campaign.dto';

@ApiTags('Campagnes de relance')
@ApiBearerAuth()
@Roles(Role.Admin)
@Controller('api/campaigns')
export class CampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Get()
  list(@Query() page: PageQueryDto) { return this.campaigns.list({ page: page.page, size: page.size }); }

  @Get('channels')
  channels() { return this.campaigns.channels(); }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) { return this.campaigns.get(id); }

  @Post()
  async create(@Body() body: CreateCampaignDto) {
    const { candidateIds, school, stage, recipients, message, ...data } = body;
    if (recipients?.length) return this.campaigns.createForList(data, recipients, message);
    return this.campaigns.create(data, candidateIds ? { ids: candidateIds } : { school, stage }, message);
  }

  @HttpCode(202) @Post(':id/generate')
  generate(@Param('id', ParseUUIDPipe) id: string) { return this.campaigns.startGeneration(id); }

  @Patch(':id/messages/:messageId')
  edit(@Param('id', ParseUUIDPipe) id: string, @Param('messageId', ParseUUIDPipe) messageId: string, @Body() body: EditCampaignMessageDto) {
    return this.campaigns.editMessage(id, messageId, body.content);
  }

  @HttpCode(200) @Post(':id/send')
  send(@Param('id', ParseUUIDPipe) id: string) { return this.campaigns.send(id); }

  @HttpCode(204) @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) { return this.campaigns.remove(id); }
}
