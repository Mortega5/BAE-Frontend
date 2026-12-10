import { Component, Input, OnChanges, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { ProductSpecification, ProductSpecificationRelationship } from 'src/app/models/tmf/product-catalog';
import { ExpandableList } from 'src/app/shared/show-more/expandable-list';
import { ShowMoreComponent } from 'src/app/shared/show-more/show-more.component';

/** The blueprint an offer sells: the components it deploys and the steps of its orchestration plan, in order. It all comes
 * with the product specification, so it needs no request. */
/** A step of the orchestration plan as it is stored: what it waits for is the id of a step, or a step. */
interface BlueprintStep {
  id: string;
  componentProductSpec: string;
  waitForHealthy?: boolean;
  dependsOn?: (string | { id?: string })[];
}

// The orchestration plan is stored on the product specification, but the schema does not declare it.
type BlueprintSpecification = ProductSpecification & { orchestrationPlan?: { steps?: BlueprintStep[] } };

@Component({
    selector: 'app-blueprint-detail',
    imports: [TranslatePipe, ShowMoreComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <section>
      <h4 class="mb-2 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'OFFER_KIND_DETAIL._blueprint' | translate }}</h4>
      @if (steps.length) {
        <ol class="flex flex-col gap-2 text-sm">
          @for (step of vis.visible('steps', steps, 8); track step.id; let i = $index) {
            <li class="flex min-w-0 items-baseline gap-3">
              <span class="w-5 shrink-0 text-right text-content-muted">{{ i + 1 }}.</span>
              <div class="min-w-0">
                <span class="break-words font-medium text-content">{{ componentName(step.componentProductSpec) }}</span>
                @if (dependencies(step).length) {
                  <span class="text-content-secondary"> · {{ 'OFFER_KIND_DETAIL._depends_on' | translate }} {{ dependencies(step).join(', ') }}</span>
                }
                @if (step.waitForHealthy) {
                  <span class="text-content-secondary"> · {{ 'OFFER_KIND_DETAIL._waits_healthy' | translate }}</span>
                }
              </div>
            </li>
          }
        </ol>
        <div class="mt-2">
          <app-show-more [hidden]="vis.hidden('steps', steps, 8)" [expanded]="vis.isOpen('steps')" (toggled)="vis.toggle('steps')"></app-show-more>
        </div>
      } @else if (components.length) {
        <p class="text-sm text-content">{{ componentNames.join(', ') }}</p>
      } @else {
        <p class="text-sm italic text-content-muted">{{ 'OFFER_KIND_DETAIL._no_steps' | translate }}</p>
      }
    </section>
  `
})
export class BlueprintDetailComponent implements OnChanges {
  @Input() spec?: BlueprintSpecification;
  readonly vis = new ExpandableList();

  ngOnChanges(): void {
    this.vis.reset();
  }

  get steps(): BlueprintStep[] {
    return this.spec?.orchestrationPlan?.steps ?? [];
  }

  /** The components of the blueprint: the products it depends on. */
  get components(): ProductSpecificationRelationship[] {
    return this.spec?.productSpecificationRelationship ?? [];
  }

  get componentNames(): string[] {
    return this.components.map(c => (c.name ?? c.id) as string);
  }

  componentName(id: string): string {
    return this.components.find(c => c.id === id)?.name ?? id;
  }

  /** The names of the steps this one waits for. */
  dependencies(step: BlueprintStep): string[] {
    return (step.dependsOn ?? []).map((dep) => {
      const target = this.steps.find(s => s.id === (typeof dep === 'string' ? dep : dep?.id));
      return target ? this.componentName(target.componentProductSpec) : (typeof dep === 'string' ? dep : dep?.id) as string;
    });
  }
}
