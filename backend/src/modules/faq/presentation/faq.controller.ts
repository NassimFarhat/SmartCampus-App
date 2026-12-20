import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public, Roles } from '../../../common/auth/decorators';
import { Role } from '../../../common/domain/role';
import { FaqService } from '../application/faq.service';
import { FaqDto, FaqQueryDto, UpdateFaqDto } from './faq.dto';

@ApiTags('FAQ')
@ApiBearerAuth()
@Controller('api/faq')
export class FaqController {
  constructor(private readonly faq: FaqService) {}

  @Public() @Get()
  published(@Query() query: FaqQueryDto) { return this.faq.published(query.school); }

  @Roles(Role.Admin) @Get('all')
  all() { return this.faq.all(); }

  @Roles(Role.Admin) @Post()
  create(@Body() body: FaqDto) { return this.faq.create(body); }

  @Roles(Role.Admin) @HttpCode(200) @Post('sync')
  sync() { return this.faq.syncAll(); }

  @Roles(Role.Admin) @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateFaqDto) { return this.faq.update(id, body); }

  @Roles(Role.Admin) @HttpCode(204) @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) { return this.faq.remove(id); }
}
