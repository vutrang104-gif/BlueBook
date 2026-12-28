import { ApiBody, ApiConsumes, ApiCookieAuth } from '@nestjs/swagger';
import { BadRequestException, Controller, Get, NotFoundException, Param, Post, Res, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { AdminGuard } from '../auth/auth.guard';
import { imageUploadFilter, imageUploadStorage } from './upload.config';
import { UploadsService } from './uploads.service';

@Controller('admin/uploads') @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard)
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}
  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['files'], properties: { files: { type: 'array', maxItems: 5, items: { type: 'string', format: 'binary' } } } } })
  @UseInterceptors(FilesInterceptor('files', 5, {
    storage: imageUploadStorage,
    fileFilter: imageUploadFilter,
    limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  }))
  async upload(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files?.length) throw new BadRequestException('Vui lòng chọn ít nhất một ảnh');
    const saved = [];
    for (const file of files) saved.push(await this.uploads.saveFile(file));
    return { files: saved.map(({ url, name, size, type }) => ({ url, name, size, type })) };
  }
}

@Controller('uploads')
export class PublicUploadsController {
  constructor(private readonly uploads: UploadsService) {}
  @Get(':filename')
  async getFile(@Param('filename') filename: string, @Res() res: Response) {
    const file = await this.uploads.readFile(filename);
    if (!file) throw new NotFoundException('Không tìm thấy tệp ảnh');
    res.setHeader('Content-Type', file.mime_type);
    res.setHeader('Content-Length', String(file.size_bytes));
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(file.data);
  }
}
