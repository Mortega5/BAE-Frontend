import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { FormGroup } from '@angular/forms';
import { fakeAsync, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { UsageServiceService } from 'src/app/services/usage-service.service';
import { UsageSpecGeneralInfoComponent } from './usage-spec-general-info.component';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('UsageSpecGeneralInfoComponent', () => {
  let component: UsageSpecGeneralInfoComponent;
  let fixture: ComponentFixture<UsageSpecGeneralInfoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    imports: [UsageSpecGeneralInfoComponent, RouterTestingModule, TranslateModule.forRoot()],
    providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
    .compileComponents();
    
    fixture = TestBed.createComponent(UsageSpecGeneralInfoComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('the name', () => {
    let usageService: UsageServiceService;

    beforeEach(() => {
      usageService = TestBed.inject(UsageServiceService);
    });

    const typeName = (name: string) => {
      const control = component.nameControl!;
      control.setValue(name);
      return control;
    };

    it('waits for the API and refuses a name that is taken', fakeAsync(() => {
      const spy = spyOn(usageService, 'isUsageSpecNameTaken').and.returnValue(of(true));
      component.form = new FormGroup({});
      component.formType = 'create';
      component.partyId = 'party-1';
      fixture.detectChanges();
      tick();

      const control = typeName('Cloud');
      expect(control.pending).toBeTrue();
      tick(500);

      expect(spy).toHaveBeenCalledWith('Cloud', 'party-1', undefined);
      expect(control.hasError('nonUniqueName')).toBeTrue();
    }));

    it('accepts a free name', fakeAsync(() => {
      spyOn(usageService, 'isUsageSpecNameTaken').and.returnValue(of(false));
      component.form = new FormGroup({});
      component.formType = 'create';
      component.partyId = 'party-1';
      fixture.detectChanges();
      tick();

      const control = typeName('Cloud');
      tick(500);

      expect(control.valid).toBeTrue();
    }));

    it('only asks about the name left after a pause, not about each keystroke', fakeAsync(() => {
      const spy = spyOn(usageService, 'isUsageSpecNameTaken').and.returnValue(of(false));
      component.form = new FormGroup({});
      component.formType = 'create';
      component.partyId = 'party-1';
      fixture.detectChanges();
      tick();

      typeName('C');
      tick(200);
      typeName('Cl');
      tick(200);
      typeName('Cloud');
      tick(500);

      expect(spy).toHaveBeenCalledTimes(1);
      expect(spy).toHaveBeenCalledWith('Cloud', 'party-1', undefined);
    }));

    it('refuses the name when the API cannot answer', fakeAsync(() => {
      spyOn(usageService, 'isUsageSpecNameTaken').and.returnValue(throwError(() => new Error('down')));
      component.form = new FormGroup({});
      component.formType = 'create';
      component.partyId = 'party-1';
      fixture.detectChanges();
      tick();

      const control = typeName('Cloud');
      tick(500);

      expect(control.hasError('nameCheckFailed')).toBeTrue();
    }));

    it('does not ask when editing a spec and the name is still its own', fakeAsync(() => {
      const spy = spyOn(usageService, 'isUsageSpecNameTaken').and.returnValue(of(true));
      component.form = new FormGroup({});
      component.formType = 'update';
      component.data = { id: 'u1', name: 'Mine' };
      component.currentSpecId = 'u1';
      component.partyId = 'party-1';
      fixture.detectChanges();
      tick();

      tick(500);

      expect(spy).not.toHaveBeenCalled();
      expect(component.nameControl!.valid).toBeTrue();
    }));
  });
});
