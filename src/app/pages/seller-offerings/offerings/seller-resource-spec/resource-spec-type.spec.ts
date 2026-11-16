import { resourceSpecKind, resourceSpecTypeLabel } from './resource-spec-type';

describe('resourceSpecKind', () => {
  it('is dataset for the specs of a dataset file, and null for any other', () => {
    expect(resourceSpecKind({ category: 'dataset' })).toBe('dataset');
    expect(resourceSpecKind({ category: 'software' })).toBeNull();
    expect(resourceSpecKind({})).toBeNull();
  });
});

describe('resourceSpecTypeLabel', () => {
  it('names the dataset kind for the specs of a dataset file', () => {
    expect(resourceSpecTypeLabel({ category: 'dataset', '@type': 'ResourceSpecification' })).toBe('WORKSPACE._type_dataset');
  });

  it('keeps the @type otherwise, falling back to ResourceSpecification', () => {
    expect(resourceSpecTypeLabel({ '@type': 'SoftwareSpecification' })).toBe('SoftwareSpecification');
    expect(resourceSpecTypeLabel({})).toBe('ResourceSpecification');
  });
});
