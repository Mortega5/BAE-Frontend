import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { ClaimRestriction, PolicyClaim, OPERATORS_BY_TYPE } from './claim-restrictions';
import { ClaimRestrictionsComponent } from './claim-restrictions.component';

describe('ClaimRestrictionsComponent', () => {
  let fixture: ComponentFixture<ClaimRestrictionsComponent>;
  let emitted: ClaimRestriction[][];

  const email: PolicyClaim = { name: 'email', path: '$.email', allowedValues: [], type: 'string', list: false, operators: OPERATORS_BY_TYPE.string };
  const age: PolicyClaim = { name: 'age', path: '$.age', allowedValues: [], type: 'number', list: false, operators: OPERATORS_BY_TYPE.number };
  const eq = (path: string, value: string | number): ClaimRestriction => ({ path, operator: 'odrl:eq', value });

  const setUp = (restrictions: ClaimRestriction[]) => {
    fixture = TestBed.createComponent(ClaimRestrictionsComponent);
    emitted = [];
    fixture.componentInstance.restrictionsChange.subscribe(value => emitted.push(value));
    fixture.componentRef.setInput('claims', [email, age]);
    fixture.componentRef.setInput('restrictions', restrictions);
    fixture.detectChanges();
  };

  const pick = (condition: number, option: string) => {
    const root: HTMLElement = fixture.nativeElement;
    (root.querySelectorAll('[data-cy="claimOperator"]')[condition] as HTMLButtonElement).click();
    fixture.detectChanges();
    (root.querySelector(`[data-cy="claimOperator-${option}"]`) as HTMLButtonElement).click();
    fixture.detectChanges();
  };

  beforeEach(() => TestBed.configureTestingModule({ imports: [ClaimRestrictionsComponent], providers: [provideTranslateService()] }));

  it('changes the operator to any of the options, not only to the first one', () => {
    setUp([eq('$.email', 'a@x.com')]);

    pick(0, 'neq');

    expect(emitted[0][0].operator).toBe('odrl:neq');
  });

  it('changes the condition that was clicked when there are several', () => {
    setUp([eq('$.email', 'a@x.com'), eq('$.age', 3)]);

    pick(1, 'gt');

    expect(emitted[0][0].operator).toBe('odrl:eq');
    expect(emitted[0][1]).toEqual({ path: '$.age', operator: 'odrl:gt', value: 3 });
  });

  it('keeps what was written when the operator changes, with the type of the claim', () => {
    setUp([eq('$.age', 7)]);

    pick(0, 'isAnyOf');

    expect(emitted[0][0].value).toEqual([7]);
  });

  it('does not rewrite the text of the value when the operator changes', () => {
    setUp([eq('$.email', 'a@x.com')]);
    const input = fixture.nativeElement.querySelector('input[type="text"]') as HTMLInputElement;
    input.value = 'a@x.com,b@y.com';
    input.dispatchEvent(new Event('change'));
    fixture.componentRef.setInput('restrictions', emitted[emitted.length - 1]);
    fixture.detectChanges();

    pick(0, 'isAnyOf');
    fixture.componentRef.setInput('restrictions', emitted[emitted.length - 1]);
    fixture.detectChanges();

    expect(emitted[emitted.length - 1][0].value).toEqual(['a@x.com', 'b@y.com']);
    expect(input.value).toBe('a@x.com,b@y.com');
  });
});
