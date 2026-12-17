import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { LicenseComponent } from './license.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('LicenseComponent', () => {
    let component: LicenseComponent;
    let fixture: ComponentFixture<LicenseComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [LicenseComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(LicenseComponent);
        component = fixture.componentInstance;
        component.form = new FormGroup({});
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('termsFile', () => {
        it('should populate termsFile from an existing terms-file term in edit mode', () => {
            component.formType = 'update';
            component.data = {
                productOfferingTerm: [
                    { name: 'License', description: 'Terms text' },
                    { name: 'terms-file', description: 'https://uploaded.file/uuid-1_terms.pdf' }
                ]
            };

            component.ngOnInit();

            expect(component.termsFileControl?.value).toEqual({ name: 'terms.pdf', url: 'https://uploaded.file/uuid-1_terms.pdf', attachmentType: '' });
        });

        it('should leave termsFile empty when no terms-file term exists', () => {
            component.formType = 'update';
            component.data = { productOfferingTerm: [{ name: 'License', description: 'Terms text' }] };

            component.ngOnInit();

            expect(component.termsFileControl?.value).toBeNull();
        });

        it('should emit a dirty termsFile field when a new file is uploaded', () => {
            component.formType = 'update';
            component.data = { productOfferingTerm: [{ name: 'License', description: 'Terms text' }] };
            component.ngOnInit();

            const emitSpy = vi.fn().mockName('formChange');
            component.formChange.subscribe(emitSpy);

            component.termsFileControl?.setValue({ name: 'new.pdf', url: 'https://uploaded.file/new.pdf' });
            component.ngOnDestroy();

            expect(emitSpy).toHaveBeenCalledWith(expect.objectContaining({
                dirtyFields: expect.arrayContaining(['termsFile'])
            }));
        });
    });
});
