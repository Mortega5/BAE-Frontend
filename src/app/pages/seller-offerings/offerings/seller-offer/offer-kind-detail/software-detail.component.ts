import { firstValueFrom } from 'rxjs';
import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { SoftwareDeploymentDefinition } from 'src/app/models/software.model';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';

/** The software an offer sells: how it is deployed (a Helm chart or a Docker image), read from the package of its resource
 * specification, which is the one request this makes. */
@Component({
  selector: 'app-software-detail',
  standalone: true,
  imports: [TranslateModule],
  template: `
    <section>
      <h4 class="mb-2 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'OFFER_KIND_DETAIL._software' | translate }}</h4>
      @if (deployment) {
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._deployment_type' | translate }}</dt>
          <dd class="break-words text-content">{{ deployment.type }}</dd>
          <dt class="text-content-muted">{{ 'OFFER_KIND_DETAIL._deployment_artifact' | translate }}</dt>
          <dd class="break-all text-content">{{ artifact }}</dd>
        </dl>
      } @else if (!loading) {
        <p class="text-sm italic text-content-muted">{{ 'OFFER_KIND_DETAIL._no_deployment' | translate }}</p>
      }
    </section>
  `,
})
export class SoftwareDetailComponent implements OnChanges {
  /** The product specification of the offer. */
  @Input() spec: any;
  deployment?: SoftwareDeploymentDefinition;
  loading = false;

  constructor(private resSpecService: ResourceSpecServiceService) { }

  async ngOnChanges(changes: SimpleChanges): Promise<void> {
    if (!changes['spec']) return;
    this.deployment = undefined;
    const ref = (this.spec?.resourceSpecification ?? [])[0];
    if (!ref?.id) return;
    this.loading = true;
    const spec = this.spec;
    try {
      const resource = await this.resSpecService.getResSpecById(ref.id, 'SoftwareSpecification');
      const packageId = resource?.softwareSupportPackage?.id;
      if (!packageId || this.spec !== spec) return;
      const pkg = await firstValueFrom(this.resSpecService.getSoftwareSupportPackage(packageId));
      const char = (pkg?.resourceCharacteristic ?? []).find((c: any) => c.name === 'deploymentDefinition');
      if (this.spec === spec) this.deployment = (char as any)?.value;
    } catch {
      // Nothing to show: the detail says there is no deployment
    } finally {
      this.loading = false;
    }
  }

  /** What is deployed: the chart or the image, as its definition says. */
  get artifact(): string {
    const properties = (this.deployment?.properties ?? {}) as Record<string, any>;
    return this.deployment?.type === 'helm'
      ? [properties['chart'], properties['version']].filter(Boolean).join(' ')
      : [properties['image'], properties['tag']].filter(Boolean).join(':');
  }
}
