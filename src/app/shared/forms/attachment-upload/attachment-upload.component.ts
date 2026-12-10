
import { HttpClient, HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { Component, EventEmitter, Input, Output, forwardRef, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCloudArrowUp, faFile, faSpinnerThird } from '@fortawesome/pro-solid-svg-icons';
import { lastValueFrom } from 'rxjs';
import { v4 as uuidv4 } from 'uuid';
import { AttachmentServiceService } from 'src/app/services/attachment-service.service';
import { NotificationService } from 'src/app/services/notification.service';
import { environment } from 'src/environments/environment';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { PREVIEW_MAX_BYTES, previewOfBlob, saveBlob, TextPreview, totalBytesOf } from 'src/app/shared/text-preview/text-preview';
import { TextPreviewModalComponent } from 'src/app/shared/text-preview/text-preview-modal.component';

export interface UploadedAttachment {
  name: string;
  url: string;
  attachmentType: string;
  /** The picked file itself, only set in deferUpload mode (nothing was uploaded yet). */
  file?: File;
}

/** Drag-and-drop file upload, in the same visual language as the app's existing
 * attachment drop zones (create/update-product-spec). Single or multi-file, with a
 * configurable accept filter and drop/select label texts.
 *
 * The drop zone is plain HTML5 (`dragover`/`dragleave`/`drop` on a div plus a hidden
 * `<input type="file">` behind the "select" button), no third-party library:
 * - folders dropped on the zone are ignored; only files are taken.
 * - a single-file zone (`multiple` false) takes the first file only.
 * - the zone is inert while an upload or image check runs, and hidden when readonly.
 * - while a drag hovers it, it gets the `is-dragging` class (highlighted border).
 * Theme: border colours are the `--attachment-drop-*` tokens declared in styles.css, read by
 * the `.attachment-dropzone` class in this component's css; a theme overrides the tokens. */
@Component({
    selector: 'app-attachment-upload',
    imports: [TranslatePipe, FaIconComponent, ButtonComponent, TextPreviewModalComponent],
    templateUrl: './attachment-upload.component.html',
    styleUrl: './attachment-upload.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => AttachmentUploadComponent),
            multi: true,
        },
    ]
})
export class AttachmentUploadComponent implements ControlValueAccessor {
  private readonly cdr = inject(ChangeDetectorRef);
  private http = inject(HttpClient);
  private attachmentService = inject(AttachmentServiceService);
  private notificationService = inject(NotificationService);

  /** File type filter passed straight to the native picker/drop zone, e.g. 'image/*', '.pdf,.docx'. */
  @Input() accept = '*/*';
  @Input() multiple = false;
  @Input() readonly = false;
  @Input() maxFileSize: number = environment.MAX_FILE_SIZE;
  @Input() dropLabel = 'FORMS.ATTACHMENT._drop_label';
  @Input() selectLabel = 'FORMS.ATTACHMENT._select_label';
  @Input() dataCy?: string;
  /** Keep picked files local instead of uploading them to the media service right away: the
   * value carries the `File` (and a local preview URL) so the caller uploads it on save. */
  @Input() deferUpload = false;
  /** Clicking a file opens its start, raw, in a modal with a download button: for text files. A file still local
   * (`deferUpload`) is read in the browser; one already stored is read at its `url`. */
  @Input() previewable = false;
  /** Also check that the picked file really decodes as an image (not just that its name/MIME says so). */
  @Input() validateImage = false;
  @Output() filesChange = new EventEmitter<UploadedAttachment | UploadedAttachment[] | null>();

  /** Plain, forms-independent binding — mirrors app-search-select's `[selected]`. */
  @Input()
  set files(value: UploadedAttachment | UploadedAttachment[] | null | undefined) {
    this.attachments = this.normalize(value);
  }

  attachments: UploadedAttachment[] = [];
  previewing: UploadedAttachment | null = null;
  preview: TextPreview | null = null;
  previewError: string | null = null;
  downloading = false;
  uploading = false;
  /** True while a picked image is being decoded to check it is a real image. */
  private checking = false;
  uploadProgress: number | null = null;
  errorMessage: string | null = null;

  private isDisabled = false;
  private onChange: (value: UploadedAttachment | UploadedAttachment[] | null) => void = () => { };
  private onTouched: () => void = () => { };
  private errorTimeout: ReturnType<typeof setTimeout> | undefined;
  private readonly filenameRegex = /^[A-Za-z0-9_.-]+$/;

  /** The tile opens the preview when the field is `previewable` and there is something to read: the local file or its `url`. */
  canPreview(att: UploadedAttachment): boolean {
    return this.previewable && !!(att.file || att.url);
  }

  /**
   * Opens the preview: reads the start of the file as raw text. A file that is still local is read in the browser; one that is already
   * stored is asked for its first bytes (a range) at its `url`, which must be readable with the session's token.
   */
  async openPreview(att: UploadedAttachment): Promise<void> {
    this.previewing = att;
    this.preview = null;
    this.previewError = null;
    try {
      const preview = att.file ? await previewOfBlob(att.file) : await this.readStoredStart(att.url);
      // Closed or changed to another file while it was being read
      if (this.previewing === att) this.preview = preview;
    } catch {
      if (this.previewing === att) this.previewError = 'FORMS.TEXT_PREVIEW._error';
    } finally {
      this.cdr.markForCheck();
    }
  }

  private async readStoredStart(url: string): Promise<TextPreview> {
    const response = await lastValueFrom(this.http.get(url, {
      headers: { Range: `bytes=0-${PREVIEW_MAX_BYTES - 1}` },
      responseType: 'blob',
      observe: 'response',
    }));
    const blob = response.body as Blob;
    // A 206 carries the size of the whole file in Content-Range; a 200 is the whole file
    return previewOfBlob(blob, totalBytesOf(response.headers.get('Content-Range'), blob.size));
  }

  /** The file of the modal, saved whole: the local one from memory, a stored one asked for at its url. */
  async downloadPreviewed(): Promise<void> {
    const att = this.previewing;
    if (!att || this.downloading) return;
    if (att.file) {
      saveBlob(att.file, att.name);
      return;
    }
    this.downloading = true;
    try {
      saveBlob(await lastValueFrom(this.http.get(att.url, { responseType: 'blob' })), att.name);
    } catch {
      this.notificationService.showError('FORMS.TEXT_PREVIEW._download_error');
    } finally {
      this.downloading = false;
      this.cdr.markForCheck();
    }
  }

  closePreview(): void {
    this.previewing = null;
    this.preview = null;
    this.previewError = null;
  }

  get isReadonly(): boolean {
    return this.readonly || this.isDisabled;
  }

  /** Hide the drop zone once a single-file field already has its one attachment. */
  get canAddMore(): boolean {
    return this.multiple || this.attachments.length === 0;
  }

  isImage(attachment: UploadedAttachment): boolean {
    return !!attachment.attachmentType?.startsWith('image/');
  }

  fileExtension(attachment: UploadedAttachment): string {
    const match = /\.([a-zA-Z0-9]+)$/.exec(attachment.name ?? '');
    return match ? match[1].toUpperCase() : '';
  }

  readonly faCloudArrowUp = faCloudArrowUp;
  readonly faSpinnerThird = faSpinnerThird;
  readonly faFile = faFile;

  /** True while a drag is hovering the drop zone, to highlight it. */
  dragging = false;

  /** The drop zone is inert while an upload or an image check is running. */
  get dropDisabled(): boolean {
    return this.uploading || this.checking;
  }

  onDragOver(event: DragEvent): void {
    // preventDefault is what makes the zone a valid drop target (and stops the browser opening the file)
    event.preventDefault();
    if (this.dropDisabled) return;
    this.dragging = true;
  }

  onDragLeave(event: DragEvent): void {
    // dragleave also fires when the pointer moves onto a child element: only clear when it truly leaves the zone
    const zone = event.currentTarget as HTMLElement;
    if (event.relatedTarget instanceof Node && zone.contains(event.relatedTarget)) return;
    this.dragging = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragging = false;
    const transfer = event.dataTransfer;
    if (!transfer) return;
    // Folders are skipped, as they always were: they show up as entries that are not files
    const files = Array.from(transfer.items ?? [])
      .filter(item => item.kind === 'file' && item.webkitGetAsEntry?.()?.isFile !== false)
      .map(item => item.getAsFile())
      .filter((file): file is File => !!file);
    this.dropped(files.length > 0 || transfer.items?.length ? files : Array.from(transfer.files));
  }

  /** The native picker (`<input type="file">`) selection. */
  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.dropped(Array.from(input.files ?? []));
    // Reset so picking the same file again still fires `change`
    input.value = '';
  }

  dropped(files: File[]): void {
    if (this.isReadonly || this.dropDisabled) return;
    // A single-file zone only takes one file, like the picker would
    for (const file of this.multiple ? files : files.slice(0, 1)) {
      this.handleFile(file);
    }
  }

  private handleFile(file: File): void {
    if (!this.isAcceptedType(file)) {
      this.showInlineUploadError('FORMS.ATTACHMENT._invalid_type');
      return;
    }
    if (file.size > this.maxFileSize) {
      this.showInlineUploadError('FORMS.ATTACHMENT._too_large');
      return;
    }
    if (!this.validateImage) {
      this.processFile(file);
      return;
    }
    this.checking = true;
    this.decodesAsImage(file).then(valid => {
      this.checking = false;
      if (valid) this.processFile(file);
      else this.showInlineUploadError('FORMS.ATTACHMENT._invalid_image');
      this.cdr.markForCheck();
    });
  }

  /** The browser can decode it as an image; non-SVG images must also have a real size
   * (SVGs without explicit dimensions legitimately report 0). */
  private decodesAsImage(file: File): Promise<boolean> {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    return image.decode()
      .then(() => file.type === 'image/svg+xml' || (image.naturalWidth > 0 && image.naturalHeight > 0))
      .catch(() => false)
      .finally(() => URL.revokeObjectURL(url));
  }

  private processFile(file: File): void {
    if (this.deferUpload) {
      const local: UploadedAttachment = { name: file.name, url: URL.createObjectURL(file), attachmentType: file.type, file };
      this.attachments.filter(a => a.file).forEach(a => this.multiple || URL.revokeObjectURL(a.url));
      this.attachments = this.multiple ? [...this.attachments, local] : [local];
      this.emitChange();
      return;
    }

    const name = `${uuidv4()}_${file.name}`;
    if (!this.filenameRegex.test(name)) {
      this.showInlineUploadError('FORMS.ATTACHMENT._invalid_name');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e: ProgressEvent<FileReader>) => {
      const base64String: string = (e.target?.result as string).split(',')[1];
      const fileBody = {
        content: { name, data: base64String },
        contentType: file.type,
        isPublic: true,
      };
      this.uploading = true;
      this.uploadProgress = 0;
      this.cdr.markForCheck();
      this.attachmentService.uploadFileWithProgress(fileBody).subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            this.uploadProgress = Math.round((100 * event.loaded) / event.total);
          } else if (event.type === HttpEventType.Response) {
            this.uploading = false;
            this.uploadProgress = null;
            const data = event.body;
            const uploaded: UploadedAttachment = { name: file.name, url: data?.content ?? '', attachmentType: file.type };
            this.attachments = this.multiple ? [...this.attachments, uploaded] : [uploaded];
            this.emitChange();
            this.notificationService.showSuccess('FORMS.ATTACHMENT._upload_success');
          }
          this.cdr.markForCheck();
        },
        error: (error: HttpErrorResponse) => {
          this.uploading = false;
          this.uploadProgress = null;
          this.notificationService.showError(
            this.isSizeError(error) ? 'FORMS.ATTACHMENT._too_large' : 'FORMS.ATTACHMENT._upload_error',
            { details: error?.error?.error || error?.error?.message || error?.message }
          );
          this.cdr.markForCheck();
        },
      });
    };
    reader.readAsDataURL(file);
  }

  /** A 413, or the 400 some backends (Django, Express) answer when the request body exceeds their limit. */
  private isSizeError(error: HttpErrorResponse): boolean {
    if (error?.status === 413) return true;
    if (error?.status !== 400) return false;
    const body = error?.error;
    const reason = typeof body === 'string'
      ? body
      : [body?.error, body?.message, body?.detail].filter(v => typeof v === 'string').join(' ');
    return /DATA_UPLOAD_MAX_MEMORY_SIZE|RequestDataTooBig|Request body exceeded|(?:request (?:body|entity)|payload) (?:is )?too large/i.test(reason);
  }

  private isAcceptedType(file: File): boolean {
    const accept = (this.accept || '*/*').trim();
    if (!accept || accept === '*/*' || accept === '*') return true;
    return accept.split(',').map(a => a.trim()).some(pattern => {
      if (!pattern) return false;
      if (pattern.startsWith('.')) return file.name.toLowerCase().endsWith(pattern.toLowerCase());
      if (pattern.endsWith('/*')) return file.type.startsWith(pattern.slice(0, -1));
      return file.type === pattern;
    });
  }

  remove(attachment: UploadedAttachment): void {
    if (this.isReadonly) return;
    if (attachment.file) URL.revokeObjectURL(attachment.url);
    this.attachments = this.attachments.filter(a => a !== attachment);
    this.emitChange();
  }

  private showInlineUploadError(key: string): void {
    this.errorMessage = key;
    this.cdr.markForCheck();
    if (this.errorTimeout) clearTimeout(this.errorTimeout);
    this.errorTimeout = setTimeout(() => {
      this.errorMessage = null;
      this.cdr.markForCheck();
    }, 3000);
  }

  private emitChange(): void {
    const value = this.multiple ? this.attachments : (this.attachments[0] ?? null);
    this.onChange(value);
    this.onTouched();
    this.filesChange.emit(value);
  }

  writeValue(value: UploadedAttachment | UploadedAttachment[] | null | undefined): void {
    this.attachments = this.normalize(value);
    // The forms API calls this from outside the view: OnPush does not notice it
    this.cdr.markForCheck();
  }

  private normalize(value: UploadedAttachment | UploadedAttachment[] | null | undefined): UploadedAttachment[] {
    if (!value) return [];
    return Array.isArray(value) ? value : [value];
  }

  registerOnChange(fn: (value: UploadedAttachment | UploadedAttachment[] | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled = isDisabled;
    this.cdr.markForCheck();
  }
}
