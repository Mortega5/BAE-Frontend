import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpEventType, HttpResponse } from '@angular/common/http';
import { lastValueFrom, of, throwError, toArray } from 'rxjs';
import { Dataset, datasetFileUrl, datasetAcceptedFormats, datasetFormat, datasetPolicyUid, datasetSize, DatasetService } from './dataset.service';
import { FileService, StoredFile } from './file.service';
import { LocalStorageService } from './local-storage.service';
import { ProductSpecServiceService } from './product-spec-service.service';
import { ServiceSpecServiceService } from './service-spec-service.service';
import { environment } from 'src/environments/environment';

const char = (name: string, value: string) => ({ name, characteristicValueSpecification: [{ value }] });
const PARTY = 'org-1';
type Chars = {
    name: string;
    characteristicValueSpecification: {
        value: unknown;
    }[];
}[];
const charsOf = (body: unknown): Chars => (body as {
    specCharacteristic: Chars;
}).specCharacteristic;

describe('DatasetService', () => {
    let service: DatasetService;
    let files: MockedObject<FileService>;
    let servSpecs: MockedObject<ServiceSpecServiceService>;
    let prodSpecs: MockedObject<ProductSpecServiceService>;
    const stored: StoredFile = { fileId: 'f-1', url: 'https://files.example.org/private/f-1', checksum: 'sha256:x', size: 12, mimeType: 'text/csv', originalName: 'a.csv', visibility: 'private' };
    const fileSpec = (overrides: any = {}) => ({
        id: 'urn:ngsi-ld:service-specification:1', name: 'DS', version: '1.0', lifecycleStatus: 'Launched', relatedParty: [{ id: PARTY, role: 'Seller' }],
        specCharacteristic: [char('fileId', 'f-1'), char('filename', 'a.csv'), char('visibility', 'private')], ...overrides,
    });
    const urlSpec = (url = 'https://dsp.example.org/data/a', overrides: any = {}) => ({
        id: 'urn:ngsi-ld:service-specification:2', name: 'URL', version: '1.0', lifecycleStatus: 'Launched', relatedParty: [{ id: PARTY, role: 'Seller' }],
        specCharacteristic: [char('datasetUrl', url), char('visibility', 'custom')], ...overrides,
    });
    const upload = (...events: any[]) => files.upload.mockReturnValue(of(...events));
    const last = async (source: any) => ((await lastValueFrom(source.pipe(toArray()))) as any[]).pop();

    beforeEach(() => {
        files = {
            upload: vi.fn().mockName("FileService.upload"),
            get: vi.fn().mockName("FileService.get"),
            replace: vi.fn().mockName("FileService.replace"),
            remove: vi.fn().mockName("FileService.remove")
        } as unknown as MockedObject<FileService>;
        servSpecs = {
            getServiceSpecByUserPaged: vi.fn().mockName("ServiceSpecServiceService.getServiceSpecByUserPaged"),
            getServSpecById: vi.fn().mockName("ServiceSpecServiceService.getServSpecById"),
            postServSpec: vi.fn().mockName("ServiceSpecServiceService.postServSpec"),
            updateServSpec: vi.fn().mockName("ServiceSpecServiceService.updateServSpec")
        } as unknown as MockedObject<ServiceSpecServiceService>;
        prodSpecs = {
            getProdSpecsSelling: vi.fn().mockName("ProductSpecServiceService.getProdSpecsSelling")
        } as unknown as MockedObject<ProductSpecServiceService>;
        prodSpecs.getProdSpecsSelling.mockResolvedValue([]);
        TestBed.configureTestingModule({
            providers: [
                { provide: FileService, useValue: files },
                { provide: ServiceSpecServiceService, useValue: servSpecs },
                { provide: ProductSpecServiceService, useValue: prodSpecs },
                { provide: LocalStorageService, useValue: { getValidLoginInfo: () => ({ id: 'u', logged_as: 'u', partyId: PARTY }) } },
            ],
        });
        service = TestBed.inject(DatasetService);
    });

    describe('create', () => {
        it('makes a dataset from an address as a service specification the seller owns, launched', async () => {
            servSpecs.postServSpec.mockImplementation((body: any) => of({ id: 'urn:ngsi-ld:service-specification:2', ...body }));

            const event = await last(service.create({ name: 'URL', description: 'd', visibility: 'custom', url: 'https://dsp.example.org/data/a', format: 'NGSI-LD' }));

            const body = vi.mocked(servSpecs.postServSpec).mock.lastCall![0];
            expect(body).toEqual(expect.objectContaining({ name: 'URL', description: 'd', version: '1.0', lifecycleStatus: 'Launched', isBundle: false }));
            expect(body.relatedParty).toEqual([{ id: PARTY, role: environment.SELLER_ROLE, '@referredType': '' }]);
            expect(charsOf(body).map((c: any) => c.name)).toEqual(['datasetUrl', 'visibility', 'datasetFormat']);
            expect(charsOf(body)[2].characteristicValueSpecification[0].value).toBe('NGSI-LD');
            expect(files.upload).not.toHaveBeenCalled();
            expect(event instanceof HttpResponse).toBe(true);
            expect(event.body).toEqual(expect.objectContaining({ id: 'urn:ngsi-ld:service-specification:2', url: 'https://dsp.example.org/data/a', visibility: 'custom', format: 'NGSI-LD' }));
        });

        it('uploads a file first, as private, and then makes its service specification with the file it points at', async () => {
            const progress = { type: HttpEventType.UploadProgress, loaded: 5, total: 10 };
            upload(progress, new HttpResponse<StoredFile>({ body: stored }));
            servSpecs.postServSpec.mockImplementation((body: any) => of({ id: 'urn:ngsi-ld:service-specification:1', ...body }));
            const file = new File(['a,b'], 'a.csv');

            const events = (await lastValueFrom(service.create({ name: 'DS', visibility: 'private' }, file).pipe(toArray()))) as any[];

            expect(files.upload).toHaveBeenCalledWith(file, 'private');
            expect(events[0]).toBe(progress as any);
            const body = vi.mocked(servSpecs.postServSpec).mock.lastCall![0];
            expect(charsOf(body).map((c: any) => c.name)).toEqual(['fileId', 'filename', 'visibility', 'datasetFormat', 'fileUrl']);
            expect(charsOf(body)[0].characteristicValueSpecification[0].value).toBe('f-1');
            expect(charsOf(body)[3].characteristicValueSpecification[0].value).toBe('text/csv');
            expect(events[events.length - 1].body).toEqual(expect.objectContaining({ fileId: 'f-1', checksum: 'sha256:x', size: 12, mimeType: 'text/csv', url: stored.url, format: 'text/csv' }));
        });

        it('stores a custom file as private and a public one as public', async () => {
            upload(new HttpResponse<StoredFile>({ body: stored }));
            servSpecs.postServSpec.mockImplementation((body: any) => of({ id: 'x', ...body }));
            await last(service.create({ name: 'DS', visibility: 'custom' }, new File(['a'], 'a.csv')));
            expect(vi.mocked(files.upload).mock.lastCall![1]).toBe('private');
            await last(service.create({ name: 'DS', visibility: 'public' }, new File(['a'], 'a.csv')));
            expect(vi.mocked(files.upload).mock.lastCall![1]).toBe('public');
        });

        it('removes the file again when its specification cannot be made, and fails with that error', async () => {
            upload(new HttpResponse<StoredFile>({ body: stored }));
            const failure = new HttpErrorResponse({ status: 500 });
            servSpecs.postServSpec.mockReturnValue(throwError(() => failure));
            files.remove.mockReturnValue(of(undefined));

            await expect(last(service.create({ name: 'DS' }, new File(['a'], 'a.csv')))).rejects.toEqual(failure);

            expect(files.remove).toHaveBeenCalledWith('f-1');
        });
    });

    describe('listAll', () => {
        it('asks for the datasets by their file and by their address, launched and of the organization, and completes the files', async () => {
            servSpecs.getServiceSpecByUserPaged.mockImplementation(async (_params: any, filter: any) => ({ items: filter['specCharacteristic.name'] === 'fileId' ? [fileSpec()] : [urlSpec()], total: 1 }));
            files.get.mockReturnValue(of(stored));

            const datasets = await service.listAll();

            const calls = vi.mocked(servSpecs.getServiceSpecByUserPaged).mock.calls;
            expect(calls.map(c => c[1])).toEqual([{ 'specCharacteristic.name': 'fileId' }, { 'specCharacteristic.name': 'datasetUrl' }]);
            expect(calls.every(c => c[2]!.join() === 'Launched' && c[3] === PARTY)).toBe(true);
            expect(datasets.map(d => d.id)).toEqual(['urn:ngsi-ld:service-specification:1', 'urn:ngsi-ld:service-specification:2']);
            expect(datasets[0]).toEqual(expect.objectContaining({ fileId: 'f-1', filename: 'a.csv', checksum: 'sha256:x', visibility: 'private' }));
            expect(datasets[1]).toEqual(expect.objectContaining({ url: 'https://dsp.example.org/data/a', visibility: 'custom' }));
            expect(datasets[1].incomplete).toBeUndefined();
            expect(files.get).toHaveBeenCalledTimes(1);
        });

        it('flags a dataset as incomplete when the file service cannot be reached', async () => {
            servSpecs.getServiceSpecByUserPaged.mockImplementation(async (_params: any, filter: any) => ({ items: filter['specCharacteristic.name'] === 'fileId' ? [fileSpec()] : [], total: 1 }));
            files.get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 502 })));

            const [dataset] = await service.listAll();

            expect(dataset).toEqual(expect.objectContaining({ fileId: 'f-1', filename: 'a.csv', incomplete: true }));
            expect(dataset.checksum).toBeUndefined();
        });
    });

    describe('get', () => {
        it('answers 404 for what is not a dataset of the organization, without asking for a resource specification', async () => {
            await expect(lastValueFrom(service.get('urn:ngsi-ld:resource-specification:1'))).rejects.toThrow();
            expect(servSpecs.getServSpecById).not.toHaveBeenCalled();

            for (const spec of [fileSpec({ specCharacteristic: [] }), fileSpec({ relatedParty: [{ id: 'other' }] }), fileSpec({ lifecycleStatus: 'Retired' })]) {
                servSpecs.getServSpecById.mockResolvedValue(spec);
                await expect(lastValueFrom(service.get(spec.id))).rejects.toEqual(expect.objectContaining({ status: 404 }));
            }
        });
    });

    describe('updateUrl', () => {
        it('refuses a dataset that has a file: its file is replaced instead', async () => {
            servSpecs.getServSpecById.mockResolvedValue(fileSpec());
            await expect(lastValueFrom(service.updateUrl(fileSpec().id, 'https://x.org/a'))).rejects.toEqual(expect.objectContaining({ status: 422 }));
        });

        it('refuses to change the path while a product that is not retired sells it', async () => {
            servSpecs.getServSpecById.mockResolvedValue(urlSpec());
            prodSpecs.getProdSpecsSelling.mockResolvedValue([{ id: 'p-1', lifecycleStatus: 'Launched' }, { id: 'p-2', lifecycleStatus: 'Retired' }]);

            await expect(lastValueFrom(service.updateUrl(urlSpec().id, 'https://dsp.example.org/other'))).rejects.toEqual(expect.objectContaining({ status: 409 }));
            expect(servSpecs.updateServSpec).not.toHaveBeenCalled();
        });

        it('changes only the address, and may change the host while the path stays', async () => {
            servSpecs.getServSpecById.mockResolvedValue(urlSpec());
            prodSpecs.getProdSpecsSelling.mockResolvedValue([{ id: 'p-1', lifecycleStatus: 'Launched' }]);
            servSpecs.updateServSpec.mockImplementation((body: any) => of({ ...urlSpec(), ...body }) as any);

            const dataset = await lastValueFrom(service.updateUrl(urlSpec().id, 'https://other.example.org/data/a'));

            const [body, id] = vi.mocked(servSpecs.updateServSpec).mock.lastCall!;
            expect(Object.keys(body)).toEqual(['specCharacteristic']);
            expect(charsOf(body).map((c: any) => c.name)).toEqual(['datasetUrl', 'visibility']);
            expect(id).toBe(urlSpec().id);
            expect(dataset.url).toBe('https://other.example.org/data/a');
            expect(prodSpecs.getProdSpecsSelling).not.toHaveBeenCalled();
        });
    });

    describe('replaceFile', () => {
        it('replaces the content of the file the dataset points at, keeping its id', async () => {
            servSpecs.getServSpecById.mockResolvedValue(fileSpec({ specCharacteristic: [...fileSpec().specCharacteristic, char('datasetFormat', 'CSV')] }));
            files.replace.mockReturnValue(of(new HttpResponse<StoredFile>({ body: { ...stored, checksum: 'sha256:new' } })));
            const file = new File(['x'], 'b.csv');

            const event = await last(service.replaceFile(fileSpec().id, file));

            expect(files.replace).toHaveBeenCalledWith('f-1', file);
            expect(event.body).toEqual(expect.objectContaining({ id: fileSpec().id, fileId: 'f-1', checksum: 'sha256:new' }));
        });
    });

    describe('format', () => {
        it('follows the content when a file is replaced by another of a different format', async () => {
            servSpecs.getServSpecById.mockResolvedValue(fileSpec({ specCharacteristic: [...fileSpec().specCharacteristic, char('datasetFormat', 'CSV')] }));
            files.replace.mockReturnValue(of(new HttpResponse<StoredFile>({ body: { ...stored, mimeType: 'application/json', originalName: 'b.json' } })));
            servSpecs.updateServSpec.mockImplementation((body: any) => of({ ...fileSpec(), ...body }) as any);

            const event = await last(service.replaceFile(fileSpec().id, new File(['{}'], 'b.json')));

            const [body, id] = vi.mocked(servSpecs.updateServSpec).mock.lastCall!;
            expect(id).toBe(fileSpec().id);
            expect(charsOf(body).find((c: any) => c.name === 'datasetFormat')?.characteristicValueSpecification[0].value).toBe('application/json');
            expect(charsOf(body).length).toBe(fileSpec().specCharacteristic.length + 1);
            expect(event.body.format).toBe('application/json');
        });

        it('is not written again when the new file has the same format', async () => {
            servSpecs.getServSpecById.mockResolvedValue(fileSpec({ specCharacteristic: [...fileSpec().specCharacteristic, char('datasetFormat', 'CSV')] }));
            files.replace.mockReturnValue(of(new HttpResponse<StoredFile>({ body: stored })));

            await last(service.replaceFile(fileSpec().id, new File(['x'], 'b.csv')));

            expect(servSpecs.updateServSpec).not.toHaveBeenCalled();
        });

        it('is added to a dataset made before it was kept', async () => {
            servSpecs.getServSpecById.mockResolvedValue(fileSpec());
            files.replace.mockReturnValue(of(new HttpResponse<StoredFile>({ body: stored })));
            servSpecs.updateServSpec.mockImplementation((body: any) => of({ ...fileSpec(), ...body }) as any);

            await last(service.replaceFile(fileSpec().id, new File(['x'], 'b.csv')));

            expect(charsOf(vi.mocked(servSpecs.updateServSpec).mock.lastCall![0]).map((c: any) => c.name)).toContain('datasetFormat');
        });

        it('is the seller\'s choice for an address, changed without touching its address or asking for products', async () => {
            servSpecs.getServSpecById.mockResolvedValue(urlSpec());
            servSpecs.updateServSpec.mockImplementation((body: any) => of({ ...urlSpec(), ...body }) as any);

            const dataset = await lastValueFrom(service.updateExternal(urlSpec().id, { format: 'XML' }));

            const body = vi.mocked(servSpecs.updateServSpec).mock.lastCall![0];
            expect(charsOf(body).map((c: any) => c.name)).toEqual(['datasetUrl', 'visibility', 'datasetFormat']);
            expect(charsOf(body)[0].characteristicValueSpecification[0].value).toBe('https://dsp.example.org/data/a');
            expect(dataset.format).toBe('XML');
            expect(prodSpecs.getProdSpecsSelling).not.toHaveBeenCalled();
        });

        it('cannot be changed for a dataset that has a file: it is read from the file', async () => {
            servSpecs.getServSpecById.mockResolvedValue(fileSpec());
            await expect(lastValueFrom(service.updateExternal(fileSpec().id, { format: 'XML' }))).rejects.toEqual(expect.objectContaining({ status: 422 }));
        });

        it('is shown as the dataset has it, and falls back to the file when it has none', () => {
            const base = { id: 'i', name: 'n', version: '1', lifecycleStatus: 'Launched', visibility: 'private', fileId: 'f', filename: 'a.csv' } as Dataset;
            expect(datasetFormat({ ...base, format: 'NGSI-LD', mimeType: 'text/csv' })).toBe('NGSI-LD');
            expect(datasetFormat({ ...base, mimeType: 'text/csv' })).toBe('CSV');
            expect(datasetFormat({ ...base, format: 'application/ld+json' })).toBe('NGSI-LD');
            expect(datasetFormat({ ...base, format: 'application/x-custom' })).toBe('application/x-custom');
        });
    });

    describe('remove', () => {
        it('refuses while a product that is not retired sells the dataset, and removes nothing', async () => {
            servSpecs.getServSpecById.mockResolvedValue(fileSpec());
            prodSpecs.getProdSpecsSelling.mockResolvedValue([{ id: 'p-1', lifecycleStatus: 'Active' }]);

            await expect(lastValueFrom(service.remove(fileSpec().id), { defaultValue: undefined })).rejects.toEqual(expect.objectContaining({ status: 409 }));

            expect(files.remove).not.toHaveBeenCalled();
            expect(servSpecs.updateServSpec).not.toHaveBeenCalled();
        });

        it('removes the file and retires the specification', async () => {
            servSpecs.getServSpecById.mockResolvedValue(fileSpec());
            files.remove.mockReturnValue(of(undefined));
            servSpecs.updateServSpec.mockReturnValue(of({}) as any);

            await lastValueFrom(service.remove(fileSpec().id), { defaultValue: undefined });

            expect(files.remove).toHaveBeenCalledWith('f-1');
            expect(servSpecs.updateServSpec).toHaveBeenCalledWith({ lifecycleStatus: 'Retired' }, fileSpec().id);
        });

        it('only retires a dataset made from an address', async () => {
            servSpecs.getServSpecById.mockResolvedValue(urlSpec());
            servSpecs.updateServSpec.mockReturnValue(of({}) as any);

            await lastValueFrom(service.remove(urlSpec().id), { defaultValue: undefined });

            expect(files.remove).not.toHaveBeenCalled();
            expect(servSpecs.updateServSpec).toHaveBeenCalledWith({ lifecycleStatus: 'Retired' }, urlSpec().id);
        });
    });

    it('names the policy of a dataset after the last segment of its id', () => {
        expect(datasetPolicyUid('urn:ngsi-ld:service-specification:1')).toBe('urn:policy:dataset:1');
        expect(datasetPolicyUid('ss-1')).toBe('urn:policy:dataset:ss-1');
    });

    it('reads the file of a dataset through the proxy, by the encoded id of the file', () => {
        expect(datasetFileUrl('7c1e/2f')).toBe(`${environment.BASE_URL}/file/7c1e%2F2f/content`);
    });

    describe('toError', () => {
        const http = (status: number, error?: any) => new HttpErrorResponse({ status, error });

        it('maps fixed statuses to keys', () => {
            expect(DatasetService.toError(http(400)).key).toBe('DATASETS._error_generic');
            expect(DatasetService.toError(http(403)).key).toBe('DATASETS._error_seller_required');
            expect(DatasetService.toError(http(404)).key).toBe('DATASETS._error_not_found');
            expect(DatasetService.toError(http(413)).key).toBe('DATASETS._error_too_large');
            expect(DatasetService.toError(http(415)).key).toBe('DATASETS._error_type_not_accepted');
        });

        it('keeps the server message for 409, 422 and 502', () => {
            expect(DatasetService.toError(http(409, { error: 'sold by X' }))).toEqual({ key: 'DATASETS._error_in_use', message: 'sold by X' });
            expect(DatasetService.toError(http(422, { error: 'bad csv' }))).toEqual({ key: 'DATASETS._error_invalid_content', message: 'bad csv' });
            expect(DatasetService.toError(http(502, { error: 'repeat' }))).toEqual({ key: 'DATASETS._error_upstream', message: 'repeat' });
        });

        it('falls back to the generic key', () => {
            expect(DatasetService.toError(http(500)).key).toBe('DATASETS._error_generic');
            expect(DatasetService.toError(new Error('x')).key).toBe('DATASETS._error_generic');
        });
    });

    describe('accepted formats', () => {
        it('are read as the formats the seller knows, once each', () => {
            expect(datasetAcceptedFormats('.csv,.json,text/csv,application/json')).toBe('CSV, JSON');
            expect(datasetAcceptedFormats('.txt,.jsonld,.foo,application/x-bar')).toBe('Plain text, NGSI-LD, FOO, application/x-bar');
        });
    });

    describe('format and size helpers', () => {
        const base: Dataset = { id: 'i', name: 'n', version: '1.0', lifecycleStatus: 'Launched', visibility: 'private', fileId: 'f', filename: 'a.csv' };

        it('use the file metadata when present', () => {
            expect(datasetFormat({ ...base, mimeType: 'application/json' })).toBe('JSON');
            expect(datasetFormat({ ...base, mimeType: 'text/csv' })).toBe('CSV');
            expect(datasetSize({ ...base, size: 500 })).toBe('500 B');
            expect(datasetSize({ ...base, size: 2048 })).toBe('2.0 KB');
            expect(datasetSize({ ...base, size: 3 * 1024 * 1024 })).toBe('3.0 MB');
        });

        it('fall back to the extension and "-" for an incomplete dataset', () => {
            expect(datasetFormat({ ...base, incomplete: true })).toBe('CSV');
            expect(datasetFormat({ ...base, originalName: 'x.json', incomplete: true })).toBe('JSON');
            expect(datasetFormat({ ...base, filename: 'noext', incomplete: true })).toBe('-');
            expect(datasetSize({ ...base, incomplete: true })).toBe('-');
        });
    });
});
