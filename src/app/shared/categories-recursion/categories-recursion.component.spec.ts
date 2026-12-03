import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { RouterTestingModule } from '@angular/router/testing';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { CategoriesRecursionComponent } from './categories-recursion.component';
import { LocaleDatePipe } from 'src/app/shared/pipes/locale-date.pipe';
import { provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';

describe('CategoriesRecursionComponent', () => {
  let component: CategoriesRecursionComponent;
  let fixture: ComponentFixture<CategoriesRecursionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    schemas: [NO_ERRORS_SCHEMA],
    declarations: [CategoriesRecursionComponent],
    imports: [LocaleDatePipe, RouterTestingModule, TranslateModule.forRoot()],
    providers: [provideHttpClient(withInterceptorsFromDi()), provideHttpClientTesting()]
})
    .compileComponents();
    
    fixture = TestBed.createComponent(CategoriesRecursionComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
