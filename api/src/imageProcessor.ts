import sharp from 'sharp';

export type ResizeParams = {
  width?: number;
  height?: number;
};

export async function resizeImage(
  inputPath: string,
  outputPath: string,
  params: ResizeParams,
): Promise<void> {
  const width = params.width;
  const height = params.height;

  await sharp(inputPath)
    .resize(width, height, { fit: 'inside' })
    .toFile(outputPath);
}
//Purpose is to isolate processor code for ease of testability