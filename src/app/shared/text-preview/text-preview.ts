/** What a preview reads of a file: the start of it, never all of it. The limit is on the bytes read, not on the size of the file. */
export const PREVIEW_MAX_BYTES = 256 * 1024;

export interface TextPreview {
  text: string;
  /** Bytes of the file that `text` shows */
  shownBytes: number;
  totalBytes: number;
  /** The file goes on after `text` */
  truncated: boolean;
}

/**
 * The start of a text file as raw text. `blob` may be the whole file or only its start (a range request); `totalBytes` is
 * the size of the whole file when `blob` is only part of it.
 */
export async function previewOfBlob(blob: Blob, totalBytes: number = blob.size): Promise<TextPreview> {
  const head = blob.slice(0, PREVIEW_MAX_BYTES);
  let text = await head.text();
  const truncated = totalBytes > head.size;
  // The cut may fall inside a multibyte character, which decodes as a replacement character
  if (truncated && text.endsWith('�')) {
    text = text.slice(0, -1);
  }
  return { text, shownBytes: head.size, totalBytes, truncated };
}

/** The size of the whole file from the answer to a range request: `bytes 0-262143/80000000` (or `*` when unknown). */
export function totalBytesOf(contentRange: string | null, fallback: number): number {
  const total = Number(/\/(\d+)\s*$/.exec(contentRange ?? '')?.[1]);
  return Number.isFinite(total) && total > 0 ? total : fallback;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Hands a file to the browser to save under a name. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // After the click has started the download
  setTimeout(() => URL.revokeObjectURL(url));
}
