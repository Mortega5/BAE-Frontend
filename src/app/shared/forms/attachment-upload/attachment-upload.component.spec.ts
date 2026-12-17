import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpEventType, HttpResponse, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';

import { AttachmentUploadComponent } from './attachment-upload.component';
import { AttachmentServiceService } from 'src/app/services/attachment-service.service';
import { NotificationService } from 'src/app/services/notification.service';

describe('AttachmentUploadComponent', () => {
    let component: AttachmentUploadComponent;
    let fixture: ComponentFixture<AttachmentUploadComponent>;
    let attachmentService: AttachmentServiceService;
    let notificationService: NotificationService;

    const settle = () => new Promise<void>(resolve => setTimeout(resolve, 50));

    const makeFile = (name: string, type: string, size: number): File => {
        const file = new File(['x'.repeat(size)], name, { type });
        return file;
    };

    beforeEach(async () => {
        // Vitest wraps URL.createObjectURL and cannot read the bytes of a jsdom Blob; the component only needs a URL string.
        vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:mock-url');
        vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [AttachmentUploadComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        }).compileComponents();

        fixture = TestBed.createComponent(AttachmentUploadComponent);
        component = fixture.componentInstance;
        attachmentService = TestBed.inject(AttachmentServiceService);
        notificationService = TestBed.inject(NotificationService);
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should reject a file exceeding maxFileSize without uploading', () => {
        const spy = vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValue(undefined as never);
        component.maxFileSize = 10;
        (component as any).handleFile(makeFile('big.pdf', 'application/pdf', 20));

        expect(spy).not.toHaveBeenCalled();
        expect(component.errorMessage).toBe('FORMS.ATTACHMENT._too_large');
    });

    it('keeps the file local without uploading it in deferUpload mode', () => {
        const spy = vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValue(undefined as never);
        const changes: any[] = [];
        component.filesChange.subscribe(value => changes.push(value));
        fixture.componentRef.setInput('deferUpload', true);
        fixture.componentRef.setInput('accept', '.pdf');

        const file = makeFile('request.pdf', 'application/pdf', 20);
        (component as any).handleFile(file);

        expect(spy).not.toHaveBeenCalled();
        expect(changes.length).toBe(1);
        expect(changes[0].file).toBe(file);
        expect(changes[0].name).toBe('request.pdf');
    });

    describe('preview of a picked file', () => {
        const pick = (name = 'consumo.csv') => {
            fixture.componentRef.setInput('dataCy', 'file');
            fixture.componentRef.setInput('deferUpload', true);
            fixture.componentRef.setInput('accept', '.csv');
            (component as any).handleFile(new File(['a,b\n1,2\n'], name, { type: 'text/csv' }));
            // In the app the drop callback marks the view; here the file is handed in directly
            fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
            fixture.detectChanges();
        };
        const previewTile = () => fixture.nativeElement.querySelector('[data-cy$="Preview"]');

        it('opens the preview from the tile of the file only when it is previewable', () => {
            pick();
            expect(previewTile()).toBeNull();

            fixture.componentRef.setInput('previewable', true);
            fixture.detectChanges();
            expect(previewTile()).not.toBeNull();
        });

        it('opens the preview when the tile is clicked, and not when it is removed', async () => {
            pick();
            fixture.componentRef.setInput('previewable', true);
            fixture.detectChanges();

            fixture.nativeElement.querySelector('[data-cy="fileRemove"]').click();
            fixture.detectChanges();
            expect(component.previewing).toBeNull();
            expect(component.attachments.length).toBe(0);

            pick();
            fixture.componentRef.setInput('previewable', true);
            fixture.detectChanges();
            previewTile().click();
            await fixture.whenStable();
            expect(component.previewing).toBe(component.attachments[0]);
        });

        it('opens the preview from the tile of a file that is already stored', () => {
            fixture.componentRef.setInput('dataCy', 'file');
            fixture.componentRef.setInput('previewable', true);
            component.files = [{ name: 'a.csv', url: 'https://x/a.csv', attachmentType: 'text/csv' }];
            fixture.detectChanges();

            expect(previewTile()).not.toBeNull();
        });

        it('asks for the first bytes of a stored file at its url and shows them with the size of the whole', async () => {
            const http = TestBed.inject(HttpTestingController);
            const stored = { name: 'a.csv', url: 'https://x/a.csv', attachmentType: 'text/csv' };

            const opening = component.openPreview(stored);
            const req = http.expectOne('https://x/a.csv');
            expect(req.request.headers.get('Range')).toBe(`bytes=0-${256 * 1024 - 1}`);
            req.flush(new Blob(['a,b\n']), { status: 206, statusText: 'Partial Content', headers: { 'Content-Range': 'bytes 0-3/80000000' } });
            await opening;

            expect(component.preview).toEqual({ text: 'a,b\n', shownBytes: 4, totalBytes: 80000000, truncated: true });
            http.verify();
        });

        it('says so when a stored file cannot be read', async () => {
            const http = TestBed.inject(HttpTestingController);

            const opening = component.openPreview({ name: 'a.csv', url: 'https://x/a.csv', attachmentType: 'text/csv' });
            http.expectOne('https://x/a.csv').flush(new Blob(['']), { status: 404, statusText: 'Not Found' });
            await opening;

            expect(component.preview).toBeNull();
            expect(component.previewError).toBe('FORMS.TEXT_PREVIEW._error');
        });

        it('downloads a stored file whole from the modal', async () => {
            const http = TestBed.inject(HttpTestingController);
            const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue(undefined);
            component.previewing = { name: 'a.csv', url: 'https://x/a.csv', attachmentType: 'text/csv' };

            const downloading = component.downloadPreviewed();
            const req = http.expectOne('https://x/a.csv');
            expect(req.request.headers.has('Range')).toBe(false);
            req.flush(new Blob(['a,b\n']));
            await downloading;

            expect(click).toHaveBeenCalled();
        });

        it('reads the start of the file in the browser and shows it', async () => {
            pick();
            await component.openPreview(component.attachments[0]);

            expect(component.previewing).toBe(component.attachments[0]);
            expect(component.preview).toEqual({ text: 'a,b\n1,2\n', shownBytes: 8, totalBytes: 8, truncated: false });
            component.closePreview();
            expect(component.previewing).toBeNull();
            expect(component.preview).toBeNull();
        });

        it('saves the picked file from the modal', () => {
            pick();
            component.previewing = component.attachments[0];
            const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue(undefined);

            component.downloadPreviewed();

            expect(click).toHaveBeenCalled();
        });
    });

    it('still validates type and size in deferUpload mode', () => {
        fixture.componentRef.setInput('deferUpload', true);
        component.maxFileSize = 10;
        (component as any).handleFile(makeFile('big.pdf', 'application/pdf', 20));

        expect(component.errorMessage).toBe('FORMS.ATTACHMENT._too_large');
        expect(component.attachments.length).toBe(0);
    });

    it('should reject a file whose type is not in accept', () => {
        const spy = vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValue(undefined as never);
        fixture.componentRef.setInput('accept', 'image/*');
        (component as any).handleFile(makeFile('doc.pdf', 'application/pdf', 5));

        expect(spy).not.toHaveBeenCalled();
        expect(component.errorMessage).toBe('FORMS.ATTACHMENT._invalid_type');
    });

    it('should accept a matching extension pattern', async () => {
        vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValue(of(new HttpResponse({ body: { content: 'https://uploaded.file' } })));
        fixture.componentRef.setInput('accept', '.pdf,.doc');

        (component as any).handleFile(makeFile('doc.pdf', 'application/pdf', 5));

        await settle();
        expect(component.attachments.length).toBe(1);
        expect(component.attachments[0].url).toBe('https://uploaded.file');
    });

    it('should report upload progress while the request is in flight, then clear it on completion', async () => {
        const upload$ = new Subject<any>();
        vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValue(upload$.asObservable());

        (component as any).handleFile(makeFile('doc.pdf', 'application/pdf', 5));

        await settle();
        upload$.next({ type: HttpEventType.UploadProgress, loaded: 50, total: 200 });
        expect(component.uploadProgress).toBe(25);

        upload$.next(new HttpResponse({ body: { content: 'https://uploaded.file' } }));
        expect(component.uploadProgress).toBeNull();
        expect(component.uploading).toBe(false);
    });

    it('should upload a valid file and select it as the single attachment', async () => {
        const onChange = vi.fn().mockName('onChange');
        component.registerOnChange(onChange);
        vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValue(of(new HttpResponse({ body: { content: 'https://uploaded.file' } })));

        (component as any).handleFile(makeFile('terms.pdf', 'application/pdf', 5));

        await settle();
        expect(component.attachments).toEqual([{ name: 'terms.pdf', url: 'https://uploaded.file', attachmentType: 'application/pdf' }]);
        expect(onChange).toHaveBeenCalledWith({ name: 'terms.pdf', url: 'https://uploaded.file', attachmentType: 'application/pdf' });
        expect(component.canAddMore).toBe(false);
    });

    it('should accumulate multiple attachments when multiple is true', async () => {
        component.multiple = true;
        vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValueOnce(of(new HttpResponse({ body: { content: 'https://uploaded.file/1' } }))).mockReturnValueOnce(of(new HttpResponse({ body: { content: 'https://uploaded.file/2' } })));

        (component as any).handleFile(makeFile('a.pdf', 'application/pdf', 5));
        await settle();
        (component as any).handleFile(makeFile('b.pdf', 'application/pdf', 5));
        await settle();
        expect(component.attachments.length).toBe(2);
        expect(component.canAddMore).toBe(true);
    });

    it('should surface a 413 upload error as the too-large message', async () => {
        const errorSpy = vi.spyOn(notificationService, 'showError').mockReturnValue(undefined);
        vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValue(throwError(() => ({ status: 413 })));

        (component as any).handleFile(makeFile('a.pdf', 'application/pdf', 5));

        await settle();
        expect(errorSpy).toHaveBeenCalledWith('FORMS.ATTACHMENT._too_large', expect.any(Object));
        expect(component.uploading).toBe(false);
        expect(component.uploadProgress).toBeNull();
    });

    it('should treat a 400 about the request body being too large as the too-large message', async () => {
        const errorSpy = vi.spyOn(notificationService, 'showError').mockReturnValue(undefined);
        vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValue(throwError(() => ({ status: 400, error: { error: 'RequestDataTooBig: Request body exceeded settings.DATA_UPLOAD_MAX_MEMORY_SIZE' } })));
        (component as any).handleFile(makeFile('a.pdf', 'application/pdf', 5));
        await settle();
        expect(errorSpy).toHaveBeenCalledWith('FORMS.ATTACHMENT._too_large', expect.any(Object));
    });

    it('should keep a generic upload error for an unrelated 400', async () => {
        const errorSpy = vi.spyOn(notificationService, 'showError').mockReturnValue(undefined);
        vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValue(throwError(() => ({ status: 400, error: { error: 'bad name' } })));
        (component as any).handleFile(makeFile('a.pdf', 'application/pdf', 5));
        await settle();
        expect(errorSpy).toHaveBeenCalledWith('FORMS.ATTACHMENT._upload_error', expect.any(Object));
    });

    it('should reject a file that is not a real image when validateImage is on', async () => {
        component.validateImage = true;
        const uploadSpy = vi.spyOn(attachmentService, 'uploadFileWithProgress').mockReturnValue(undefined as never);
        // jsdom does not implement HTMLImageElement.decode; a browser rejects it for bytes that are not an image.
        (HTMLImageElement.prototype as any).decode = () => Promise.reject(new Error('EncodingError'));
        (component as any).handleFile(makeFile('fake.png', 'image/png', 5));
        await new Promise(resolve => setTimeout(resolve, 50));
        expect(component.errorMessage).toBe('FORMS.ATTACHMENT._invalid_image');
        expect(uploadSpy).not.toHaveBeenCalled();
        delete (HTMLImageElement.prototype as any).decode;
    });

    it('should remove an attachment', () => {
        const onChange = vi.fn().mockName('onChange');
        component.registerOnChange(onChange);
        const att = { name: 'a.pdf', url: 'u', attachmentType: 'application/pdf' };
        component.attachments = [att];

        component.remove(att);

        expect(component.attachments).toEqual([]);
        expect(onChange).toHaveBeenCalledWith(null);
    });

    it('writeValue should normalize scalar/array values', () => {
        component.writeValue(null);
        expect(component.attachments).toEqual([]);

        const att = { name: 'a.pdf', url: 'u', attachmentType: 'application/pdf' };
        component.writeValue(att);
        expect(component.attachments).toEqual([att]);

        component.multiple = true;
        component.writeValue([att]);
        expect(component.attachments).toEqual([att]);
    });

    it('should not react to dropped files when readonly', () => {
        const spy = vi.spyOn(attachmentService, 'uploadFile').mockReturnValue(undefined as never);
        component.readonly = true;
        component.dropped([new File(['x'], 'a.txt')]);
        expect(spy).not.toHaveBeenCalled();
    });
});
