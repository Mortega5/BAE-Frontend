import { HttpClient, HttpEvent } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { lastValueFrom, Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { v4 as uuidv4 } from 'uuid';

/** What the charging backend says about the file of an asset (a plugin keeps the file of a service or a resource there). */
export interface FileInfo {
  id: string;
  contentType: string;
  location: string;
}

export interface ManagedFileUpload {
  id: string;
  href: string;
  content: string;
  contentType: string;
}

/** Body of an upload job: the file content as base64 plus how it is published. */
export interface UploadJob {
  content: { name: string; data: string };
  contentType: string;
  isPublic: boolean;
}

/** An attachment as a form keeps it: when it has a local `file` it is still to be uploaded. */
interface PendingAttachment {
  file?: File;
  url?: unknown;
  name?: string;
  attachmentType?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AttachmentServiceService {
  private http = inject(HttpClient);

  public static BASE_URL: string = environment.BASE_URL;

  uploadFile(file: UploadJob){
    //POST - El file va en el body de la petición
    const url = `${AttachmentServiceService.BASE_URL}/charging/api/assetManagement/assets/uploadJob`;
    return this.http.post<{ content: string }>(url, file);
  }

  /** Uploads a file as an asset of the charging backend, which keeps it and gives back its id; the proxy sends the multipart on as it comes. */
  uploadManagedFile(file: File, metadata: { contentType: string; isPublic: boolean }): Observable<ManagedFileUpload> {
    const body = new FormData();
    body.append('file', file, file.name);
    body.append('json', JSON.stringify(metadata));
    return this.http.post<ManagedFileUpload>(`${AttachmentServiceService.BASE_URL}/charging/api/assetManagement/assets/uploadJob`, body);
  }

  getFileInfo(id: string): Observable<FileInfo> {
    return this.http.get<FileInfo>(`${AttachmentServiceService.BASE_URL}/charging/api/assetManagement/assets/${encodeURIComponent(id)}`);
  }

  /** The bytes of a managed file. The location may use the internal host name of the charging backend, so only its path is used, through our
   * own base, where the interceptor gives the request the session of the user. */
  downloadManagedFile(file: FileInfo): Observable<Blob> {
    const location = new URL(file.location, 'http://charging.local');
    if (!location.pathname.startsWith('/charging/media/assets/')) {
      throw new Error('Invalid managed file location');
    }
    return this.http.get(`${AttachmentServiceService.BASE_URL}${location.pathname}${location.search}`, { responseType: 'blob' });
  }

  /** Same upload, but as a stream of HttpEvents (reportProgress) so callers can render upload progress. */
  uploadFileWithProgress(file: unknown): Observable<HttpEvent<{ content: string }>> {
    const url = `${AttachmentServiceService.BASE_URL}/charging/api/assetManagement/assets/uploadJob`;
    return this.http.post<{ content: string }>(url, file, { reportProgress: true, observe: 'events' as const });
  }

  /** Uploads the files that were only picked (deferUpload) and returns the attachments as they are kept: the one value or the list, with a stored
   * attachment (no local `file`) left as it is. Nothing is uploaded until this is called, which is when the form is saved. */
  async uploadPending<T>(value: T): Promise<T> {
    if (Array.isArray(value)) return Promise.all(value.map(item => this.uploadPending(item))) as Promise<T>;
    const local = value as PendingAttachment | null | undefined;
    if (!local?.file) return value;
    const { file, ...rest } = local;
    const url = await this.uploadLocalFile(file as File);
    if (typeof local.url === 'string' && local.url.startsWith('blob:')) URL.revokeObjectURL(local.url);
    return { ...rest, name: local.name ?? file.name, attachmentType: local.attachmentType || file.type, url } as T;
  }

  /** Uploads one picked file as a public asset and resolves with the url the media service gives it. The stored name is made safe and unique,
   * and what the seller sees keeps the name the file had. */
  async uploadLocalFile(file: File): Promise<string> {
    const name = `${uuidv4()}_${file.name.replace(/[^A-Za-z0-9_.-]/g, '_')}`;
    const data = await this.readAsBase64(file);
    const response = await lastValueFrom(this.uploadFile({ content: { name, data }, contentType: file.type, isPublic: true }));
    return response.content;
  }

  private readAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
}
