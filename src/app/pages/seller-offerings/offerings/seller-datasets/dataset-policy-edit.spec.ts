import { Dataset } from 'src/app/services/dataset.service';
import { ClaimRestriction } from 'src/app/shared/forms/claim-restrictions/claim-restrictions';
import { buildDatasetProductCharacteristics, ownDatasetPolicies } from './dataset-policy';
import { DatasetPolicyEdit } from './dataset-policy-edit';

describe('DatasetPolicyEdit', () => {
  const simple = { id: 'urn:ngsi-ld:resource-specification:1', fileId: 'f-1', name: 'a', visibility: 'private' } as Dataset;
  const custom = { ...simple, id: 'urn:ngsi-ld:resource-specification:2', visibility: 'custom' } as Dataset;
  const roles: ClaimRestriction = { path: '$.roles', operator: 'odrl:hasPart', value: 'OPERATOR' };
  const own = { 'odrl:permission': { 'odrl:action': { '@id': 'odrl:read' } } };
  let locked: boolean;
  let dataset: Dataset;

  const edit = (stored: Dataset, characteristics: any[]) => {
    dataset = stored;
    const model = new DatasetPolicyEdit(() => dataset, () => [], () => locked);
    model.load(characteristics, stored);
    return model;
  };
  const policyOf = (characteristics: any[], stored: Dataset) => ownDatasetPolicies(characteristics, stored)[0];

  beforeEach(() => (locked = false));

  it('has nothing to change when the product has no policy of its dataset', () => {
    const model = edit(simple, []);
    expect(model.kind).toBe('none');
    expect(model.changed).toBe(false);
  });

  it('keeps the policy the system makes for a simple dataset, and writes the conditions the seller adds to it, with the path and the uid it had', () => {
    const stored = buildDatasetProductCharacteristics(simple);
    const model = edit(simple, stored);
    expect(model.kind).toBe('simple');
    expect(model.changed).toBe(false);

    model.setRestrictions([roles]);
    expect(model.changed).toBe(true);
    const written = policyOf(model.apply(stored), simple);
    expect(written['odrl:uid']).toBe(policyOf(stored, simple)['odrl:uid']);
    expect(JSON.stringify(written)).toContain('"http:jwtValue":"$.roles"');
    expect(JSON.stringify(written)).toContain('/private/f-1');
  });

  it('edits the text of the policy of a custom dataset and tells when it is not valid', () => {
    const stored = buildDatasetProductCharacteristics(custom, own);
    const model = edit(custom, stored);
    expect(model.kind).toBe('custom');
    expect(model.error).toBeUndefined();

    model.form.controls.policy.setValue('{');
    expect(model.error).toBe('DATASETS._policy_error_invalid_json');
    expect(model.apply(stored)).toBe(stored);

    model.form.controls.policy.setValue(JSON.stringify({ ...own, 'odrl:permission': { ...own['odrl:permission'], 'odrl:constraint': { 'http:jwtValue': '$.roles' } } }));
    expect(model.error).toBeUndefined();
    expect(JSON.stringify(policyOf(model.apply(stored), custom))).toContain('$.roles');
  });

  it('lets a simple policy become the seller\'s own, starting from the conditions it had, and says the kind changed', () => {
    const stored = buildDatasetProductCharacteristics(simple);
    const model = edit(simple, stored);
    model.setRestrictions([roles]);

    model.visibilityForm.controls.visibility.setValue('custom');
    expect(model.kind).toBe('custom');
    expect(model.visibilityChanged).toBe(true);
    expect(model.restrictions).toEqual([roles]);
    expect(JSON.stringify(policyOf(model.apply(stored), simple))).toContain('"http:jwtValue":"$.roles"');
  });

  it('lets the seller\'s own policy go back to the one the system makes, keeping its conditions', () => {
    const withRoles = { ...own, 'odrl:permission': { ...own['odrl:permission'], 'odrl:constraint': { '@type': 'odrl:Constraint', 'http:jwtValue': '$.roles', 'odrl:operator': { '@id': 'odrl:hasPart' }, 'odrl:rightOperand': 'OPERATOR' } } };
    const stored = buildDatasetProductCharacteristics(custom, withRoles);
    const model = edit(custom, stored);

    model.visibilityForm.controls.visibility.setValue('private');
    expect(model.kind).toBe('simple');
    expect(model.restrictions).toEqual([roles]);
    expect(model.visibilityChanged).toBe(true);
  });

  it('changes nothing while it is locked', () => {
    const stored = buildDatasetProductCharacteristics(simple);
    const model = edit(simple, stored);
    model.setRestrictions([roles]);
    locked = true;
    expect(model.changed).toBe(false);
    expect(model.apply(stored)).toBe(stored);
  });

  it('drops the conditions on claims that the credentials no longer have', () => {
    const stored = buildDatasetProductCharacteristics(simple);
    const model = edit(simple, stored);
    model.setRestrictions([roles]);
    model.dropOrphans();
    expect(model.restrictions).toEqual([]);
  });

  it('takes what was saved as loaded', () => {
    const stored = buildDatasetProductCharacteristics(simple);
    const model = edit(simple, stored);
    model.setRestrictions([roles]);
    model.markSaved();
    expect(model.changed).toBe(false);
  });
});
