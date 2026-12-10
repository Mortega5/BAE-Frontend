import { UploadedAttachment } from 'src/app/shared/forms/attachment-upload/attachment-upload.component';
import { AttachmentServiceService } from 'src/app/services/attachment-service.service';

/** What an attachment field reports of each file: all the compliance fields need of it. */
export type PickedFile = Pick<UploadedAttachment, 'name' | 'url'> & { file?: File };

/** The files a seller picked in a form and that are not uploaded yet, by the local url they are known by until then. The compliance fields keep only
 * the url of each file (it is what the characteristic stores), so the file itself is remembered here and uploaded when the product is saved. */
export class PendingFiles {
  private readonly files = new Map<string, File>();

  /** Remembers the files of what an attachment field reported (one value, a list, or nothing). */
  remember(value: PickedFile | PickedFile[] | null | undefined): void {
    for (const item of [value].flat()) {
      if (item?.file && item.url) this.files.set(item.url, item.file);
    }
  }

  has(url: string | undefined): boolean {
    return !!url && this.files.has(url);
  }

  /** The url the file is kept at: the one it has when it was already uploaded, or the one it is given now. */
  async resolve(url: string, attachments: AttachmentServiceService): Promise<string> {
    const file = this.files.get(url);
    if (!file) return url;
    const stored = await attachments.uploadLocalFile(file);
    this.files.delete(url);
    URL.revokeObjectURL(url);
    return stored;
  }
}
