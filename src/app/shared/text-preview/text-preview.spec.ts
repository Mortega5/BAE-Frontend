import { formatBytes, PREVIEW_MAX_BYTES, previewOfBlob, totalBytesOf } from './text-preview';

describe('text preview', () => {
  describe('previewOfBlob', () => {
    it('shows a small file whole', async () => {
      const preview = await previewOfBlob(new Blob(['a,b\n1,2\n']));

      expect(preview).toEqual({ text: 'a,b\n1,2\n', shownBytes: 8, totalBytes: 8, truncated: false });
    });

    it('shows only the first bytes of a file that is larger than the limit', async () => {
      const preview = await previewOfBlob(new Blob(['x'.repeat(PREVIEW_MAX_BYTES + 10)]));

      expect(preview.shownBytes).toBe(PREVIEW_MAX_BYTES);
      expect(preview.text.length).toBe(PREVIEW_MAX_BYTES);
      expect(preview.totalBytes).toBe(PREVIEW_MAX_BYTES + 10);
      expect(preview.truncated).toBe(true);
    });

    it('takes the size of the whole file when the blob is only its start (a range answer)', async () => {
      const preview = await previewOfBlob(new Blob(['a,b\n']), 80_000_000);

      expect(preview.totalBytes).toBe(80_000_000);
      expect(preview.truncated).toBe(true);
    });

    it('drops a character cut in half by the limit', async () => {
      // 'ñ' takes two bytes: the limit falls between them
      const preview = await previewOfBlob(new Blob(['x'.repeat(PREVIEW_MAX_BYTES - 1) + 'ñ']));

      expect(preview.truncated).toBe(true);
      expect(preview.text.endsWith('�')).toBe(false);
      expect(preview.text.length).toBe(PREVIEW_MAX_BYTES - 1);
    });

    it('keeps the characters of a file that is not cut', async () => {
      expect((await previewOfBlob(new Blob(['año']))).text).toBe('año');
    });
  });

  describe('totalBytesOf', () => {
    it('reads the size after the slash of Content-Range', () => {
      expect(totalBytesOf('bytes 0-262143/80000000', 5)).toBe(80_000_000);
    });

    it('uses the fallback when there is no range or its size is unknown', () => {
      expect(totalBytesOf(null, 5)).toBe(5);
      expect(totalBytesOf('bytes 0-3/*', 5)).toBe(5);
    });
  });

  it('formats sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(256 * 1024)).toBe('256 KB');
    expect(formatBytes(80 * 1024 * 1024)).toBe('80.0 MB');
  });
});
