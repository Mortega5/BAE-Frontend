import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { Organization } from 'src/app/models/tmf/party-catalog';
import { provideRouter } from '@angular/router';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { OrganizationDetailsComponent } from './organization-details.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('OrganizationDetailsComponent', () => {
  let component: OrganizationDetailsComponent;
  let fixture: ComponentFixture<OrganizationDetailsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    imports: [OrganizationDetailsComponent],
    providers: [provideTranslateService(), provideRouter([]), provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
    .compileComponents();
    
    fixture = TestBed.createComponent(OrganizationDetailsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const redraw = () => {
    fixture.debugElement.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();
  };

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render contact medium title from contactType', () => {
    component.notFound = false;
    component.orgInfo = {
      contactMedium: [{
        mediumType: 'Email',
        characteristic: {
          contactType: 'Support',
          emailAddress: 'support@example.com'
        }
      }]
    } as Organization;

    redraw();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Support');
    expect(text).toContain('support@example.com');
  });

  it('should group contact mediums by medium type instead of payload position', () => {
    component.orgInfo = {
      contactMedium: [
        {
          mediumType: 'PostalAddress',
          characteristic: {
            contactType: 'Billing address',
            street1: 'Main street 1',
            postCode: '28001',
            city: 'Madrid',
            country: 'Spain'
          }
        },
        {
          mediumType: 'TelephoneNumber',
          characteristic: {
            contactType: 'Sales phone',
            phoneNumber: '+34 900 000 000'
          }
        },
        {
          mediumType: 'Email',
          characteristic: {
            contactType: 'Support email',
            emailAddress: 'support@example.com'
          }
        },
        {
          mediumType: 'Email',
          characteristic: {
            contactType: 'Sales email',
            emailAddress: 'sales@example.com'
          }
        }
      ]
    } as Organization;

    const contacts = component.supportContacts;

    expect(contacts.map(contact => contact.kind)).toEqual(['email', 'email', 'phone', 'address']);
    expect(contacts.map(contact => contact.value)).toEqual([
      'support@example.com',
      'sales@example.com',
      '+34 900 000 000',
      'Main street 1, 28001 Madrid, Spain'
    ]);
  });
});
