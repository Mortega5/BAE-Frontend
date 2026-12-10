import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject, Input, OnChanges, OnDestroy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription, finalize } from 'rxjs';
import { AttachmentServiceService, FileInfo } from 'src/app/services/attachment-service.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';

/** The file that the charging backend keeps for an asset, with what it is and a button to download it. */
@Component({
  selector: 'app-managed-file',
  standalone: true,
  imports: [TranslatePipe, ButtonComponent],
  templateUrl: './managed-file.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ManagedFileComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) fileId = '';
  file?: FileInfo;
  fileName = '';
  loading = false;
  loadError = false;
  downloading = false;
  downloadError = false;
  private metadataRequest?: Subscription;
  private downloadRequest?: Subscription;
  private downloadUrl?: string;

  private readonly attachments = inject(AttachmentServiceService);
  private readonly cdr = inject(ChangeDetectorRef);

  ngOnChanges(): void {
    this.loadFile();
  }

  loadFile(): void {
    this.metadataRequest?.unsubscribe();
    this.downloadRequest?.unsubscribe();
    this.revokeDownloadUrl();
    this.file = undefined;
    this.fileName = '';
    this.loadError = false;
    this.downloadError = false;
    this.loading = !!this.fileId;
    this.cdr.markForCheck();
    if (!this.fileId) return;
    this.metadataRequest = this.attachments.getFileInfo(this.fileId)
      .pipe(finalize(() => { this.loading = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: file => {
          this.file = file;
          try {
            const path = new URL(file.location, 'http://charging.local').pathname;
            this.fileName = decodeURIComponent(path.substring(path.lastIndexOf('/') + 1));
          } catch {
            this.fileName = '';
          }
        },
        error: () => this.loadError = true
      });
  }

  download(): void {
    if (!this.file || this.downloading) return;
    this.downloadError = false;
    this.downloading = true;
    this.cdr.markForCheck();
    // A location that is not valid is a download that fails and can be tried again, not an error of the page
    try {
      this.downloadRequest = this.attachments.downloadManagedFile(this.file)
        .pipe(finalize(() => { this.downloading = false; this.cdr.markForCheck(); }))
        .subscribe({
          next: blob => {
            this.revokeDownloadUrl();
            this.downloadUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = this.downloadUrl;
            link.download = this.fileName || 'download';
            link.click();
          },
          error: () => this.downloadError = true
        });
    } catch {
      this.downloading = false;
      this.downloadError = true;
    }
  }

  ngOnDestroy(): void {
    this.metadataRequest?.unsubscribe();
    this.downloadRequest?.unsubscribe();
    this.revokeDownloadUrl();
  }

  private revokeDownloadUrl(): void {
    if (this.downloadUrl) URL.revokeObjectURL(this.downloadUrl);
    this.downloadUrl = undefined;
  }
}
