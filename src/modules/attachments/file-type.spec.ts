import { detectFileType, mimeOf } from './file-type';

describe('attachment types', () => {
  it('goes by the content', () => {
    expect(detectFileType(Buffer.from('%PDF-1.7 ...'))?.ext).toBe('pdf');
    expect(detectFileType(Buffer.from('<script>alert(1)</script>'))).toBeNull();
    expect(detectFileType(Buffer.alloc(0))).toBeNull();
    expect(mimeOf('2026/x.png')).toBe('image/png');
  });
});
