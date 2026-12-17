import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from 'src/environments/environment';

/**
 * What the visual ODRL editor takes from the portal: the mappings, that is, what a policy can use (the actions, operators, operands...) at the
 * PAP of the contract manager, or at that of the remote contract management of the organisation. They are read with the portal's own HTTP
 * client, so the session and the organisation the user acts for are the ones of every other call, and given to the editor in its `mappings`
 * property, so that it does not ask for them itself.
 */
@Injectable({ providedIn: 'root' })
export class OdrlEditorMappings {
  private readonly http = inject(HttpClient);
  private cached: Record<string, Promise<Record<string, unknown>> | undefined> = {};

  /** Read once while the page lives, for each PAP (`local` is the marketplace's own, whatever contract management the organisation has); a failure is tried again next time. */
  read(local = false): Promise<Record<string, unknown>> {
    const key = String(local);
    this.cached[key] ??= firstValueFrom(
      this.http.get<Record<string, unknown>>(`${environment.BASE_URL}/policyTemplates/mappings`, { params: local ? { local: true } : {} }),
    ).catch((error) => {
      this.cached[key] = undefined;
      throw error;
    });
    return this.cached[key]!;
  }
}
