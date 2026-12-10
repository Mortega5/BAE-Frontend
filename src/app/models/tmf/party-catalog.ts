// Named aliases of the schemas of the generated party-catalog types. Import from here, not from the .d.ts.
import type { components as C } from '../party-catalog';

export type Organization_Update = C['schemas']['Organization_Update'];
export type Individual = C['schemas']['Individual'];
export type Organization = C['schemas']['Organization'];
export type Characteristic = C['schemas']['Characteristic'];
export type ContactMedium = C['schemas']['ContactMedium'];
// A contact medium as the profile pages edit it: tagged with a local id to find it in the list before it is saved.
// Every row has its characteristic (the type of the medium decides which of its fields are filled).
export type ContactMediumRow = ContactMedium & { id: string; characteristic: NonNullable<ContactMedium['characteristic']> };
