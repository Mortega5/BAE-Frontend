import { serviceSpecKind, serviceSpecTypeLabel } from './service-spec-type';

describe('serviceSpecKind', () => {
  it('is api for a service with the API operations', () => {
    expect(serviceSpecKind({ specCharacteristic: [{ name: 'apiUrl' }, { name: 'apiOperations' }] })).toBe('api');
  });

  it('is dataset for a service that serves a dataset from an address', () => {
    expect(serviceSpecKind({ specCharacteristic: [{ name: 'datasetUrl' }] })).toBe('dataset');
  });

  it('is dataset for a service that keeps the file of a dataset', () => {
    expect(serviceSpecKind({ specCharacteristic: [{ name: 'fileId' }] })).toBe('dataset');
  });

  it('is null for any other service', () => {
    expect(serviceSpecKind({ specCharacteristic: [{ name: 'Color' }] })).toBeNull();
    expect(serviceSpecKind({})).toBeNull();
  });
});

describe('serviceSpecTypeLabel', () => {
  it('names the kind, and keeps the @type or falls back to ServiceSpecification otherwise', () => {
    expect(serviceSpecTypeLabel({ specCharacteristic: [{ name: 'apiOperations' }] })).toBe('WORKSPACE._type_api');
    expect(serviceSpecTypeLabel({ '@type': 'CustomServiceSpecification' })).toBe('CustomServiceSpecification');
    expect(serviceSpecTypeLabel({})).toBe('ServiceSpecification');
  });
});
