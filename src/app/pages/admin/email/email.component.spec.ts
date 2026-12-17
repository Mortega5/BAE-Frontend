import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { EmailComponent } from './email.component';
import { NotificationService } from 'src/app/services/notification.service';
import { environment } from 'src/environments/environment';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('EmailComponent', () => {
    let component: EmailComponent;
    let fixture: ComponentFixture<EmailComponent>;
    let httpMock: HttpTestingController;
    let notifications: NotificationService;

    const configUrl = `${environment.BASE_URL}/charging/api/orderManagement/notify/config`;
    const testUrl = `${configUrl}/test`;
    const configResponse = {
        smtpServer: 'smtp.example.org',
        smtpPort: '587',
        email: 'source@example.org',
        emailUser: 'smtp-user',
        hasPassword: true,
        contactUsDestinations: {
            general: 'general@example.org',
            technical: 'technical@example.org',
            onboarding: 'onboarding@example.org',
            legal: 'legal@example.org'
        }
    };

    const filledForm = {
        smtpServer: 'smtp.example.org',
        smtpPort: '587',
        email: 'source@example.org',
        emailUser: 'smtp-user',
        emailPassword: 'secret',
        contactUsGeneralEmail: 'general@example.org',
        contactUsTechnicalEmail: 'technical@example.org',
        contactUsOnboardingEmail: 'onboarding@example.org',
        contactUsLegalEmail: 'legal@example.org'
    };

    const passwordField = () => component.emailFormFields.find(field => field.name === 'emailPassword') as any;

    async function createComponent(): Promise<void> {
        await TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            imports: [EmailComponent],
            providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
        })
            .compileComponents();

        fixture = TestBed.createComponent(EmailComponent);
        component = fixture.componentInstance;
        httpMock = TestBed.inject(HttpTestingController);
        notifications = TestBed.inject(NotificationService);
        fixture.detectChanges();
    }

    describe('with a saved configuration', () => {
        beforeEach(async () => {
            await createComponent();
            httpMock.expectOne(configUrl).flush(configResponse);
        });

        afterEach(() => {
            httpMock.verify();
        });

        it('should create', () => {
            expect(component).toBeTruthy();
        });

        it('should load source email and contact-us destinations separately', () => {
            expect(component.emailForm.value.email).toBe('source@example.org');
            expect(component.emailForm.value.contactUsGeneralEmail).toBe('general@example.org');
            expect(component.emailForm.value.contactUsTechnicalEmail).toBe('technical@example.org');
            expect(component.emailForm.value.contactUsOnboardingEmail).toBe('onboarding@example.org');
            expect(component.emailForm.value.contactUsLegalEmail).toBe('legal@example.org');
            expect(component.configLoaded).toBe(true);
            expect(component.loading).toBe(false);
        });

        it('should leave contact-us destinations empty when loading legacy config', () => {
            component.fillData({
                smtpServer: 'legacy-smtp.example.org',
                smtpPort: '25',
                email: 'source@example.org',
                emailUser: 'legacy-user'
            });

            expect(component.emailForm.value.email).toBe('source@example.org');
            expect(component.emailForm.value.contactUsGeneralEmail).toBe('');
            expect(component.emailForm.value.contactUsTechnicalEmail).toBe('');
            expect(component.emailForm.value.contactUsOnboardingEmail).toBe('');
            expect(component.emailForm.value.contactUsLegalEmail).toBe('');
        });

        it('should not ask for the password again, and say that one is stored', () => {
            expect(component.hasPassword).toBe(true);
            expect(component.emailForm.controls.emailPassword.valid).toBe(true);
            expect(passwordField().required).toBe(false);
            expect(passwordField().placeholder).toBe('ADMIN._emailPasswordStored');
            expect(passwordField().hint).toBe('ADMIN._emailPasswordKeep');
            expect(passwordField().autocomplete).toBe('new-password');
        });

        it('should leave the password out when it is not typed, so the stored one is kept', () => {
            component.addConfig();

            const req = httpMock.expectOne(configUrl);
            expect(req.request.method).toBe('POST');
            expect('emailPassword' in req.request.body).toBe(false);
            req.flush({});
        });

        it('should post source email and contact-us destinations as separate config fields', () => {
            const showSuccessSpy = vi.spyOn(notifications, 'showSuccess').mockReturnValue(undefined);
            component.emailForm.setValue(filledForm);

            component.addConfig();

            const req = httpMock.expectOne(configUrl);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toEqual({
                smtpServer: 'smtp.example.org',
                smtpPort: '587',
                email: 'source@example.org',
                emailUser: 'smtp-user',
                emailPassword: 'secret',
                contactUsDestinations: {
                    general: 'general@example.org',
                    technical: 'technical@example.org',
                    onboarding: 'onboarding@example.org',
                    legal: 'legal@example.org'
                }
            });
            req.flush({});

            expect(component.emailForm.value.smtpServer).toBe('smtp.example.org');
            expect(component.emailForm.value.emailPassword).toBe('');
            expect(component.emailForm.value.contactUsGeneralEmail).toBe('general@example.org');
            expect(component.emailForm.pristine).toBe(true);
            expect(component.saving).toBe(false);
            expect(showSuccessSpy).toHaveBeenCalledWith('ADMIN._emailConfigUpdated');
        });

        it('should send an emptied destination as empty, so the backend clears it', () => {
            component.emailForm.patchValue({ contactUsLegalEmail: '' });

            component.addConfig();

            const req = httpMock.expectOne(configUrl);
            expect(req.request.body.contactUsDestinations.legal).toBe('');
            req.flush({});
        });

        it('should show an error and keep form values when update fails', () => {
            const showErrorSpy = vi.spyOn(notifications, 'showError').mockReturnValue(undefined);
            component.emailForm.setValue(filledForm);

            component.addConfig();

            const req = httpMock.expectOne(configUrl);
            req.flush({ error: 'Invalid config' }, { status: 400, statusText: 'Bad Request' });

            expect(showErrorSpy).toHaveBeenCalledWith('ADMIN._emailConfigSaveError', { details: 'Invalid config' });
            expect(component.emailForm.value.emailPassword).toBe('secret');
            expect(component.emailForm.value.contactUsGeneralEmail).toBe('general@example.org');
            expect(component.saving).toBe(false);
        });

        it('should validate the hostname and the port', () => {
            const { smtpServer, smtpPort } = component.emailForm.controls;
            smtpServer.setValue('smtp://smtp.example.org:587');
            smtpPort.setValue('70000');
            expect(smtpServer.hasError('invalidHostname')).toBe(true);
            expect(smtpPort.hasError('invalidPort')).toBe(true);

            smtpServer.setValue('smtp.example.org');
            smtpPort.setValue('587');
            expect(smtpServer.valid).toBe(true);
            expect(smtpPort.valid).toBe(true);

            const server: any = component.emailFormFields.find(field => field.name === 'smtpServer');
            expect(server.errorMessages.invalidHostname).toBe('ADMIN._smtpServerInvalid');
        });

        it('should not save a hostname that is not one, and send the hostname and the port trimmed', () => {
            component.emailForm.patchValue({ smtpServer: 'smtp.example.org:587' });
            component.addConfig();
            httpMock.expectNone(configUrl);

            component.emailForm.patchValue({ smtpServer: ' smtp.example.org ', smtpPort: ' 587 ' });
            component.addConfig();
            const req = httpMock.expectOne(configUrl);
            expect(req.request.body.smtpServer).toBe('smtp.example.org');
            expect(req.request.body.smtpPort).toBe('587');
            req.flush({});
        });

        it('should validate the source email and the destinations with the same strict check', () => {
            const { email, contactUsGeneralEmail } = component.emailForm.controls;
            email.setValue('a..b@example.org');
            contactUsGeneralEmail.setValue('name@example.');
            expect(email.hasError('invalidEmail')).toBe(true);
            expect(contactUsGeneralEmail.hasError('invalidEmail')).toBe(true);

            email.setValue('noreply@example.org');
            contactUsGeneralEmail.setValue('');
            expect(email.valid).toBe(true);
            expect(contactUsGeneralEmail.valid).toBe(true);

            const source: any = component.emailFormFields.find(field => field.name === 'email');
            expect(source.errorMessages.invalidEmail).toBe('ADMIN._emailAddressInvalid');
            expect(component.contactUsFormFields.every((field: any) => field.errorMessages.invalidEmail === 'ADMIN._emailAddressInvalid')).toBe(true);
        });

        it('should validate contact-us destination email format', () => {
            component.emailForm.controls.contactUsTechnicalEmail.setValue('not-an-email');
            component.emailForm.controls.contactUsTechnicalEmail.updateValueAndValidity();

            expect(component.emailForm.controls.contactUsTechnicalEmail.invalid).toBe(true);
            expect(component.emailForm.controls.contactUsTechnicalEmail.hasError('invalidEmail')).toBe(true);
        });

        it('should not save an invalid form: it marks every field and warns', () => {
            const warn = vi.spyOn(notifications, 'showWarning').mockReturnValue(undefined);
            component.emailForm.patchValue({ smtpServer: '', contactUsGeneralEmail: 'not-an-email' });

            component.addConfig();

            httpMock.expectNone(configUrl);
            expect(component.emailForm.controls.smtpServer.touched).toBe(true);
            expect(warn).toHaveBeenCalledWith('ADMIN._emailConfigInvalid');
        });

        it('should lock the form while it saves and open it again afterwards', () => {
            component.addConfig();
            expect(component.saving).toBe(true);
            expect(component.emailForm.disabled).toBe(true);
            component.addConfig(); // a second click while saving does nothing

            const req = httpMock.expectOne(configUrl);
            req.flush({});

            expect(component.saving).toBe(false);
            expect(component.emailForm.enabled).toBe(true);
        });

        it('should test the saved configuration without a body', () => {
            const showSuccessSpy = vi.spyOn(notifications, 'showSuccess').mockReturnValue(undefined);

            component.testConfig();
            expect(component.testing).toBe(true);
            expect(component.emailForm.disabled).toBe(true);

            const req = httpMock.expectOne(testUrl);
            expect(req.request.method).toBe('POST');
            expect(req.request.body).toBeNull();
            req.flush({});

            expect(component.testing).toBe(false);
            expect(component.emailForm.enabled).toBe(true);
            expect(showSuccessSpy).toHaveBeenCalledWith('ADMIN._emailTestSuccess');
        });

        it('should test even when the form has invalid unsaved values', () => {
            component.emailForm.patchValue({ smtpServer: '' });

            component.testConfig();

            httpMock.expectOne(testUrl).flush({});
        });

        it('should tell why the test failed', () => {
            const showErrorSpy = vi.spyOn(notifications, 'showError').mockReturnValue(undefined);
            const expected: [
                number,
                string
            ][] = [
                [400, 'ADMIN._emailTestInvalid'],
                [502, 'ADMIN._emailTestConnectionError'],
                [504, 'ADMIN._emailTestTimeout'],
                [500, 'ADMIN._emailTestError'],
            ];

            for (const [status, key] of expected) {
                component.testConfig();
                httpMock.expectOne(testUrl).flush({}, { status, statusText: 'error' });
                expect(showErrorSpy).toHaveBeenCalledWith(key);
                expect(component.testing).toBe(false);
            }
        });

        it('should not test while it saves', () => {
            component.addConfig();

            component.testConfig();

            httpMock.expectNone(testUrl);
            httpMock.expectOne(configUrl).flush({});
        });

        it('should remember that a password is stored once one is saved', () => {
            component.fillData({ ...configResponse, hasPassword: false });
            expect(component.hasPassword).toBe(false);
            component.emailForm.patchValue({ emailPassword: 'new-secret' });

            component.addConfig();
            httpMock.expectOne(configUrl).flush({});

            expect(component.hasPassword).toBe(true);
            expect(passwordField().required).toBe(false);
        });
    });

    describe('without a saved configuration', () => {
        beforeEach(async () => {
            await createComponent();
            httpMock.expectOne(configUrl).flush({ error: 'No notification configuration found' }, { status: 404, statusText: 'Not Found' });
        });

        afterEach(() => {
            httpMock.verify();
        });

        it('should start with an empty form instead of an error', () => {
            expect(component.configLoaded).toBe(true);
            expect(component.emailForm.value.smtpServer).toBe('');
            expect(component.emailForm.enabled).toBe(true);
        });

        it('should require the password for the first configuration', () => {
            expect(component.hasPassword).toBe(false);
            expect(component.emailForm.controls.emailPassword.hasError('required')).toBe(true);
            expect(passwordField().required).toBe(true);
            expect(passwordField().hint).toBe('ADMIN._emailPasswordRequired');
        });

        it('should describe every field with a placeholder', () => {
            const all: any[] = [...component.emailFormFields, ...component.contactUsFormFields];
            expect(all.length).toBe(9);
            expect(all.every(field => !!field.placeholder)).toBe(true);
        });

        it('should keep the contact-us destinations optional', () => {
            expect(component.emailForm.controls.contactUsGeneralEmail.valid).toBe(true);
            expect(component.contactUsFormFields.every(field => !field.required)).toBe(true);
        });
    });

    describe('when the configuration cannot be loaded', () => {
        beforeEach(async () => {
            await createComponent();
        });

        afterEach(() => {
            httpMock.verify();
        });

        it('should not let anything be saved or tested, so the stored one is not overwritten blindly', () => {
            const showErrorSpy = vi.spyOn(notifications, 'showError').mockReturnValue(undefined);
            httpMock.expectOne(configUrl).flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });

            expect(showErrorSpy).toHaveBeenCalledWith('ADMIN._emailConfigLoadError', { details: 'boom' });
            expect(component.configLoaded).toBe(false);
            expect(component.busy).toBe(true);

            component.addConfig();
            component.testConfig();
            httpMock.expectNone(configUrl);
            httpMock.expectNone(testUrl);
        });

        it('should be locked while it loads', () => {
            expect(component.loading).toBe(true);
            expect(component.emailForm.disabled).toBe(true);
            httpMock.expectOne(configUrl).flush(configResponse);
            expect(component.emailForm.enabled).toBe(true);
        });
    });
});
