import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { QuoteService } from 'src/app/features/quotes/services/quote.service';
import { environment } from 'src/environments/environment';
import { SellerOfferingsPaths } from '../seller-offerings/seller-offerings.paths';

import { DashboardComponent } from './dashboard.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let quoteServiceSpy: jasmine.SpyObj<QuoteService>;
  let routerSpy: jasmine.SpyObj<Router>;

  beforeEach(async () => {
    quoteServiceSpy = jasmine.createSpyObj<QuoteService>('QuoteService', ['getQuoteById']);

    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    imports: [DashboardComponent],
    providers: [provideTranslateService(), 
        { provide: QuoteService, useValue: quoteServiceSpy },
        provideRouter([]),
        provideHttpClient(withInterceptorsFromDi()),
        provideHttpClientTesting(),
    ]
})
      .compileComponents();

    routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    spyOn(routerSpy, 'navigate').and.resolveTo(true);
    spyOnProperty(routerSpy, 'url', 'get').and.returnValue('/dashboard/offerings/offers');

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('ngOnInit should navigate to the custom offer route when a quoteId is present in history state', async () => {
    spyOnProperty(history, 'state', 'get').and.returnValue({ quoteId: 'quote-1' });
    quoteServiceSpy.getQuoteById.and.returnValue(of({
      quoteItem: [{ productOffering: { id: 'offer-1' } }],
      relatedParty: [{ id: 'buyer-1', role: environment.BUYER_ROLE }],
    } as any));

    await component.ngOnInit();

    expect(quoteServiceSpy.getQuoteById).toHaveBeenCalledWith('quote-1');
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      [SellerOfferingsPaths.offers.custom()],
      { queryParams: { offerId: 'offer-1', partyId: 'buyer-1' } }
    );
  });

  it('ngOnInit should not fetch a quote when history state has no quoteId', async () => {
    spyOnProperty(history, 'state', 'get').and.returnValue({});

    await component.ngOnInit();

    expect(quoteServiceSpy.getQuoteById).not.toHaveBeenCalled();
    expect(routerSpy.navigate).not.toHaveBeenCalled();
  });
});
