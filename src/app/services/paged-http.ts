import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { applySort, PageRequest, PageResult } from 'src/app/models/pagination.model';

/**
 * GET of a list that the proxy pages (`limit`, `offset` and `sort`, with `-` before the field to go down) as the shape that the paginated
 * tables take: the request of the table becomes the query, the filters that have a value are added to it, and the total is the one of
 * `X-Total-Count` (the number of items that came, when the answer has none).
 */
export async function pagedGet<T>(
  http: HttpClient,
  url: string,
  params: PageRequest,
  filters: Record<string, unknown> = {},
): Promise<PageResult<T>> {
  const query: Record<string, string | number | boolean | readonly (string | number | boolean)[]> = { limit: params.limit, offset: params.offset };
  applySort(params, query);
  for (const [key, value] of Object.entries(filters)) {
    // A filter that was cleared is not sent
    if (value !== undefined && value !== null && value !== '') query[key] = value as string | number | boolean | readonly (string | number | boolean)[];
  }
  const response = await firstValueFrom(
    http.get<T[]>(url, { params: new HttpParams({ fromObject: query }), observe: 'response' }),
  );
  const items = response.body ?? [];
  return { items, total: Number(response.headers.get('X-Total-Count') ?? items.length) };
}
