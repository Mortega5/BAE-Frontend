import { Component, EventEmitter, Input, OnChanges, Output, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { faCopy, faToggleOff, faToggleOn } from '@fortawesome/pro-solid-svg-icons';
import { TranslateService } from '@ngx-translate/core';
import { TemplateBase } from 'src/app/models/template.model';
import { NotificationService } from 'src/app/services/notification.service';
import { TemplateRemover } from 'src/app/services/template-http.service';
import { LifecycleActionsComponent, LifecycleExtraAction } from 'src/app/shared/lifecycle-actions/lifecycle-actions.component';

/** The longest name a template can have (the proxy refuses a longer one). */
const MAX_NAME = 100;

/**
 * The name of a copy: the name of the template followed by the suffix ("(copy)", "(copy 2)"…). A name that would be longer than a template
 * can have is cut, so that the suffix, which is what tells the copy from the original, always fits.
 */
export function copyNameOf(name: string, suffix: string, max = MAX_NAME): string {
  if (name.length + 1 + suffix.length <= max) return `${name} ${suffix}`;
  return `${name.slice(0, Math.max(1, max - suffix.length - 1)).trimEnd()} ${suffix}`;
}

/** What makes a copy of a template, for the kind that offers it: it asks for the name of each attempt (1, 2, 3…) while the proxy says it is taken. */
export interface TemplateDuplicator {
  duplicate(template: TemplateBase, nameOf: (attempt: number) => string): Promise<TemplateBase>;
}

/** What switches a template of the platform on or off, for the kind that has them. */
export interface TemplateSwitcher {
  setEnabled(id: string, enabled: boolean): Promise<unknown>;
}

/** A template as the actions see it: what every kind has, and what only the kinds with templates of the platform add. */
type ActedTemplate = TemplateBase & { editable?: boolean; enabled?: boolean };

/** What can be done to a saved template of any kind: edit it in a new tab and delete it and, for the kinds that offer it, make a copy and switch
 * it on or off, for the actions slot of its dock or, compact, for a row of the list. Deleting does not touch what was already copied from it, and
 * a template that the user cannot change (`editable` is false: one of the platform) has no Delete. The texts are the ones of the kind: `textKey` is
 * its namespace, which has `_delete`, `_delete_confirm_title`/`_message` (with the name), `_delete_success` and `_delete_error` and, for what it offers,
 * `_view` (for a template that cannot be changed, which opens the same page), `_duplicate`, `_duplicate_success`, `_duplicate_error`, `_copy_suffix`, `_copy_suffix_n` (with the number), `_enable`, `_disable`, `_enabled_success`,
 * `_disabled_success` and `_switch_error`. */
@Component({
    selector: 'app-template-actions',
    imports: [LifecycleActionsComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <app-lifecycle-actions [textKey]="textKey" [itemId]="template?.id" [editPath]="template ? editPath(template.id) : undefined" [editLabel]="template?.editable === false ? textKey + '._view' : undefined"
      [canDelete]="!!template && template.editable !== false" [compact]="compact" [busy]="acting()" [deleteMessage]="deleteMessage"
      [extraActions]="extraActions" (extra)="onExtra($event)" (delete)="remove()"></app-lifecycle-actions>
  `
})
export class TemplateActionsComponent implements OnChanges {
  private notifications = inject(NotificationService);
  private translate = inject(TranslateService);

  @Input() template?: ActedTemplate;
  /** What deletes it: the service of its kind. */
  @Input({ required: true }) service!: TemplateRemover;
  /** The namespace of the texts of the kind, e.g. `CREDENTIAL_CONFIGS`. */
  @Input({ required: true }) textKey!: string;
  /** The route of the page that edits the template with the id given. */
  @Input({ required: true }) editPath!: (id: string) => string;
  /** Only the three dots menu, for a row of a table. */
  @Input() compact = false;
  /** Makes the "Duplicate" action appear: it makes the copy at once. */
  @Input() duplicator?: TemplateDuplicator;
  /** Makes the "Enable" / "Disable" action appear (for an administrator, on a template of the platform). */
  @Input() switcher?: TemplateSwitcher;
  /** The template was deleted, copied or switched from here: the list has to reload. */
  @Output() changed = new EventEmitter<void>();
  /** A signal: it is cleared after an await, where OnPush would not notice a plain field. */
  readonly acting = signal(false);
  extraActions: LifecycleExtraAction[] = [];

  ngOnChanges(): void {
    const actions: LifecycleExtraAction[] = [];
    if (this.template && this.duplicator) {
      actions.push({ id: 'duplicate', label: `${this.textKey}._duplicate`, icon: faCopy, dataCy: 'duplicateAction' });
    }
    if (this.template && this.switcher) {
      const on = this.template.enabled !== false;
      actions.push({
        id: on ? 'disable' : 'enable',
        label: `${this.textKey}._${on ? 'disable' : 'enable'}`,
        icon: on ? faToggleOff : faToggleOn,
        dataCy: on ? 'disableAction' : 'enableAction',
      });
    }
    this.extraActions = actions;
  }

  /** The text of the delete confirmation, with the name of the template. */
  get deleteMessage(): string {
    return this.translate.instant(`${this.textKey}._delete_confirm_message`, { name: this.template?.name ?? '' });
  }

  onExtra(id: string): void {
    if (id === 'duplicate') void this.duplicate();
    else if (id === 'enable' || id === 'disable') void this.switchTo(id === 'enable');
  }

  async remove(): Promise<void> {
    if (!this.template) return;
    await this.act(async () => {
      await this.service.remove(this.template!.id);
      this.notifications.showSuccess(`${this.textKey}._delete_success`);
    }, `${this.textKey}._delete_error`);
  }

  async duplicate(): Promise<void> {
    const source = this.template;
    if (!source || !this.duplicator) return;
    await this.act(async () => {
      const copy = await this.duplicator!.duplicate(source, (attempt) =>
        copyNameOf(
          source.name,
          this.translate.instant(attempt === 1 ? `${this.textKey}._copy_suffix` : `${this.textKey}._copy_suffix_n`, { n: attempt }),
        ),
      );
      this.notifications.showSuccess(this.translate.instant(`${this.textKey}._duplicate_success`, { name: copy.name }));
    }, `${this.textKey}._duplicate_error`);
  }

  async switchTo(enabled: boolean): Promise<void> {
    const template = this.template;
    if (!template || !this.switcher) return;
    await this.act(async () => {
      await this.switcher!.setEnabled(template.id, enabled);
      this.notifications.showSuccess(`${this.textKey}._${enabled ? 'enabled' : 'disabled'}_success`);
    }, `${this.textKey}._switch_error`);
  }

  /** Runs an action with the menu busy; what it did is told to the user, and the list reloads. A failure is told with what the proxy said. */
  private async act(action: () => Promise<void>, errorKey: string): Promise<void> {
    this.acting.set(true);
    try {
      await action();
      this.changed.emit();
    } catch (error: unknown) {
      const e = error as { error?: { error?: string; message?: string }; message?: string } | null | undefined;
      this.notifications.showError(errorKey, { details: e?.error?.error || e?.error?.message || e?.message });
    } finally {
      this.acting.set(false);
    }
  }
}
