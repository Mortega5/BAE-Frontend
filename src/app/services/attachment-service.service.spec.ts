import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';

import { AttachmentServiceService } from './attachment-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('AttachmentServiceService', () => {
    let service: AttachmentServiceService;
    let httpMock: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        });
        service = TestBed.inject(AttachmentServiceService);
        httpMock = TestBed.inject(HttpTestingController);
    });

    afterEach(() => {
        httpMock.verify();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    it('uploadFile should POST to the uploadJob endpoint with the provided payload', () => {
        const payload = { content: { name: 'test.pdf', data: 'abc' }, contentType: 'application/pdf', isPublic: false };
        const responseBody = { content: 'job-1' };

        service.uploadFile(payload).subscribe((response) => {
            expect(response).toEqual(responseBody);
        });

        const req = httpMock.expectOne(`${environment.BASE_URL}/charging/api/assetManagement/assets/uploadJob`);
        expect(req.request.method).toBe('POST');
        expect(req.request.body).toEqual(payload);
        req.flush(responseBody);
    });

    describe('uploadPending', () => {
        const uploadUrl = `${environment.BASE_URL}/charging/api/assetManagement/assets/uploadJob`;

        it('leaves a stored attachment and an empty value as they are, without uploading', async () => {
            const stored = { name: 'a.pdf', url: 'https://media/a.pdf', attachmentType: 'application/pdf' };
            expect(await service.uploadPending(stored)).toBe(stored);
            expect(await service.uploadPending(null)).toBeNull();
            expect(await service.uploadPending([stored])).toEqual([stored]);
            httpMock.expectNone(uploadUrl);
        });

        // The file is read asynchronously before the request goes out, so poll for it instead of guessing a delay
        const waitForUpload = () => vi.waitFor(() => httpMock.expectOne(uploadUrl));

        it('uploads a picked file with a safe unique name and returns it without the local file', async () => {
            const file = new File(['hello'], 'my doc (1).pdf', { type: 'application/pdf' });
            const pending = service.uploadPending<any>({ name: file.name, url: 'blob:local', attachmentType: file.type, file });
            const req = await waitForUpload();
            expect(req.request.body.content.name).toMatch(/^[0-9a-f-]{36}_my_doc__1_\.pdf$/);
            expect(req.request.body.contentType).toBe('application/pdf');
            expect(req.request.body.isPublic).toBe(true);
            req.flush({ content: 'https://media/stored.pdf' });

            expect(await pending).toEqual({ name: 'my doc (1).pdf', url: 'https://media/stored.pdf', attachmentType: 'application/pdf' });
        });

        it('uploads only the picked files of a list', async () => {
            const stored = { name: 'old.pdf', url: 'https://media/old.pdf', attachmentType: 'application/pdf' };
            const file = new File(['x'], 'new.pdf', { type: 'application/pdf' });
            const pending = service.uploadPending([stored, { name: 'new.pdf', url: 'blob:local', attachmentType: 'application/pdf', file }]);
            (await waitForUpload()).flush({ content: 'https://media/new.pdf' });

            expect(await pending).toEqual([stored, { name: 'new.pdf', url: 'https://media/new.pdf', attachmentType: 'application/pdf' }]);
        });
    });
});
