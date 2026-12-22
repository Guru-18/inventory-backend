/**
 * File types a bill scan may have, recognised by content (the name and the browser's type cannot
 * be trusted).
 */
const TYPES: { ext: string; mime: string; magic: number[] }[] = [
  { ext: 'pdf', mime: 'application/pdf', magic: [0x25, 0x50, 0x44, 0x46] },
  { ext: 'jpg', mime: 'image/jpeg', magic: [0xff, 0xd8, 0xff] },
  { ext: 'png', mime: 'image/png', magic: [0x89, 0x50, 0x4e, 0x47] },
];

export const detectFileType = (content: Buffer) =>
  TYPES.find((fileType) => fileType.magic.every((b, index) => content[index] === b)) ?? null;
export const mimeOf = (path: string) =>
  TYPES.find((fileType) => path.endsWith(`.${fileType.ext}`))?.mime ?? 'application/octet-stream';
