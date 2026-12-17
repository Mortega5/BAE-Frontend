import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';
import { UsageServiceService } from './usage-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('UsageServiceService', () => {
    let service: UsageServiceService;

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [], providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()] });
        service = TestBed.inject(UsageServiceService);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    describe('isUsageSpecNameTaken', () => {
        let http: HttpTestingController;
        const ask = (name: string, currentSpecId?: string) => {
            let result: boolean | undefined;
            service.isUsageSpecNameTaken(name, 'party-1', currentSpecId).subscribe(taken => result = taken);
            const req = http.expectOne(r => r.url === `${environment.BASE_URL}/usage/usageSpecification`);
            return { req, result: () => result };
        };

        beforeEach(() => {
            http = TestBed.inject(HttpTestingController);
        });

        it('asks for one draft or published spec of the provider with that name, whatever its case', () => {
            const { req } = ask(' Cloud ');

            expect(req.request.params.get('name*')).toBe('(?i)^Cloud$');
            expect(req.request.params.get('relatedParty.id')).toBe('party-1');
            expect(req.request.params.get('lifecycleStatus')).toBe('Active,Launched');
            expect(req.request.params.get('limit')).toBe('1');
            req.flush([]);
        });

        it('is taken when there is one, and free when there is none', () => {
            const taken = ask('a');
            taken.req.flush([{ id: 'u1' }]);
            expect(taken.result()).toBe(true);

            const free = ask('b');
            free.req.flush([]);
            expect(free.result()).toBe(false);
        });

        it('does not count the spec being edited, and asks for two to still see another one', () => {
            const own = ask('a', 'u1');
            expect(own.req.request.params.get('limit')).toBe('2');
            own.req.flush([{ id: 'u1' }]);
            expect(own.result()).toBe(false);

            const other = ask('a', 'u1');
            other.req.flush([{ id: 'u1' }, { id: 'u2' }]);
            expect(other.result()).toBe(true);
        });
    });
});
