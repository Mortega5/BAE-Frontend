import { FormField } from 'src/app/models/formFields/form-field.model';

/**
 * What the seller needs to know about each field of the DSP step: a short `hint` under the control where the format is not obvious, and a
 * longer `help` (the "?") with what the field does on the server (fdsc-edc). The texts are in `CREATE_PROD_SPEC._dsp_<field>_hint` and
 * `_dsp_<field>_help`. The fields that are obvious (the name of an endpoint) have none.
 */
const WITH_HINT = new Set(['upstreamAddress', 'transferPath']);
const WITH_HELP = new Set(['upstreamAddress', 'transferPath', 'transferType', 'targetSpecification', 'serviceConfiguration', 'credentialsConfig', 'policyConfig']);

/** The examples of the JSON fields, in place of the generic `{"key": "value"}`: what each one looks like when it is right. */
const PLACEHOLDERS: Record<string, string> = {
  targetSpecification: `{
  "@type": "AssetCollection",
  "refinement": [
    {
      "@type": "Constraint",
      "leftOperand": "http:path",
      "operator": "http:isInPath",
      "rightOperand": "/path"
    }
  ]
}`,
  serviceConfiguration: `{
  "defaultOidcScope": "openid",
  "authorizationType": "DEEPLINK",
  "oidcScopes": {
    "openid": {
      "credentials": [
        {
          "type": "OperatorCredential",
          "trustedIssuersLists": ["http://trusted-issuers-list:8080"]
        }
      ]
    }
  }
}`,
};

/** The fields of the DSP step, with their `hint`, `help` and example added. A field that is not one of them is returned as it is. */
export const withDspContext = (fields: FormField[]): FormField[] =>
  fields.map((field) => ({
    ...field,
    ...(WITH_HINT.has(field.name) ? { hint: `CREATE_PROD_SPEC._dsp_${field.name}_hint` } : {}),
    ...(WITH_HELP.has(field.name) ? { help: `CREATE_PROD_SPEC._dsp_${field.name}_help` } : {}),
    ...(field.name in PLACEHOLDERS && field.type === 'code' ? { placeholder: PLACEHOLDERS[field.name] } : {}),
    // The example has several lines, so the box has to have room for them
    ...((field.name === 'targetSpecification' || field.name === 'serviceConfiguration') && field.type === 'code' ? { minHeight: '260px' } : {}),
  })) as FormField[];

/** The blocks the step is drawn in: where the data is, who can reach it and how the access is provisioned. */
export const DSP_DATA_FIELDS = ['upstreamAddress', 'transferPath', 'transferType'];
export const DSP_ACCESS_FIELDS = ['targetSpecification', 'credentialsConfig', 'policyConfig'];
export const DSP_PROVISIONING_FIELDS = ['serviceConfiguration'];

export const dspFieldsNamed = (fields: FormField[], names: string[]): FormField[] =>
  fields.filter((field) => names.includes(field.name));
