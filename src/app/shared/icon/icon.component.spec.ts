import { ComponentFixture, TestBed } from '@angular/core/testing';
import { IconComponent } from './icon.component';
import { APP_ICONS } from './icons';

describe('IconComponent', () => {
  let fixture: ComponentFixture<IconComponent>;
  let component: IconComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [IconComponent] }).compileComponents();
    fixture = TestBed.createComponent(IconComponent);
    component = fixture.componentInstance;
  });

  it('should draw the registered icon as an SVG', () => {
    component.name = 'rocket';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('svg')).not.toBeNull();
    expect(component.icon).toBe(APP_ICONS['rocket']);
  });

  it('should be decorative unless it has a label', () => {
    component.name = 'rocket';
    fixture.detectChanges();
    const svg = fixture.nativeElement.querySelector('svg');
    expect(svg.getAttribute('aria-hidden')).toBe('true');

    component.label = 'Publish';
    fixture.componentRef.changeDetectorRef.markForCheck();
    expect(component.svgAttributes).toEqual({ role: 'img', 'aria-label': 'Publish' });
  });

  it('should draw nothing, without failing, for a name that is not registered', () => {
    component.name = 'not-an-icon' as never;
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('svg')).toBeNull();
  });
});
