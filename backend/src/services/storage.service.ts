import fs from 'fs';
import path from 'path';

// Cloud & Local Storage service interface
class FileStorageService {
  private localUploadsDir = path.join(__dirname, '../../uploads');

  constructor() {
    if (!fs.existsSync(this.localUploadsDir)) {
      fs.mkdirSync(this.localUploadsDir, { recursive: true });
    }
  }

  // Upload file buffer to S3 (if configured) or local folder fallback
  public async uploadFile(fileBuffer: Buffer, fileName: string): Promise<string> {
    const uniqueName = `${Date.now()}_${fileName.replace(/\s+/g, '_')}`;

    if (process.env.S3_BUCKET && process.env.AWS_ACCESS_KEY_ID) {
      // Mock integration return mapping
      return `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${uniqueName}`;
    }

    // Local filesystem upload fallback
    const destinationPath = path.join(this.localUploadsDir, uniqueName);
    await fs.promises.writeFile(destinationPath, fileBuffer);
    
    return `/uploads/${uniqueName}`;
  }
}

export const storageService = new FileStorageService();
export default storageService;
