import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { PolicyTemplateService } from './policy-template.service';

describe('PolicyTemplateService', () => {
  let service: PolicyTemplateService;
  let http: HttpTestingController;
  const url = `${environment.BASE_URL}/policyTemplates`;
  const body = { name: 'Read only', odrl: { '@type': 'odrl:Policy' }, placeholders: [], appliesTo: ['api' as const] };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(PolicyTemplateService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for a page, with the order and the search by name, and gives the total of the header', async () => {
    const result = service.listPage({ limit: 10, offset: 20, orderBy: 'name', orderDirection: 'desc' }, { q: 'read' });
    const request = http.expectOne((req) => req.url === url);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('limit')).toBe('10');
    expect(request.request.params.get('offset')).toBe('20');
    expect(request.request.params.get('sort')).toBe('-name');
    expect(request.request.params.get('q')).toBe('read');
    request.flush([{ id: 'a', name: 'A' }], { headers: { 'X-Total-Count': '42' } });

    expect(await result).toEqual({ items: [{ id: 'a', name: 'A' }] as any, total: 42 });
  });

  it('does not send a search that was cleared', async () => {
    const result = service.listPage({ limit: 10, offset: 0 }, { q: '' });
    const request = http.expectOne((req) => req.url === url);
    expect(request.request.params.has('q')).toBeFalse();
    request.flush([], { headers: { 'X-Total-Count': '0' } });

    expect((await result).total).toBe(0);
  });

  it('says that the list changed after it makes, replaces or removes one, and not when it only reads', async () => {
    let changes = 0;
    service.changes.subscribe(() => changes++);

    const read = service.get('a1');
    http.expectOne(`${url}/a1`).flush({ id: 'a1', ...body });
    await read;
    expect(changes).toBe(0);

    const made = service.create(body);
    http.expectOne(url).flush({ id: 'a1', ...body });
    await made;
    const replaced = service.replace('a1', body);
    http.expectOne(`${url}/a1`).flush({ id: 'a1', ...body });
    await replaced;
    const removed = service.remove('a1');
    http.expectOne(`${url}/a1`).flush(null);
    await removed;

    expect(changes).toBe(3);
  });

  it('makes, reads, replaces whole and removes a policy at its own route', async () => {
    const made = service.create(body);
    const post = http.expectOne(url);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual(body);
    post.flush({ id: 'a1', ...body });
    await made;

    const read = service.get('a/1');
    http.expectOne(`${url}/a%2F1`).flush({ id: 'a/1', ...body });
    await read;

    const replaced = service.replace('a1', body);
    const put = http.expectOne(`${url}/a1`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(body);
    put.flush({ id: 'a1', ...body });
    await replaced;

    const removed = service.remove('a1');
    const del = http.expectOne(`${url}/a1`);
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
    await removed;
  });
});
