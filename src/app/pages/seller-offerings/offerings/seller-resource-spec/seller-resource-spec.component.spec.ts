import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { TranslateModule } from '@ngx-translate/core';

import { Router } from '@angular/router';
import { SellerOfferingsPaths } from '../../seller-offerings.paths';
import { SellerResourceSpecComponent } from './seller-resource-spec.component';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('SellerResourceSpecComponent', () => {
  let component: SellerResourceSpecComponent;
  let fixture: ComponentFixture<SellerResourceSpecComponent>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    declarations: [SellerResourceSpecComponent],
    imports: [RouterTestingModule, TranslateModule.forRoot()],
    providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
      .compileComponents();

    fixture = TestBed.createComponent(SellerResourceSpecComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('goToCreate should emit seller create resource spec event', () => {
    spyOn(router, 'navigate');

    component.goToCreate();

    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.resourceSpecs.new()]);
  });

  it('goToUpdate should emit seller update resource spec event', () => {
    const res = { id: 'res-1' };
    spyOn(router, 'navigate');

    component.goToUpdate(res.id);

    expect(router.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.resourceSpecs.edit(res.id)]);
  });

  it('shows the dataset kind as the type of a dataset resource spec and the @type of the rest', () => {
    const type = component.resSpecColumns.find(c => c.header === 'OFFERINGS._type')!;

    expect(type.getValue!({ category: 'dataset', '@type': 'ResourceSpecification' })).toBe('WORKSPACE._type_dataset');
    expect(type.getValue!({ '@type': 'SoftwareSpecification' })).toBe('SoftwareSpecification');
    expect(type.getValue!({})).toBe('ResourceSpecification');
  });

  it('hasLongWord should detect long words and handle undefined', () => {
    expect(component.hasLongWord('short text', 20)).toBeFalse();
    expect(component.hasLongWord('averyveryverylongword', 10)).toBeTrue();
    expect(component.hasLongWord(undefined, 10)).toBeFalse();
  });

  it('lists the items of the active tab only, Deleted including the legacy Obsolete', async () => {
    const service = TestBed.inject(ResourceSpecServiceService);
    const spy = spyOn(service, 'getResourceSpecByUserPaged' as any).and.resolveTo({ items: [], total: 0 });
    component.partyId = 'party-1';
    const params = { offset: 0, limit: 10 } as any;

    await component.fetchResSpecs(params);
    expect((spy as any).calls.mostRecent().args[2]).toEqual(['Launched']);

    component.tabState.active = 'Active';
    await component.fetchResSpecs(params);
    expect((spy as any).calls.mostRecent().args[2]).toEqual(['Active']);

    component.tabState.active = 'Retired';
    await component.fetchResSpecs(params);
    expect((spy as any).calls.mostRecent().args[2]).toEqual(['Retired', 'Obsolete']);
  });
});
