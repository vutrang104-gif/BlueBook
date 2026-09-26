import { BadRequestException, Controller, Post, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { join } from 'path';
import { AdminGuard } from '../auth/auth.guard';

const uploadDirectory = join(process.cwd(), 'uploads');
mkdirSync(uploadDirectory, { recursive: true });
const extensions: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp',
  'image/gif': '.gif', 'image/avif': '.avif',
};

@Controller('admin/uploads') @UseGuards(AdminGuard)
export class UploadsController {
  @Post()
  @UseInterceptors(FilesInterceptor('files', 12, {
    storage: diskStorage({ destination: uploadDirectory, filename: (_request, file, callback) => callback(null, `${randomUUID()}${extensions[file.mimetype] || ''}`) }),
    fileFilter: (_request, file, callback) => extensions[file.mimetype] ? callback(null, true) : callback(new BadRequestException('Chỉ hỗ trợ JPEG, PNG, WebP, GIF và AVIF'), false),
    limits: { fileSize: 15 * 1024 * 1024, files: 12 },
  }))
  upload(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files?.length) throw new BadRequestException('Vui lòng chọn ít nhất một ảnh');
    return { files: files.map(file => ({ url: `/api/uploads/${file.filename}`, name: file.originalname, size: file.size, type: file.mimetype })) };
  }
}
