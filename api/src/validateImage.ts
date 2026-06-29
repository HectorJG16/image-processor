import sharp from 'sharp';

export async function validateImageBuffer(buffer: Buffer): Promise<void> {
  try {
    const metadata = await sharp(buffer).metadata();
    if (!metadata.format) {
      throw new Error('Unrecognized image format');
    }
  } catch {
    throw new Error('File must be a valid image');
  }
}
