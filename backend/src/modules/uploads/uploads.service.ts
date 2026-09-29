import { Inject, Injectable, Logger } from '@nestjs/common';
import { unlink } from 'fs/promises';
import { basename, join } from 'path';
import { Pool } from 'pg';
import { DB_POOL } from '../../database/database.module';
import { uploadDirectory } from './upload.config';

@Injectable()
export class UploadsService{
  private readonly logger=new Logger(UploadsService.name);
  constructor(@Inject(DB_POOL) private readonly db:Pool){}

  async removeIfOrphaned(url:string|null|undefined){
    const file=this.localFilename(url);
    if(!file)return;
    try{
      const referenced=await this.db.query(`SELECT EXISTS(
        SELECT 1 FROM books WHERE image_url=$1 UNION ALL SELECT 1 FROM book_images WHERE url=$1
        UNION ALL SELECT 1 FROM authors WHERE avatar_url=$1 UNION ALL SELECT 1 FROM users WHERE avatar_url=$1
      ) used`,[url]);
      if(referenced.rows[0].used)return;
      await unlink(join(uploadDirectory,file));
    }catch(error){
      if((error as NodeJS.ErrnoException).code!=='ENOENT')this.logger.warn(`Không thể dọn ảnh mồ côi ${file}`);
    }
  }

  async removeOrphaned(urls:(string|null|undefined)[]){
    for(const url of [...new Set(urls.filter(Boolean))])await this.removeIfOrphaned(url);
  }

  private localFilename(url:string|null|undefined){
    if(!url?.startsWith('/api/uploads/'))return null;
    const candidate=url.slice('/api/uploads/'.length);
    return candidate&&basename(candidate)===candidate?candidate:null;
  }
}
