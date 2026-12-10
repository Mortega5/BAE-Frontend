import { HttpClient, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PluginInfo } from 'src/app/models/asset-type.model';
import { environment } from 'src/environments/environment';

/** The plugins of the platform, which are the types of asset that services and resources can be of. An administrator installs and removes them. */
@Injectable({ providedIn: 'root' })
export class PluginManagementService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.BASE_URL}${environment.CHARGING}/api/assetManagement/assetTypes`;

  listPlugins(): Observable<PluginInfo[]> {
    return this.http.get<PluginInfo[]>(this.url);
  }

  deletePlugin(pluginId: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${encodeURIComponent(pluginId)}`);
  }

  installPlugin(file: File): Observable<HttpResponse<PluginInfo>> {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.http.post<PluginInfo>(`${this.url}/installJob`, body, { observe: 'response', headers: { Accept: 'application/json' } });
  }
}
