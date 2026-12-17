import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AppInitService } from './app-init.service';
import { environment } from 'src/environments/environment';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('AppInitService runtime config', () => {
    let service: AppInitService;
    let httpMock: HttpTestingController;
    let originalEnvironment: Record<string, any>;

    beforeEach(() => {
        originalEnvironment = { ...environment };

        TestBed.configureTestingModule({
            imports: [],
            providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        });

        service = TestBed.inject(AppInitService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
        Object.assign(environment, originalEnvironment);
    });

    it('keeps the environment document API when runtime config does not provide one', async () => {
        environment.documentApi = 'https://documents.example.test/tmf-api/document';

        const initPromise = service.init();

        const req = httpMock.expectOne(`${environment.BASE_URL}/config`);
        req.flush(buildConfig());

        await initPromise;

        expect(environment.documentApi).toBe('https://documents.example.test/tmf-api/document');
    });

    it('uses the runtime document API when config provides one', async () => {
        environment.documentApi = 'https://documents.example.test/tmf-api/document';

        const initPromise = service.init();

        const req = httpMock.expectOne(`${environment.BASE_URL}/config`);
        req.flush(buildConfig({ documentApi: '/document' }));

        await initPromise;

        expect(environment.documentApi).toBe('/document');
    });

    it('stores the runtime Google Tag Manager container id', async () => {
        const initPromise = service.init();

        const req = httpMock.expectOne(`${environment.BASE_URL}/config`);
        req.flush(buildConfig({ googleTagManagerId: 'GTM-WPKH4HCS' }));

        await initPromise;

        expect(environment.googleTagManagerId).toBe('GTM-WPKH4HCS');
    });

    it('loads DSP enabled from the feature flag config', async () => {
        environment.DSP_ENABLED = true;

        const initPromise = service.init();

        const req = httpMock.expectOne(`${environment.BASE_URL}/config`);
        req.flush(buildConfig({ dspEnabled: false }));

        await initPromise;

        expect(environment.DSP_ENABLED).toBe(false);
    });

    it('loads datasets enabled from the runtime config', async () => {
        environment.DATASETS_ENABLED = false;

        const initPromise = service.init();

        const req = httpMock.expectOne(`${environment.BASE_URL}/config`);
        req.flush(buildConfig({ datasetsEnabled: true }));

        await initPromise;

        expect(environment.DATASETS_ENABLED).toBe(true);
    });

    it('loads whether datasets can be made from a file from the runtime config', async () => {
        environment.DATASET_FILES_ENABLED = false;

        const initPromise = service.init();

        const req = httpMock.expectOne(`${environment.BASE_URL}/config`);
        req.flush(buildConfig({ datasetsEnabled: true, datasetFilesEnabled: true }));

        await initPromise;

        expect(environment.DATASET_FILES_ENABLED).toBe(true);
    });

    it('loads the dataset size limit from the runtime config', async () => {
        environment.DATASET_MAX_SIZE_BYTES = 100 * 1024 * 1024;

        const initPromise = service.init();

        const req = httpMock.expectOne(`${environment.BASE_URL}/config`);
        req.flush(buildConfig({ datasetMaxSizeBytes: 5 * 1024 * 1024 }));

        await initPromise;

        expect(environment.DATASET_MAX_SIZE_BYTES).toBe(5 * 1024 * 1024);
    });

    it('keeps datasets disabled when the runtime config does not provide the flag', async () => {
        environment.DATASETS_ENABLED = false;

        const initPromise = service.init();

        const req = httpMock.expectOne(`${environment.BASE_URL}/config`);
        req.flush(buildConfig());

        await initPromise;

        expect(environment.DATASETS_ENABLED).toBe(false);
    });

    function buildConfig(overrides: Record<string, unknown> = {}): Record<string, unknown> {
        return {
            siop: {},
            roles: {},
            ...overrides
        };
    }
});
