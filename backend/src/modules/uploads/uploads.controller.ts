import { ApiBody, ApiConsumes, ApiCookieAuth } from '@nestjs/swagger';
import { BadRequestException, Controller, Post, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { AdminGuard } from '../auth/auth.guard';
import { imageUploadFilter, imageUploadStorage } from './upload.config';

@Controller('admin/uploads') @ApiCookieAuth('bluebook_session') @UseGuards(AdminGuard)
export class UploadsController {
  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['files'], properties: { files: { type: 'array', maxItems: 12, items: { type: 'string', format: 'binary' } } } } })
  @UseInterceptors(FilesInterceptor('files', 12, {
    storage: imageUploadStorage,
    fileFilter: imageUploadFilter,
    limits: { fileSize: 15 * 1024 * 1024, files: 12 },
  }))
  upload(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files?.length) throw new BadRequestException('Vui lòng chọn ít nhất một ảnh');
    return { files: files.map(file => ({ url: `/api/uploads/${file.filename}`, name: file.originalname, size: file.size, type: file.mimetype })) };
  }
}
