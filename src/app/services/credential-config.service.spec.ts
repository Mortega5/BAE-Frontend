import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'src/environments/environment';
import { CredentialConfigService } from './credential-config.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('CredentialConfigService', () => {
    let service: CredentialConfigService;
    let http: HttpTestingController;
    const url = `${environment.BASE_URL}/credentialConfigs`;
    const body = { name: 'Operator', config: { credentialsType: 'OperatorCredential', claims: [] } };

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [], providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
        service = TestBed.inject(CredentialConfigService);
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('asks for a page, with the order and the kind of credential, and gives the total of the header', async () => {
        const result = service.listPage({ limit: 10, offset: 20, orderBy: 'credentialsType', orderDirection: 'desc' }, { credentialsType: 'Operator' });
        const request = http.expectOne((req) => req.url === url);
        expect(request.request.method).toBe('GET');
        expect(request.request.params.get('limit')).toBe('10');
        expect(request.request.params.get('offset')).toBe('20');
        expect(request.request.params.get('sort')).toBe('-credentialsType');
        expect(request.request.params.get('credentialsType')).toBe('Operator');
        request.flush([{ id: 'a', name: 'A' }], { headers: { 'X-Total-Count': '42' } });

        expect(await result).toEqual({ items: [{ id: 'a', name: 'A' }] as any, total: 42 });
    });

    it('reads all the templates by name, page after page', async () => {
        const result = service.listAll();
        const first = http.expectOne((req) => req.url === url && req.params.get('offset') === '0');
        expect(first.request.params.get('sort')).toBe('name');
        expect(first.request.params.get('limit')).toBe('200');
        first.flush(Array.from({ length: 200 }, (_, index) => ({ id: `a${index}` })), { headers: { 'X-Total-Count': '201' } });
        await Promise.resolve();
        await new Promise((resolve) => setTimeout(resolve));
        const second = http.expectOne((req) => req.url === url && req.params.get('offset') === '200');
        second.flush([{ id: 'last' }], { headers: { 'X-Total-Count': '201' } });

        expect((await result).length).toBe(201);
    });

    it('reads the kinds of credential of the templates', async () => {
        const result = service.types();
        const request = http.expectOne(`${url}/types`);
        expect(request.request.method).toBe('GET');
        request.flush(['A', 'B']);

        expect(await result).toEqual(['A', 'B']);
    });

    it('reads one template by its id, encoded', async () => {
        const result = service.get('a/b');
        const request = http.expectOne(`${url}/a%2Fb`);
        expect(request.request.method).toBe('GET');
        request.flush({ id: 'a/b', name: 'A' });

        expect((await result).id).toBe('a/b');
    });

    it('makes a template with POST and the form as the body', async () => {
        const result = service.create(body);
        const request = http.expectOne(url);
        expect(request.request.method).toBe('POST');
        expect(request.request.body).toEqual(body);
        request.flush({ id: 'a', ...body, version: 1 });

        expect((await result).version).toBe(1);
    });

    it('replaces a template with PUT, whole, and encodes the id', async () => {
        const result = service.replace('a/b', body);
        const request = http.expectOne(`${url}/a%2Fb`);
        expect(request.request.method).toBe('PUT');
        expect(request.request.body).toEqual(body);
        request.flush({ id: 'a/b', ...body, version: 2 });

        expect((await result).version).toBe(2);
    });

    it('removes a template with DELETE', async () => {
        const result = service.remove('a');
        const request = http.expectOne(`${url}/a`);
        expect(request.request.method).toBe('DELETE');
        request.flush(null, { status: 204, statusText: 'No Content' });

        await expect(result).resolves.not.toThrow();
    });
});
