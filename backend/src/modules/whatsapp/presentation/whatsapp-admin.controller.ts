import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { Roles } from '../../../common/auth/decorators';
import { Role } from '../../../common/domain/role';
import { WhatsAppService } from '../application/whatsapp.service';

class WhatsAppTestDto {
  @ApiProperty({ example: '+216 23 599 244' })
  @Matches(/^[+\d][\d\s-]{5,28}$/, { message: 'Numéro invalide.' })
  to: string;
}

@ApiTags('WhatsApp')
@ApiBearerAuth()
@Roles(Role.Admin)
@Controller('api/admin/whatsapp')
export class WhatsAppAdminController {
  constructor(private readonly whatsapp: WhatsAppService) {}

  @Get('status')
  status() { return this.whatsapp.status(); }

  @HttpCode(200) @Post('test')
  test(@Body() body: WhatsAppTestDto) { return this.whatsapp.sendTest(body.to); }
}
