import { FormControl, FormGroup } from '@angular/forms';
import { credentialConfigValidator } from 'src/app/shared/forms/credential-config-fields/credential-config.codec';

/**
 * The credentials configuration a form asks for next to what it sells (an API, a dataset): the text of the configuration (JSON) in a control of
 * its own, and whether it is mandatory, which `requiredWhen` says each time it is asked, since for some forms it depends on what the seller chose.
 * What is written has to be a configuration the proxy accepts whether or not the fields that edit it are on screen (a step that is never opened
 * has none), and when it is mandatory it has to be there.
 */
export class CredentialsConfigModel {
  readonly form = new FormGroup({ value: new FormControl('', { nonNullable: true, validators: [credentialConfigValidator] }) });

  constructor(private readonly requiredWhen: () => boolean = () => false) {}

  get required(): boolean {
    return this.requiredWhen();
  }

  /** The configuration as written, without the blanks around it. */
  get text(): string {
    return this.form.controls.value.value.trim();
  }

  /** The configuration as an object, when it is written and is one; the form does not let it be saved otherwise. */
  get object(): Record<string, unknown> | undefined {
    const text = this.text;
    if (!text) return undefined;
    try {
      const value = JSON.parse(text);
      return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined;
    } catch {
      return undefined;
    }
  }

  /** What is written is a configuration, and there is one when it is mandatory. */
  get valid(): boolean {
    return this.form.valid && (!this.required || this.text !== '');
  }

  /** Puts a stored configuration in the form, as what was loaded and not as something the seller typed. */
  set(text: string): void {
    this.form.controls.value.setValue(text, { emitEvent: false });
    this.form.markAsPristine();
  }
}
