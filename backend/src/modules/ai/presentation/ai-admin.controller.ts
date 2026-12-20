import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseFilePipe, MaxFileSizeValidator, ParseIntPipe, Post, Put,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../common/auth/decorators';
import { Role } from '../../../common/domain/role';
import { AiAdministration } from '../domain/ai.ports';
import { AiConfigDto, IngestDto, PublishSourceDto, UploadDocumentDto } from './ai-admin.dto';

const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

/** Administration du service IA, relayée par le backend (le front ne parle jamais directement au service IA). */
@ApiTags('Administration du service IA')
@ApiBearerAuth()
@Roles(Role.Admin)
@Controller('api/admin/ai')
export class AiAdminController {
  constructor(private readonly ai: AiAdministration) {}

  @Get('metrics') metrics() { return this.ai.metrics(); }

  @Get('sources') sources() { return this.ai.sources(); }

  @HttpCode(200) @Post('sources/publish')
  publish(@Body() body: PublishSourceDto) { return this.ai.publishSource(body.url, body.published); }

  @HttpCode(202) @Post('ingest')
  ingest(@Body() body: IngestDto) { return this.ai.startIngest(body.crawl); }

  @Get('ingest') ingestStatus() { return this.ai.ingestStatus(); }

  @Get('config') config() { return this.ai.getConfig(); }

  @Put('config')
  updateConfig(@Body() body: AiConfigDto) { return this.ai.updateConfig({ ...body, by: 'admin' }); }

  @HttpCode(200) @Post('config/rollback/:version')
  rollback(@Param('version', ParseIntPipe) version: number) { return this.ai.rollbackConfig(version); }

  @HttpCode(200) @Post('cache/clear') clearCache() { return this.ai.clearCache(); }

  @Get('documents') documents() { return this.ai.listDocuments(); }

  @ApiConsumes('multipart/form-data')
  @Post('documents')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_DOCUMENT_BYTES } }))
  addDocument(
    @UploadedFile(new ParseFilePipe({ validators: [new MaxFileSizeValidator({ maxSize: MAX_DOCUMENT_BYTES })] }))
    file: Express.Multer.File,
    @Body() body: UploadDocumentDto,
  ) {
    return this.ai.addDocument({
      content: file.buffer, filename: file.originalname, mimeType: file.mimetype || 'application/octet-stream',
      school: body.school, title: body.title, agent: body.agent,
    });
  }

  @HttpCode(204) @Delete('documents/:id')
  deleteDocument(@Param('id') id: string) { return this.ai.deleteDocument(id); }
}
