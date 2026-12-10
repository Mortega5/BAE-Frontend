import { NgTemplateOutlet } from '@angular/common';
import { Component, Input, OnChanges, SimpleChanges, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { TranslateService } from '@ngx-translate/core';
import { SOFTWARE_CONFIG_FIELDS } from 'src/app/models/formFields/software-resource-fields';
import { SoftwareDeploymentDefinition } from 'src/app/models/software.model';
import type { SoftwareSpecification } from 'src/app/models/tmf/software-catalog';
import type { ProductSpecification } from 'src/app/models/tmf/product-catalog';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { artifactTypeOf } from 'src/app/shared/forms/software-package-config/software-resource-payload';
import { softwareResourceRefOf } from '../../seller-product-spec/product-spec-type';

/** The software an offer, a product specification or a resource specification is about: how it is deployed (a Helm chart or a Docker image),
 * read from the package of its resource specification, which takes two requests. The link to the resource specification is not here: the
 * detail already lists the resources it links to. */
@Component({
    selector: 'app-software-detail',
    imports: [TranslatePipe, NgTemplateOutlet],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <ng-template #deploymentRows>
      <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
        <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._deployment_type' | translate }}</dt>
        <dd class="line-clamp-2 text-content">{{ 'PACKAGE_DEPLOYMENT._type_' + deployment?.type | translate }}</dd>
        @if (deployment?.type === 'helm') {
          <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._deployment_repository' | translate }}</dt>
          <dd class="line-clamp-2 break-all text-content" [attr.title]="prop('repository')">{{ prop('repository') }}</dd>
          <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._deployment_chart' | translate }}</dt>
          <dd class="line-clamp-2 break-words text-content" [attr.title]="prop('chart')">{{ prop('chart') }}</dd>
          <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._deployment_chart_version' | translate }}</dt>
          <dd class="line-clamp-2 break-words text-content" [attr.title]="prop('version')">{{ prop('version') }}</dd>
        } @else {
          <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._deployment_image' | translate }}</dt>
          <dd class="line-clamp-2 break-all text-content" [attr.title]="prop('image')">{{ prop('image') }}</dd>
          <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._deployment_tag' | translate }}</dt>
          <dd class="line-clamp-2 break-words text-content" [attr.title]="prop('tag')">{{ prop('tag') }}</dd>
        }
        <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._deployment_artifact' | translate }}</dt>
        <dd class="line-clamp-2 break-words text-content" [attr.title]="artifact">{{ artifact }}</dd>
      </dl>
    </ng-template>

    @if (full) {
      <div class="grid items-start gap-x-8 gap-y-5 md:grid-cols-2">
        @if (deployment) {
          <section>
            <h4 class="mb-2 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'SOFTWARE_CONFIG._deployment' | translate }}</h4>
            <ng-container *ngTemplateOutlet="deploymentRows"></ng-container>
          </section>
        } @else if (!loading) {
          <p class="text-sm italic text-content-muted">{{ 'OFFER_KIND_DETAIL._no_deployment' | translate }}</p>
        }
        @if (configuration.length) {
          <section>
            <h4 class="mb-2 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'CREATE_RES_SPEC._advanced_config' | translate }}</h4>
            <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
              @for (item of configuration; track item.name) {
                <dt class="text-content-muted">{{ 'SOFTWARE_CONFIG._label_' + item.name | translate }}</dt>
                <dd class="line-clamp-2 break-words text-content" [attr.title]="item.value">{{ item.value }}</dd>
              }
            </dl>
          </section>
        }
      </div>
    } @else {
      <section>
        <h4 class="mb-2 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'OFFER_KIND_DETAIL._software' | translate }}</h4>
        @if (deployment) {
          <ng-container *ngTemplateOutlet="deploymentRows"></ng-container>
        } @else if (!loading) {
          <p class="text-sm italic text-content-muted">{{ 'OFFER_KIND_DETAIL._no_deployment' | translate }}</p>
        }
      </section>
    }
  `
})
export class SoftwareDetailComponent implements OnChanges {
  private resSpecService = inject(ResourceSpecServiceService);
  private translate = inject(TranslateService);
  private cdr = inject(ChangeDetectorRef);

  /** The product specification, when it is what is shown (an offer or a product specification): its software is the one it points at. */
  @Input() spec?: ProductSpecification;
  /** The id of the software specification itself, when it is what is shown (a resource specification). */
  @Input() specId?: string;
  /** Everything about the software (the deployment and the configuration), as in its tab; otherwise only the basics of the deployment. */
  @Input() full = false;

  deployment?: SoftwareDeploymentDefinition;
  artifactType?: string;
  /** The optional configuration of the software, each one as the seller left it: a boolean as yes or no, anything not set as a dash. */
  configuration: { name: string; value: string }[] = [];
  loading = false;
  /** Discards the answer of a request made for something that is no longer the one shown. */
  private requestId = 0;

  async ngOnChanges(changes: SimpleChanges): Promise<void> {
    if (!changes['spec'] && !changes['specId']) return;
    const request = ++this.requestId;
    this.deployment = undefined;
    this.artifactType = undefined;
    this.configuration = [];
    const ref = this.specId ? { id: this.specId } : softwareResourceRefOf(this.spec);
    if (!ref?.id) return;
    this.loading = true;
    try {
      const resource = await this.resSpecService.getResSpecById(ref.id, 'SoftwareSpecification');
      if (request !== this.requestId) return;
      this.configuration = this.configurationOf(resource);
      const packageId = resource?.softwareSupportPackage?.id;
      if (!packageId) return;
      const pkg = await firstValueFrom(this.resSpecService.getSoftwareSupportPackage(packageId));
      if (request !== this.requestId) return;
      const chars = pkg?.resourceCharacteristic ?? [];
      this.deployment = chars.find(c => c.name === 'deploymentDefinition')?.value as SoftwareDeploymentDefinition | undefined;
      this.artifactType = chars.find(c => c.name === 'artifactType')?.value as string | undefined;
    } catch {
      // Nothing to show: the detail says the deployment could not be read
    } finally {
      if (request === this.requestId) this.loading = false;
      // What was read above comes after an await, outside any event of this view
      this.cdr.markForCheck();
    }
  }

  private configurationOf(resource: SoftwareSpecification | undefined): { name: string; value: string }[] {
    return SOFTWARE_CONFIG_FIELDS.map(field => {
      const value = (resource as Record<string, unknown> | undefined)?.[field.name];
      const shown = field.type === 'boolean'
        ? this.translate.instant(value ? 'SOFTWARE_CONFIG._yes' : 'SOFTWARE_CONFIG._no')
        : value === undefined || value === null || value === '' ? '-' : String(value);
      return { name: field.name, value: shown };
    });
  }

  prop(name: string): string {
    return (((this.deployment?.properties ?? {}) as Record<string, unknown>)[name] as string | undefined) ?? '-';
  }

  /** What is deployed, as the package says or, for a package that does not say, as its definition tells. */
  get artifact(): string {
    return this.artifactType ?? (this.deployment ? artifactTypeOf(this.deployment) ?? '-' : '-');
  }
}
