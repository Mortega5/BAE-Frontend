import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { CredentialConfigTemplate } from 'src/app/models/credential-config.model';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { CopyButtonComponent } from 'src/app/shared/copy-button/copy-button.component';
import { SchemaNode, SchemaShape } from 'src/app/shared/forms/credential-config-fields/credential-schema';
import { ClaimModel, ConfigModel, parseConfig } from 'src/app/shared/forms/credential-config-fields/credential-config.codec';
import { NewTabLinkDirective } from 'src/app/shared/new-tab-link/new-tab-link.directive';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';
import { TableColumn } from 'src/app/models/table-column.model';
import { ExpandableList } from 'src/app/shared/show-more/expandable-list';
import { ShowMoreComponent } from 'src/app/shared/show-more/show-more.component';
import { SellerOfferingsPaths } from '../../../seller-offerings.paths';

/** The preview of a saved credential configuration in the bottom dock of its list: what it is for, what it asks of a credential (its claims, with
 * the values each allows) and when it is valid. The list has all of it, so there is no request of its own. A configuration that the builder cannot
 * read (not a shape it knows) is shown as the JSON it is. */
@Component({
    selector: 'app-credential-config-detail',
    imports: [CommonModule, TranslateModule, ButtonComponent, CopyButtonComponent, NewTabLinkDirective, ShowMoreComponent, TableInputComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    @if (config) {
    <div class="grid gap-8 md:grid-cols-3" data-cy="credentialConfigDetail">
      <div class="flex flex-col gap-5 md:col-span-2">
        <section>
          <h4 class="mb-1 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'CREDENTIAL_CONFIGS._description' | translate }}</h4>
          @if (config.description) {
          <p class="line-clamp-4 whitespace-pre-line break-words text-sm text-content-secondary" [attr.title]="config.description">{{ config.description }}</p>
          } @else {
          <p class="text-sm italic text-content-muted">{{ 'PROD_SPEC_DETAIL._no_description' | translate }}</p>
          }
        </section>

        @if (schemaLines.length > 0) {
        <section data-cy="credentialConfigSchema">
          <h4 class="mb-1 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'CREDENTIAL_CONFIGS._schema' | translate }}</h4>
          <ul class="flex flex-col gap-0.5 rounded-lg border border-line p-3 text-sm">
            @for (line of schemaLines; track $index) {
            <li class="flex min-w-0 items-baseline gap-2" [style.padding-left.rem]="line.depth * 1.25">
              <span class="break-all font-medium text-content">{{ line.name }}</span>
              <span class="shrink-0 font-mono text-xs text-content-muted">{{ line.type }}</span>
            </li>
            }
          </ul>
        </section>
        }

        <section>
          <h4 class="mb-1 text-xs font-semibold uppercase tracking-wider text-content-muted">{{ 'CREDENTIAL_CONFIGS._block_requirements' | translate }}</h4>
          @if (model) {
            @if (model.claims.length > 0) {
            <app-table-input size="xs" data-cy="credentialConfigClaims" [columns]="claimColumns" [items]="vis.visible('claims', model.claims, 6)"
              [selectable]="false"></app-table-input>
            <div class="mt-2">
              <app-show-more [hidden]="vis.hidden('claims', model.claims, 6)" [expanded]="vis.isOpen('claims')" (toggled)="vis.toggle('claims')"></app-show-more>
            </div>
            } @else {
            <p class="text-sm italic text-content-muted">{{ 'CREDENTIAL_CONFIGS._claims_empty' | translate }}</p>
            }
          } @else {
          <pre class="max-h-48 overflow-auto rounded-lg border border-line p-3 text-xs text-content-secondary" data-cy="credentialConfigJson">{{ json }}</pre>
          }
        </section>
      </div>

      <aside class="flex flex-col gap-5">
        <dl class="grid content-start grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
          <dt class="text-content-muted">{{ 'CREDENTIAL_CONFIGS._credential_type' | translate }}</dt>
          <dd class="break-all font-mono text-xs text-content">{{ config.credentialsType || '-' }}</dd>

          @if (model?.format) {
          <dt class="text-content-muted">{{ 'CREDENTIAL_CONFIGS._format' | translate }}</dt>
          <dd class="break-all font-mono text-xs text-content" data-cy="credentialConfigFormat">{{ model?.format }}</dd>
          }

          @if (model?.validFromIso || model?.validToIso) {
          <dt class="text-content-muted">{{ 'CREDENTIAL_CONFIGS._valid_from' | translate }}</dt>
          <dd class="text-content">{{ model?.validFromIso ? (model?.validFromIso | date: 'dd/MM/yy, HH:mm') : '-' }}</dd>
          <dt class="text-content-muted">{{ 'CREDENTIAL_CONFIGS._valid_to' | translate }}</dt>
          <dd class="text-content">{{ model?.validToIso ? (model?.validToIso | date: 'dd/MM/yy, HH:mm') : '-' }}</dd>
          }

          <dt class="text-content-muted">{{ 'OFFERINGS._detail_version' | translate }}</dt>
          <dd class="text-content">{{ config.version }}</dd>

          <dt class="text-content-muted">{{ 'OFFERINGS._last_update' | translate }}</dt>
          <dd class="text-content">{{ config.updatedAt ? (config.updatedAt | date: 'dd/MM/yy, HH:mm') : '-' }}</dd>

          <dt class="text-content-muted">ID</dt>
          <dd class="flex min-w-0 items-center gap-1.5 text-xs text-content-secondary">
            <app-copy-button [value]="config.id"></app-copy-button>
            <span class="truncate" [attr.title]="config.id">{{ config.id }}</span>
          </dd>
        </dl>

        <div class="flex flex-wrap gap-2">
          <app-button variant="primary" size="sm" prefixIcon="pen-to-square" [appNewTabLink]="editPath">
            {{ 'OFFERINGS._detail_open' | translate }}
          </app-button>
        </div>
      </aside>
    </div>
    }
  `
})
export class CredentialConfigDetailComponent implements OnChanges {
  @Input() config?: CredentialConfigTemplate;
  /** The configuration as the builder reads it, when it can. */
  model?: ConfigModel;
  readonly vis = new ExpandableList();
  /** The fields of the description of the credential, one line each and indented by how deep they are; none when it has no description. */
  schemaLines: { name: string; type: string; depth: number }[] = [];

  /** The claims, as the other tables show them: what it is called, where it is in the credential, and the values it allows. */
  readonly claimColumns: TableColumn<ClaimModel>[] = [
    { header: 'CREDENTIAL_CONFIGS._claim_name', width: 'w-1/4', getValue: claim => claim.name, cellClass: 'break-words font-medium' },
    { header: 'CREDENTIAL_CONFIGS._claim_path', width: 'w-1/3', getValue: claim => claim.path, cellClass: 'break-all font-mono text-xs' },
    { header: 'CREDENTIAL_CONFIGS._claim_values', getValue: claim => claim.values.join(', ') || '-', cellClass: 'break-words' },
  ];

  ngOnChanges(): void {
    this.vis.reset();
    const parsed = this.config ? parseConfig(JSON.stringify(this.config.config)) : undefined;
    this.model = parsed?.ok ? parsed.model : undefined;
    this.schemaLines = this.model ? linesOf(this.model.schema, 0) : [];
  }

  get json(): string {
    return JSON.stringify(this.config?.config ?? {}, null, 2);
  }

  get editPath(): string {
    return SellerOfferingsPaths.credentialConfigs.edit(this.config!.id);
  }
}

/** The type of a field as it is written: `array<string>`, `array<object>`... */
const typeText = (shape: SchemaShape): string => (shape.type === 'array' && shape.items ? `array<${typeText(shape.items)}>` : shape.type);

/** The fields of a description in reading order, with how deep each is: the fields of an object, or of the objects that a list holds, go under it. */
function linesOf(nodes: SchemaNode[], depth: number): { name: string; type: string; depth: number }[] {
  return nodes.flatMap((node) => {
    let inner: SchemaShape | undefined = node;
    while (inner?.type === 'array') inner = inner.items;
    return [{ name: node.name, type: typeText(node), depth }, ...(inner?.type === 'object' && inner.children ? linesOf(inner.children, depth + 1) : [])];
  });
}
