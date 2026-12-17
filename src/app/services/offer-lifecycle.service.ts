import { Injectable, inject } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { OFFER_KIND_API, OFFER_KIND_DATASET, OFFER_KIND_SOFTWARE, offerKindOf } from 'src/app/models/offer-kind.model';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { ResourceSpecServiceService, ResourceSpecType } from 'src/app/services/resource-spec-service.service';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import { environment } from 'src/environments/environment';
import type { ProductOffering, ProductSpecification, ResourceSpecificationRef, ServiceSpecificationRef } from 'src/app/models/tmf/product-catalog';

/** What publishing and deleting an offer takes, shared by the offer form and the detail dock of the offers list.
 * Every method rejects with the HTTP error, so each caller tells the seller in its own way. */
@Injectable({ providedIn: 'root' })
export class OfferLifecycleService {
  private api = inject(ApiServiceService);
  private prodSpecService = inject(ProductSpecServiceService);
  private resSpecService = inject(ResourceSpecServiceService);
  private servSpecService = inject(ServiceSpecServiceService);


  /** Whether the proxy lets this draft be launched. Only asked when the launch validation is on (otherwise it always can);
   * a failed check counts as no. The proxy refuses the publish anyway, this is to say so before it is attempted. */
  async canBeLaunched(offerId: string): Promise<boolean> {
    if (!environment.LAUNCH_VALIDATION_ENABLED) return true;
    try {
      return (await this.api.checkOfferingLaunch(offerId)).canBeLaunched;
    } catch {
      return false;
    }
  }

  /** A published offer of a dataset, an API or a software needs what it sells to be published too: the dataset itself (a resource
   * specification for a file, a service specification for an address) and the product specification that points at it. */
  async publishSoldSpecs(prodSpec: ProductSpecification | null | undefined): Promise<void> {
    if (!prodSpec) return;
    const launched = { lifecycleStatus: 'Launched' };
    // Only what is not launched yet: the proxy makes the resource of a dataset file already launched and refuses to change its status
    await Promise.all([
      ...(prodSpec.resourceSpecification ?? []).map(async (ref: ResourceSpecificationRef) => {
        // A software is a resource specification of its own type, which is told by its id
        const type: ResourceSpecType = ref.id?.startsWith('urn:ngsi-ld:software-') ? 'SoftwareSpecification' : 'ResourceSpecification';
        const spec = await this.resSpecService.getResSpecById(ref.id, type);
        if (spec?.lifecycleStatus !== 'Launched') await lastValueFrom(this.resSpecService.updateResSpec(launched, ref.id, type));
      }),
      ...(prodSpec.serviceSpecification ?? []).map(async (ref: ServiceSpecificationRef) => {
        const spec = await this.servSpecService.getServSpecById(ref.id);
        if (spec?.lifecycleStatus !== 'Launched') await lastValueFrom(this.servSpecService.updateServSpec(launched, ref.id));
      }),
    ]);
    if (prodSpec.lifecycleStatus !== 'Launched') {
      await lastValueFrom(this.prodSpecService.updateProdSpec(launched, prodSpec.id as string));
      prodSpec.lifecycleStatus = 'Launched';
    }
  }

  /** Publishes a draft offer: what it sells first when it is a dataset or an API (`prodSpec` is its product specification), then the offer. */
  async publish(offer: ProductOffering, prodSpec: ProductSpecification | null | undefined): Promise<void> {
    const kind = offerKindOf(offer);
    if (kind === OFFER_KIND_DATASET || kind === OFFER_KIND_API || kind === OFFER_KIND_SOFTWARE) await this.publishSoldSpecs(prodSpec);
    await lastValueFrom(this.api.updateProductOffering({ lifecycleStatus: 'Launched' }, offer.id!));
  }

  async delete(offerId: string): Promise<void> {
    await lastValueFrom(this.api.deleteProductOffering(offerId));
  }
}
