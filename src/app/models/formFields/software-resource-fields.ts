import { FormField } from './form-field.model';

/** The optional configuration of a software resource specification, in the rows the form shows: distributable and experimental;
 * users, maintenance version and processes; major and minor version. A six column grid, so each row splits evenly. */
export const SOFTWARE_CONFIG_COLUMNS = 6;

export const SOFTWARE_CONFIG_FIELDS: FormField[] = [
  { name: 'isDistributable', label: 'Distributable', type: 'boolean', required: false, colSpan: 3 },
  { name: 'isExperimental', label: 'Experimental', type: 'boolean', required: false, colSpan: 3 },
  { name: 'numUsersMax', label: 'Max number of users', type: 'number', placeholder: 'SOFTWARE_CONFIG._ph_numUsersMax', required: false, colSpan: 2 },
  { name: 'maintenanceVersion', label: 'Maintenance Version', type: 'string', placeholder: 'SOFTWARE_CONFIG._ph_maintenanceVersion', required: false, colSpan: 2 },
  { name: 'numberProcessActiveTotal', label: 'Max number of total processes', type: 'number', placeholder: 'SOFTWARE_CONFIG._ph_numberProcessActiveTotal', required: false, colSpan: 2 },
  { name: 'majorVersion', label: 'Major Version', type: 'string', placeholder: 'SOFTWARE_CONFIG._ph_majorVersion', required: false, colSpan: 3 },
  { name: 'minorVersion', label: 'Minor Version', type: 'string', placeholder: 'SOFTWARE_CONFIG._ph_minorVersion', required: false, colSpan: 3 },
  // No softwareSupportPackage picker: the proxy creates the support package together with the
  // SoftwareSpecification and links it, so there is nothing for the seller to choose.
];
