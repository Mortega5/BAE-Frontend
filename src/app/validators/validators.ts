import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { environment } from 'src/environments/environment';
import { loadYaml } from 'src/app/shared/yaml-utils';
import { parsePhoneNumber } from 'libphonenumber-js/max';

export const pricePlanValidator: ValidatorFn = (form: AbstractControl): ValidationErrors | null => {
  const paymentOnline = form.get('paymentOnline')?.value;
  const priceComponents = form.get('priceComponents')?.value;

  if (paymentOnline && (!priceComponents || priceComponents.length === 0)) {
    return { priceComponentsRequired: true }; // Custom error
  }

  return null; // Validation passes
};

/** Group-level: flags `nonUniqueName` on the group when its `name` control clashes. */
export function uniqueNameValidatorFactory(getExistingNames: () => string[]): ValidatorFn {
  const isUnique = uniqueValueValidatorFactory(getExistingNames);
  return (control: AbstractControl): ValidationErrors | null => {
    const nameControl = control.get('name');
    return nameControl ? isUnique(nameControl) : null;
  };
}

/** Control-level: flags `nonUniqueName` on the control itself, so app-dynamic-form can show it
 * through the field's `errorMessages`. Case- and surrounding-whitespace-insensitive. */
export function uniqueValueValidatorFactory(getExistingValues: () => string[]): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value?.trim().toLowerCase();
    if (!value) return null;

    const existingValues = getExistingValues().map(n => n?.trim().toLowerCase());

    return existingValues.includes(value)
      ? { nonUniqueName: true }
      : null;
  };
}


/** Flags `reservedName` when the value is one of the names the proxy keeps for the system categories (case and surrounding whitespace do
 * not matter), since the category of a catalog is named after it and the proxy answers 409 to a catalog with one of them. */
export function reservedCatalogNameValidator(control: AbstractControl): ValidationErrors | null {
  const value = (control.value ?? '').toString().trim().toLowerCase();
  return value && environment.RESERVED_CATALOG_NAMES.includes(value) ? { reservedName: true } : null;
}

export function noWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
  const isWhitespace = (control.value || '').trim().length === 0;
  const isValid = !isWhitespace;
  return isValid ? null : { whitespace: true };
}

function isValidSingleValue(value: unknown, parse: (v: string) => void): boolean {
  if (typeof value !== 'string' || value.trim() === '') return true;
  try {
    parse(value);
    return true;
  } catch {
    return false;
  }
}

export function jsonValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value == null) return null;
  const values = Array.isArray(value) ? value : [value];
  return values.every(v => isValidSingleValue(v, JSON.parse)) ? null : { invalidJson: true };
}

export function yamlValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value == null) return null;
  const values = Array.isArray(value) ? value : [value];
  return values.every(v => isValidSingleValue(v, loadYaml)) ? null : { invalidYaml: true };
}

/** Validates the combined dialable string `app-phone-number-input` produces (e.g. "+34612345678").
 * Empty is left to `required` — this only rejects a non-empty, unparseable/invalid number. */
export function phoneNumberValidator(control: AbstractControl): ValidationErrors | null {
  const value = control.value;
  if (value == null || value === '') return null;
  try {
    const phoneNumber = parsePhoneNumber(value);
    return phoneNumber?.isValid() ? null : { invalidPhoneNumber: true };
  } catch {
    return { invalidPhoneNumber: true };
  }
}

const HOSTNAME_LABEL = /^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/i;

/** Flags `invalidHostname` when a non-empty value is neither a hostname nor an IP address: no protocol, no port, no path, no spaces. A name
 * is labels of letters, digits, hyphens and underscores (service names of a compose file have them) separated by dots, each at most 63
 * characters and none starting or ending with a hyphen, and at most 253 in all (a final dot is the fully qualified form). Four numbers
 * with dots are an IPv4 address, so each has to be between 0 and 255. An IPv6 address is accepted without brackets. Surrounding
 * whitespace is not held against it. Empty is left to `required`. */
export function hostnameValidator(control: AbstractControl): ValidationErrors | null {
  const value = (control.value ?? '').toString().trim();
  if (!value) return null;
  return isHostnameOrIp(value) ? null : { invalidHostname: true };
}

function isHostnameOrIp(value: string): boolean {
  if (value.includes(':')) return isIpv6(value);
  if (/^\d+(\.\d+){3}$/.test(value)) return value.split('.').every(part => Number(part) <= 255);
  const name = value.endsWith('.') ? value.slice(0, -1) : value;
  const labels = name.split('.');
  // The last label is never all digits (no top level domain is): four numbers are an IPv4 address, anything else of the kind is a typo
  return name.length > 0 && name.length <= 253 && labels.every(label => HOSTNAME_LABEL.test(label)) && !/^\d+$/.test(labels[labels.length - 1]);
}

function isIpv6(value: string): boolean {
  if (!/^[0-9a-f:.]+$/i.test(value)) return false;
  try {
    new URL(`http://[${value}]`);
    return true;
  } catch {
    return false;
  }
}

const EMAIL_LOCAL_PART = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i;

/** Flags `invalidEmail` when a non-empty value is not an address: a local part of at most 64 characters made of letters, digits and the
 * symbols an address allows, separated by single dots (none at either end), then `@` and a hostname. Stricter than the browser's own
 * check, which lets `a..b@x`, `a@b.` or a name with a space through. An IP address in brackets is not accepted. Surrounding whitespace is
 * not held against it. Empty is left to `required`. */
export function emailAddressValidator(control: AbstractControl): ValidationErrors | null {
  const value = (control.value ?? '').toString().trim();
  if (!value) return null;
  const at = value.lastIndexOf('@');
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  const isName = domain.length > 0 && !domain.includes(':') && !domain.endsWith('.') && !/^\d+(\.\d+){3}$/.test(domain) && isHostnameOrIp(domain);
  const valid = at > 0 && local.length <= 64 && EMAIL_LOCAL_PART.test(local) && isName;
  return valid ? null : { invalidEmail: true };
}

/** Flags `invalidPort` when a non-empty value is not a whole number between 1 and 65535. Empty is left to `required`. */
export function portValidator(control: AbstractControl): ValidationErrors | null {
  const value = (control.value ?? '').toString().trim();
  if (!value) return null;
  return /^\d{1,5}$/.test(value) && Number(value) >= 1 && Number(value) <= 65535 ? null : { invalidPort: true };
}

/** Every leaf path of a parsed YAML/JSON tree, dotted. `{a: {b: 1}}` yields `['a.b']`. */
export function leafPaths(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }
  return Object.entries(value as Record<string, unknown>)
    .flatMap(([key, child]) => leafPaths(child, prefix ? `${prefix}.${key}` : key));
}

/**
 * A provider has two value channels and a key belongs to exactly one of them: `values` is applied
 * below everything the consumer sets, `enforcedValues` above it. Writing a key in both is never what
 * the author meant — the default can never take effect — and nothing downstream would report it, so
 * it is caught here rather than left to surface as a deployment that ignores half the configuration.
 *
 * @returns the shadowed keys under `shadowedKeys`, or null when the two channels are disjoint
 */
export const disjointValueChannelsValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const parse = (raw: unknown): unknown => {
    const text = Array.isArray(raw) ? raw[0] : raw;
    if (typeof text !== 'string' || !text.trim()) return null;
    try {
      return loadYaml(text);
    } catch {
      return null; // shape errors belong to yamlValidator, not here
    }
  };

  const defaults = new Set(leafPaths(parse(group.get('values')?.value)));
  const shadowed = leafPaths(parse(group.get('enforcedValues')?.value)).filter(path => defaults.has(path));

  return shadowed.length > 0 ? { shadowedKeys: shadowed } : null;
};

// JavaScript equivalent of the backend filename regex: (?![\s\S]) enforces
// Python's absolute \Z end, and U+FEFF is non-whitespace in Python.
export function isValidFileName(name: string): boolean {
  // eslint-disable-next-line no-control-regex, no-irregular-whitespace
  return /^(?!\.{1,2}$)(?=.*(?:\S|﻿))[^/\\#?%\x00-\x1f\x7f-\x9f]+(?![\s\S])/su.test(name);
}
