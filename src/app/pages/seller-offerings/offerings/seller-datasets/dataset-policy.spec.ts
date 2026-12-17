import { Dataset } from 'src/app/services/dataset.service';
import { buildDatasetProductCharacteristics, checkDatasetPolicy, DATASET_POLICY_TEMPLATE, datasetPolicyPath, expectedDatasetPolicy, restrictDatasetPolicy, JsonObject } from './dataset-policy';

describe('dataset policy', () => {
    it('accepts the template', () => {
        const check = checkDatasetPolicy(DATASET_POLICY_TEMPLATE);
        expect(check.error).toBeUndefined();
        expect(check.policy!['odrl:permission']).toEqual({ 'odrl:action': { '@id': 'odrl:read' } });
    });

    const permission = { 'odrl:action': { '@id': 'odrl:read' } };
    const errors: [
        string,
        string,
        string
    ][] = [
        ['empty', '  ', 'DATASETS._policy_error_empty'],
        ['invalid JSON', '{', 'DATASETS._policy_error_invalid_json'],
        ['a list', '[]', 'DATASETS._policy_error_not_object'],
        ['no permission', '{}', 'DATASETS._policy_error_permission'],
        ['a permission list', JSON.stringify({ 'odrl:permission': [permission] }), 'DATASETS._policy_error_permission'],
        ['an assignee', JSON.stringify({ 'odrl:permission': { ...permission, 'odrl:assignee': 'x' } }), 'DATASETS._policy_error_assignee'],
        ['a top-level assignee', JSON.stringify({ 'odrl:assignee': 'x', 'odrl:permission': permission }), 'DATASETS._policy_error_assignee'],
        ['a plain IRI target', JSON.stringify({ 'odrl:permission': { ...permission, 'odrl:target': 'http://x' } }), 'DATASETS._policy_error_target'],
    ];
    errors.forEach(([name, text, error]) => it(`rejects ${name}`, () => expect(checkDatasetPolicy(text).error).toBe(error)));

    it('accepts a target that is an object', () => {
        const text = JSON.stringify({ 'odrl:permission': { ...permission, 'odrl:target': { 'odrl:and': [] } } });
        expect(checkDatasetPolicy(text).error).toBeUndefined();
    });

    const file = { id: 'urn:ngsi-ld:service-specification:1', fileId: 'f-1', visibility: 'private' } as Dataset;
    const address = { id: 'urn:ngsi-ld:service-specification:2', url: 'https://dsp.example.org/data/a', visibility: 'custom' } as Dataset;
    const refinement = (policy: any) => policy['odrl:permission']['odrl:target']['odrl:refinement'];

    it('grants a path of the file service for a file and the path of the address for one served by the seller', () => {
        expect(datasetPolicyPath(file)).toBe('/private/f-1');
        expect(datasetPolicyPath(address)).toBe('/data/a');
        expect(datasetPolicyPath({ ...address, url: 'https://dsp.example.org' })).toBe('/');
    });

    it('builds the policy of a private dataset: read, restricted to its path, with no assignee', () => {
        const policy = expectedDatasetPolicy('/private/f-1');
        expect((policy['odrl:permission'] as JsonObject)['odrl:action']).toEqual({ '@id': 'odrl:read' });
        expect(refinement(policy)).toEqual(expect.objectContaining({ 'odrl:leftOperand': 'http:path', 'odrl:rightOperand': '/private/f-1' }));
        expect(JSON.stringify(policy)).not.toContain('assignee');
    });

    describe('restricting the policy of the seller to the dataset', () => {
        it('adds the path to a target that has no refinement, or to a permission that has no target', () => {
            expect(refinement(restrictDatasetPolicy({ 'odrl:permission': permission }, '/private/f-1'))['odrl:rightOperand']).toBe('/private/f-1');
            const withTarget = restrictDatasetPolicy({ 'odrl:permission': { ...permission, 'odrl:target': { '@type': 'odrl:AssetCollection' } } }, '/private/f-1');
            expect(((withTarget['odrl:permission'] as Record<string, JsonObject>)['odrl:target'])['@type']).toBe('odrl:AssetCollection');
            expect(refinement(withTarget)['odrl:rightOperand']).toBe('/private/f-1');
        });

        it('and-s the path with the refinement the seller wrote, never replacing it', () => {
            const own = { '@type': 'odrl:Constraint', 'odrl:leftOperand': 'x' };
            const restricted = restrictDatasetPolicy({ 'odrl:permission': { ...permission, 'odrl:target': { 'odrl:refinement': own } } }, '/private/f-1');
            expect(refinement(restricted)['odrl:and']).toEqual([own, expect.objectContaining({ 'odrl:rightOperand': '/private/f-1' })]);
            const already = restrictDatasetPolicy({ 'odrl:permission': { ...permission, 'odrl:target': { 'odrl:refinement': { 'odrl:and': [own] } } } }, '/p');
            expect(refinement(already)['odrl:and'].length).toBe(2);
        });
    });

    describe('the characteristics of the product of a dataset', () => {
        it('are its mark and a policy that grants the path of a private dataset, with the uid of the dataset', () => {
            const [mark, policy] = buildDatasetProductCharacteristics(file);
            expect(mark.valueType).toBe('dataset');
            expect(policy.name).toBe('authorizationPolicy');
            expect(policy.valueType).toBe('authorizationPolicy');
            const [granted] = policy.productSpecCharacteristicValue![0].value as JsonObject[];
            expect(granted['odrl:uid']).toBe('urn:policy:dataset:1:f-1');
            expect(refinement(granted)['odrl:rightOperand']).toBe('/private/f-1');
        });

        it('carry the policy of the seller for a custom one, restricted to its path and with the uid forced whatever they wrote', () => {
            const [, policy] = buildDatasetProductCharacteristics(address, { 'odrl:uid': 'mine', 'odrl:permission': permission });
            const [granted] = policy.productSpecCharacteristicValue![0].value as JsonObject[];
            expect(granted['odrl:uid']).toBe('urn:policy:dataset:2:url');
            expect(refinement(granted)['odrl:rightOperand']).toBe('/data/a');
        });
    });
});
