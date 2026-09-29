import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import { join } from 'path';

export const uploadDirectory = join(process.cwd(), 'uploads');
mkdirSync(uploadDirectory, { recursive: true });

export const imageExtensions: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp',
  'image/gif': '.gif', 'image/avif': '.avif',
};

export const imageUploadStorage = diskStorage({
  destination: uploadDirectory,
  filename: (_request, file, callback) => callback(null, `${randomUUID()}${imageExtensions[file.mimetype] || ''}`),
});

export const imageUploadFilter = (_request: unknown, file: Express.Multer.File, callback: (error: Error | null, acceptFile: boolean) => void) =>
  imageExtensions[file.mimetype] ? callback(null, true) : callback(new BadRequestException('Chỉ hỗ trợ JPEG, PNG, WebP, GIF và AVIF'), false);
