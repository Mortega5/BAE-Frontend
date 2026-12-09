import { HttpClient, HttpEvent, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { lastValueFrom, map, Observable } from 'rxjs';
import { Category, LoginInfo } from '../models/interfaces';
import { environment } from 'src/environments/environment';
import {components} from "../models/product-catalog";
type ProductOffering = components["schemas"]["ProductOffering"];
import {LocalStorageService} from "./local-storage.service";
import moment from 'moment';
import { v4 as uuidv4 } from 'uuid';

@Injectable({
  providedIn: 'root'
})
export class AttachmentServiceService {
  private http = inject(HttpClient);

  public static BASE_URL: string = environment.BASE_URL;

  uploadFile(file:any){
    //POST - El file va en el body de la petición
    const url = `${AttachmentServiceService.BASE_URL}/charging/api/assetManagement/assets/uploadJob`;
    return this.http.post<any>(url, file);
  }

  /** Same upload, but as a stream of HttpEvents (reportProgress) so callers can render upload progress. */
  uploadFileWithProgress(file: any): Observable<HttpEvent<any>> {
    const url = `${AttachmentServiceService.BASE_URL}/charging/api/assetManagement/assets/uploadJob`;
    return this.http.post<any>(url, file, { reportProgress: true, observe: 'events' as const });
  }

  /** Uploads the files that were only picked (deferUpload) and returns the attachments as they are kept: the one value or the list, with a stored
   * attachment (no local `file`) left as it is. Nothing is uploaded until this is called, which is when the form is saved. */
  async uploadPending<T>(value: T): Promise<T> {
    if (Array.isArray(value)) return Promise.all(value.map(item => this.uploadPending(item))) as Promise<T>;
    const local = value as any;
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
