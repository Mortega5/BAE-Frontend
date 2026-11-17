import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { TileCardComponent } from './tile-card.component';

describe('TileCardComponent', () => {
  let fixture: ComponentFixture<TileCardComponent>;
  let component: TileCardComponent;
  const anchor = () => fixture.nativeElement.querySelector('a.app-tile-card-link') as HTMLAnchorElement | null;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [TileCardComponent, RouterTestingModule] }).compileComponents();
    fixture = TestBed.createComponent(TileCardComponent);
    component = fixture.componentInstance;
  });

  it('has no link unless it is given one', () => {
    component.clickable = true;
    fixture.detectChanges();

    expect(anchor()).toBeNull();
  });

  it('emits cardClick when it is clickable and has no link', () => {
    const emitted = jasmine.createSpy('cardClick');
    component.cardClick.subscribe(emitted);
    component.clickable = true;
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.app-tile-card').click();

    expect(emitted).toHaveBeenCalledTimes(1);
  });

  it('covers the card with a real link, named after what it shows, so it can be opened in another tab', () => {
    component.link = '/dashboard/product-inventory/products/urn:ngsi-ld:product:1';
    component.linkLabel = 'Hourly energy';
    fixture.detectChanges();

    expect(anchor()!.getAttribute('href')).toBe('/dashboard/product-inventory/products/urn:ngsi-ld:product:1');
    expect(anchor()!.getAttribute('aria-label')).toBe('Hourly energy');
    expect(fixture.nativeElement.querySelector('.app-tile-card').hasAttribute('data-clickable')).toBeTrue();
  });

  it('follows the link with the state it was given, and does not also emit cardClick', () => {
    const navigated = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
    const emitted = jasmine.createSpy('cardClick');
    component.cardClick.subscribe(emitted);
    component.clickable = true;
    component.link = '/somewhere/1';
    component.linkState = { inv: { id: '1' } };
    fixture.detectChanges();

    anchor()!.click();

    expect(navigated.calls.argsFor(0)[1]).toEqual(jasmine.objectContaining({ state: { inv: { id: '1' } } }));
    expect(emitted).not.toHaveBeenCalled();
  });
});
