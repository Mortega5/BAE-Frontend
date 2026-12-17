import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { FieldErrorComponent } from './field-error.component';

describe('FieldErrorComponent', () => {
  let fixture: ComponentFixture<FieldErrorComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [FieldErrorComponent],
    providers: [provideTranslateService()]
});
    fixture = TestBed.createComponent(FieldErrorComponent);
  });

  it('draws nothing while there is no message', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('p')).toBeNull();
  });

  it('draws the message as an alert', () => {
    fixture.componentInstance.message = 'SOME._key';
    fixture.detectChanges();
    const paragraph = fixture.nativeElement.querySelector('p');
    expect(paragraph.getAttribute('role')).toBe('alert');
    expect(paragraph.textContent).toContain('SOME._key');
  });
});
