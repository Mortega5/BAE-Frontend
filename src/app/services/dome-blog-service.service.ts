import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { HttpParams } from '@angular/common/http';
import { lastValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';
import {LocalStorageService} from "./local-storage.service";

export type DomeBlogContentType = 'blog' | 'news' | 'faq';

/** A blog, news or FAQ entry as the blog API returns it. */
export interface DomeBlogEntry {
  _id?: string;
  contentType?: string;
  title: string;
  slug?: string;
  featuredImage?: unknown;
  metaDescription?: string;
  excerpt?: string;
  tags?: unknown;
  author?: string;
  date?: string | number;
  content: string;
  [key: string]: unknown;
}

export interface DomeBlogEntryQuery {
  contentType?: DomeBlogContentType;
  page?: number;
  limit?: number;
}

@Injectable({
  providedIn: 'root'
})
export class DomeBlogServiceService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);

  public static BASE_URL: string = environment.BASE_URL;

  createBlogEntry(feedback: Record<string, unknown>) {
    const url = `${DomeBlogServiceService.BASE_URL}/domeblog`;
    return this.http.post<unknown>(url, feedback);
  }

  getBlogEntries(query?: DomeBlogEntryQuery){
    const url = `${DomeBlogServiceService.BASE_URL}/domeblog`;
    let params = new HttpParams();
    if (query?.contentType) {
      params = params.set('contentType', query.contentType);
    }
    if (query?.page) {
      params = params.set('page', query.page);
    }
    if (query?.limit) {
      params = params.set('limit', query.limit);
    }
 
    return lastValueFrom(this.http.get<unknown>(url, { params }));
  }

  getBlogEntryById(id: string){
    const url = `${DomeBlogServiceService.BASE_URL}/domeblog/${id}`;
 
    return lastValueFrom(this.http.get<DomeBlogEntry>(url));
  }

  updateBlogEntry(body: Record<string, unknown>, id: string){
    const url = `${DomeBlogServiceService.BASE_URL}/domeblog/${id}`;
 
    return lastValueFrom(this.http.patch(url, body))
  }

  deleteBlogEntry(id: string){
    const url = `${DomeBlogServiceService.BASE_URL}/domeblog/${id}`;

    return lastValueFrom(this.http.delete(url));
  }
}
