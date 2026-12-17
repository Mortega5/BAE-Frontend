import { HttpClient, HttpEvent } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

/** What the file service knows about a file, as the proxy answers it. */
export interface StoredFile {
  fileId: string;
  /** Where the file is read from; reading it still needs the access its product sells. */
  url?: string;
  checksum?: string;
  size?: number;
  mimeType?: string;
  originalName?: string;
  visibility?: 'private' | 'public';
}

/** Where the owner reads the file of a dataset, whatever its visibility: through the proxy, which checks the file is theirs.
 * It answers ranges, so a part of it can be asked for. */
export function fileContentUrl(fileId: string): string {
  return `${environment.BASE_URL}/file/${encodeURIComponent(fileId)}/content`;
}

/** The files the proxy keeps for the organization. What a file is for (a dataset and its product) is written by the portal,
 * as any other specification: the proxy only keeps the file behind its owner and checks that what names a file is theirs. */
@Injectable({
  providedIn: 'root'
})
export class FileService {
  private http = inject(HttpClient);

  private readonly API = `${environment.BASE_URL}/file`;

  /** The visibility goes before the file: the proxy rejects the request otherwise (FormData keeps insertion order).
   * Emits HttpEvents so the caller can show upload progress; the last one is the HttpResponse<StoredFile>. */
  upload(file: File, visibility: 'private' | 'public' = 'private'): Observable<HttpEvent<StoredFile>> {
    const form = new FormData();
    form.append('visibility', visibility);
    form.append('file', file);
    return this.http.post<StoredFile>(this.API, form, { reportProgress: true, observe: 'events' });
  }

  get(fileId: string): Observable<StoredFile> {
    return this.http.get<StoredFile>(`${this.API}/${encodeURIComponent(fileId)}`);
  }

  /** Only the file goes in the body. The id and the address stay, so what names the file does not change. */
  replace(fileId: string, file: File): Observable<HttpEvent<StoredFile>> {
    const form = new FormData();
    form.append('file', file);
    return this.http.put<StoredFile>(`${this.API}/${encodeURIComponent(fileId)}`, form, { reportProgress: true, observe: 'events' });
  }

  remove(fileId: string): Observable<void> {
    return this.http.delete<void>(`${this.API}/${encodeURIComponent(fileId)}`);
  }
}
