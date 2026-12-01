import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';

import { MultipleSelectComponent } from './multiple-select.component';

describe('MultipleSelectComponent', () => {
  let component: MultipleSelectComponent;
  let fixture: ComponentFixture<MultipleSelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      imports: [HttpClientTestingModule, RouterTestingModule, TranslateModule.forRoot(), MultipleSelectComponent],
      declarations: []
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(MultipleSelectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows what an empty selection means only while nothing is selected', () => {
    component.emptyLabel = 'All uses';
    component.options = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
    const label = () => fixture.nativeElement.querySelector('[data-cy="multipleSelectEmptyLabel"]');

    fixture.detectChanges();
    expect(label()).not.toBeNull();

    component.writeValue(['a']);
    fixture.detectChanges();
    expect(label()).toBeNull();
  });

  it('has no such text unless one is given', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-cy="multipleSelectEmptyLabel"]')).toBeNull();
  });
});
