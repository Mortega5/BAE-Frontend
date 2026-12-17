import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { PolicyTemplateService } from './policy-template.service';

/** Lets what waits for an answer go on: a request that failed is asked again only after this. */
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

describe('PolicyTemplateService', () => {
  let service: PolicyTemplateService;
  let http: HttpTestingController;
  const url = `${environment.BASE_URL}/policyTemplates`;
  const body = { name: 'Read only', odrl: { '@type': 'odrl:Policy' }, placeholders: [] };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(PolicyTemplateService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('asks for a page and gives the total of the header', async () => {
    const result = service.listPage({ limit: 10, offset: 20 });
    const request = http.expectOne((req) => req.url === url);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('limit')).toBe('10');
    expect(request.request.params.get('offset')).toBe('20');
    request.flush([{ id: 'a', name: 'A' }], { headers: { 'X-Total-Count': '42' } });

    expect(await result).toEqual({ items: [{ id: 'a', name: 'A' }] as any, total: 42 });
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

  it('asks for all of them, page after page, with no filter', async () => {
    const all = service.listAll();
    const request = http.expectOne((req) => req.url === url);
    expect(request.request.params.keys().sort()).toEqual(['limit', 'offset', 'sort']);
    request.flush([], { headers: { 'X-Total-Count': '0' } });
    expect(await all).toEqual([]);
  });
  describe('duplicate', () => {
    const source = {
      ...body, id: 'a1', description: 'About it', editable: false, naturalLanguage: 'Text',
    };
    const copyForm = { name: 'Read only (copy)', description: 'About it', odrl: body.odrl, placeholders: [], naturalLanguage: 'Text' };

    it('makes the same content under the name given, without what is of the original', async () => {
      const copy = service.duplicate(source, (attempt) => `Read only (copy${attempt === 1 ? '' : ' ' + attempt})`);
      const post = http.expectOne(url);
      expect(post.request.method).toBe('POST');
      expect(post.request.body).toEqual(copyForm);
      post.flush({ id: 'c1', ...copyForm });

      expect((await copy).id).toBe('c1');
    });

    it('asks the next name while the proxy says that one is taken, and gives up at the limit', async () => {
      const copy = service.duplicate(source, (attempt) => `Name ${attempt}`);
      http.expectOne(url).flush({ error: 'taken' }, { status: 409, statusText: 'Conflict' });
      await tick();
      const second = http.expectOne(url);
      expect(second.request.body.name).toBe('Name 2');
      second.flush({ id: 'c2', ...copyForm });

      expect((await copy).id).toBe('c2');

      const hopeless = service.duplicate(source, (attempt) => `Name ${attempt}`);
      const rejection = expect(hopeless).rejects.toBeDefined();
      for (let attempt = 1; attempt <= 20; attempt++) {
        await tick();
        http.expectOne(url).flush({ error: 'taken' }, { status: 409, statusText: 'Conflict' });
      }
      await rejection;
    });

    it('does not go on with another name when it failed for another reason', async () => {
      const copy = service.duplicate(source, (attempt) => `Name ${attempt}`);
      const rejection = expect(copy).rejects.toBeDefined();
      http.expectOne(url).flush({ error: 'down' }, { status: 500, statusText: 'Server Error' });

      await rejection;
      http.expectNone(url);
    });
  });
});
