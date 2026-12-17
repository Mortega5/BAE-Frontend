import { NgClass } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { IconComponent } from 'src/app/shared/icon/icon.component';
import { HelpIconComponent } from 'src/app/shared/help-icon/help-icon.component';
import { DropdownPanelComponent } from 'src/app/shared/dropdown-panel/dropdown-panel.component';
import { ClaimOperator, ClaimRestriction, ClaimType, OPERATORS_BY_TYPE, PolicyClaim, SET_OPERATORS } from './claim-restrictions';

/** What the buyer's credential has to carry to get what is sold: conditions on the claims of a credentials configuration. It only edits the list: what
 * the form does with it (writing it into a policy) and when it drops them (the configuration changes) is the form's, so that whatever sells
 * something with a credentials configuration and a policy uses the same. Nothing is shown while the configuration has no claim to choose from. */
@Component({
  selector: 'app-claim-restrictions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, IconComponent, TranslatePipe, ButtonComponent, DropdownPanelComponent, HelpIconComponent],
  template: `
    @if (claims.length > 0) {
    <div animate.enter="anim-swap" class="flex flex-col gap-3" data-cy="claimRestrictions">
      <h3 class="flex items-center gap-1 text-xl font-bold text-content">{{ 'CLAIM_RESTRICTIONS._title' | translate }}
        <app-help-icon [heading]="'CLAIM_RESTRICTIONS._title' | translate" [text]="'CLAIM_RESTRICTIONS._desc' | translate" dataCy="claimRestrictionsHelp" />
      </h3>
      @for (restriction of restrictions; let i = $index; track i) {
      <div class="flex flex-wrap items-center gap-2" data-cy="claimRestriction">
        <select class="bg-surface-input border border-line-input text-content text-sm rounded-lg focus:ring-primary-100 focus:border-primary-100 block p-2.5" [attr.aria-label]="'CLAIM_RESTRICTIONS._claim' | translate" (change)="changeClaim(i, text($event))">
          @for (claim of claims; track claim.path) {
          <option [value]="claim.path" [selected]="claim.path === restriction.path">{{ claim.name }}</option>
          }
        </select>
        <div class="relative">
          <button type="button" data-cy="claimOperator" aria-haspopup="listbox" [attr.aria-expanded]="openOperator === i" [attr.aria-label]="'CLAIM_RESTRICTIONS._operator' | translate"
            class="flex items-center gap-2 bg-surface-input border border-line-input text-content text-sm rounded-lg p-2.5" (click)="toggleOperator(i, $event)">
            {{ 'CLAIM_RESTRICTIONS._op_' + operatorKey(restriction.operator) | translate }}
            <app-icon name="chevron-down" class="inline-flex text-xs" />
          </button>
          @if (openOperator === i) {
          <app-dropdown-panel class="absolute left-0 top-full z-50 mt-2 w-80" role="listbox" (click)="$event.stopPropagation()">
            @for (operator of operatorsOf(restriction.path); track operator) {
            <button type="button" role="option" [attr.data-cy]="'claimOperator-' + operatorKey(operator)" [attr.aria-selected]="operator === restriction.operator"
              [ngClass]="operator === restriction.operator ? 'bg-surface-selected' : 'hover:bg-surface-hover'" class="flex w-full flex-col items-start gap-0.5 px-3 py-2.5 text-left"
              (click)="pickOperator(i, operator, $event)">
              <span class="text-sm font-semibold text-content">{{ 'CLAIM_RESTRICTIONS._op_' + operatorKey(operator) | translate }}</span>
              <span class="text-xs text-content-muted">{{ 'CLAIM_RESTRICTIONS._op_desc_' + operatorKey(operator) | translate }}</span>
            </button>
            }
          </app-dropdown-panel>
          }
        </div>
        <input class="bg-surface-input border border-line-input text-content text-sm rounded-lg focus:ring-primary-100 focus:border-primary-100 block p-2.5 min-w-40 flex-1" type="text" [attr.aria-label]="'CLAIM_RESTRICTIONS._value' | translate"
          [attr.list]="'claim-values-' + i" [value]="shown(restriction, i)" (change)="changeValue(i, text($event))" />
        <datalist [id]="'claim-values-' + i">
          @for (value of allowedOf(restriction.path); track value) {
          <option [value]="value"></option>
          }
        </datalist>
        <button type="button" data-cy="removeClaimRestriction" class="inline-flex text-xl text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300" [attr.title]="'CLAIM_RESTRICTIONS._remove' | translate"
          (click)="remove(i)">
          <app-icon name="circle-minus" />
          <span class="sr-only">{{ 'CLAIM_RESTRICTIONS._remove' | translate }}</span>
        </button>
      </div>
      }
      <app-button class="self-start" type="button" variant="secondary" size="sm" prefixIcon="plus" dataCy="addClaimRestriction" (click)="add()">
        {{ 'CLAIM_RESTRICTIONS._add' | translate }}
      </app-button>
    </div>
    }
  `,
})
export class ClaimRestrictionsComponent {
  @Input({ required: true }) claims: PolicyClaim[] = [];
  @Input({ required: true }) restrictions: ClaimRestriction[] = [];
  @Output() restrictionsChange = new EventEmitter<ClaimRestriction[]>();

  /** The condition whose list of operators is open. */
  openOperator: number | null = null;

  toggleOperator(index: number, event: Event): void {
    event.stopPropagation();
    this.openOperator = this.openOperator === index ? null : index;
  }

  pickOperator(index: number, operator: ClaimOperator, event: Event): void {
    event.stopPropagation();
    this.openOperator = null;
    this.changeOperator(index, operator);
  }

  /** A click anywhere else closes the list. */
  @HostListener('document:click')
  closeOperators(): void {
    this.openOperator = null;
  }

  /** What can be asked of a claim: the roles are only asked whether they have a name. */
  operatorsOf(path: string): ClaimOperator[] {
    return this.claims.find(claim => claim.path === path)?.operators ?? OPERATORS_BY_TYPE.string;
  }

  text(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  operatorKey(operator: ClaimOperator): string {
    return operator.slice('odrl:'.length);
  }

  /** What the value field shows: the text as it was typed while it still means the value of the condition, so that changing the operator does not rewrite it. */
  shown(restriction: ClaimRestriction, index: number): string {
    const typed = this.typedText.get(index);
    if (typed !== undefined && JSON.stringify(this.valueFor(restriction.path, restriction.operator, typed)) === JSON.stringify(restriction.value)) return typed;
    return Array.isArray(restriction.value) ? restriction.value.join(', ') : String(restriction.value ?? '');
  }

  /** The text of each value field as the seller typed it. */
  private readonly typedText = new Map<number, string>();

  allowedOf(path: string): string[] {
    return this.claims.find(claim => claim.path === path)?.allowedValues ?? [];
  }

  add(): void {
    const [first] = this.claims;
    if (first) this.restrictionsChange.emit([...this.restrictions, { path: first.path, operator: first.operators[0], value: this.valueFor(first.path, first.operators[0], first.allowedValues[0] ?? '') }]);
  }

  remove(index: number): void {
    this.typedText.clear();
    this.restrictionsChange.emit(this.restrictions.filter((_, i) => i !== index));
  }

  change(index: number, change: Partial<ClaimRestriction>): void {
    this.restrictionsChange.emit(this.restrictions.map((restriction, i) => (i === index ? { ...restriction, ...change } : restriction)));
  }

  /** Another claim keeps the condition when it can be asked the same way, and asks for the first way it can be asked when not. */
  changeClaim(index: number, path: string): void {
    const current = this.restrictions[index];
    const operators = this.operatorsOf(path);
    const operator = current && operators.includes(current.operator) ? current.operator : operators[0];
    this.change(index, { path, operator, value: this.valueFor(path, operator, current ? this.shown(current, index) : '') });
  }

  changeOperator(index: number, operator: string): void {
    const current = this.restrictions[index];
    if (current) this.change(index, { operator: operator as ClaimOperator, value: this.valueFor(current.path, operator as ClaimOperator, this.shown(current, index)) });
  }

  changeValue(index: number, text: string): void {
    const current = this.restrictions[index];
    if (!current) return;
    this.typedText.set(index, text);
    this.change(index, { value: this.valueFor(current.path, current.operator, text) });
  }

  /** What the operator takes: a set of values (written separated by commas) or one value, each with the type of the claim, since the PAP compares them with it. */
  private valueFor(path: string, operator: ClaimOperator, text: string): string | number | boolean | (string | number)[] {
    const type = this.claims.find(claim => claim.path === path)?.type ?? 'string';
    return SET_OPERATORS.includes(operator) ? text.split(',').map(value => typed(type, value.trim())).filter(value => value !== '' && value !== undefined) as (string | number)[] : typed(type, text.trim());
  }
}

/** A value as its claim holds it: a number as a number and a boolean as a boolean. What is not one is kept as text, so that the seller sees it and the form says it. */
function typed(type: ClaimType, text: string): string | number | boolean {
  if (type === 'number' && text !== '' && Number.isFinite(Number(text))) return Number(text);
  if (type === 'boolean' && (text === 'true' || text === 'false')) return text === 'true';
  return text;
}
