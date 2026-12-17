import { ApiDefinition } from '../models/api-access.model';
import { apiIdOf, buildApiCharacteristics, buildApiProductSpec, buildApiServiceSpec, buildApiServiceSpecPatch, isApiProduct, isApiSpec, readApiDefinition, credentialsConfigurationOf, withCredentialsConfiguration } from './api.service';

const definition: ApiDefinition = {
    name: 'Inventory API',
    description: 'Items',
    version: '1.0',
    url: 'https://api.acme.example/v1',
    operations: [
        { id: 'list', action: 'read', path: '/items', description: 'List' },
        { id: 'get', action: 'read', path: '/items/{id}' },
    ],
};

describe('api definition', () => {
    it('writes the address and the operations as TMF633 characteristics', () => {
        const characteristics = buildApiCharacteristics(definition);

        expect(characteristics.map(c => c.name)).toEqual(['apiOperations', 'apiUrl']);
        expect(characteristics[1].characteristicValueSpecification?.[0].value).toBe('https://api.acme.example/v1');
    });

    it('reads back what it wrote', () => {
        const spec = { ...buildApiServiceSpec(definition, 'party-1'), id: 'urn:service:1' };

        expect(readApiDefinition(spec)).toEqual({ ...definition, openApiUrl: undefined, operations: [
                { id: 'list', action: 'read', path: '/items', description: 'List' },
                { id: 'get', action: 'read', path: '/items/{id}' },
            ] });
    });

    it('puts back the shape the TM Forum flattens: one operation comes as an object, its fields as one-item lists', () => {
        const spec = {
            name: 'A', version: '1',
            specCharacteristic: [
                { name: 'apiOperations', characteristicValueSpecification: [{ isDefault: true, value: { id: ['x'], action: ['use'], path: ['/y'] } }] },
                { name: 'apiUrl', characteristicValueSpecification: [{ isDefault: true, value: ['https://a.example'] }] },
            ],
        };

        expect(readApiDefinition(spec).operations).toEqual([{ id: 'x', action: 'use', path: '/y' }]);
        expect(readApiDefinition(spec).url).toBe('https://a.example');
    });

    it('recognises an API by its operations characteristic', () => {
        expect(isApiSpec(buildApiServiceSpec(definition, 'p'))).toBe(true);
        expect(isApiSpec({ specCharacteristic: [{ name: 'datasetUrl' }] })).toBe(false);
        expect(isApiSpec({})).toBe(false);
    });

    it('patches the definition without touching the owner', () => {
        const patch = buildApiServiceSpecPatch(definition);

        expect(Object.keys(patch).sort()).toEqual(['description', 'name', 'specCharacteristic', 'version']);
    });
});

describe('api product', () => {
    const service = { id: 'urn:ngsi-ld:service-specification:5f1e', href: 'urn:ngsi-ld:service-specification:5f1e', name: 'Inventory API' };

    it('points at the API, sells it whole and carries the marker and the policy', () => {
        const spec = buildApiProductSpec(service, definition, 'party-1');

        expect(spec.serviceSpecification).toEqual([{ id: service.id, href: service.href, name: 'Inventory API' }]);
        expect(spec.resourceSpecification).toEqual([]);
        expect(spec.productSpecCharacteristic?.map(c => c.name)).toEqual(['apiAccess', 'authorizationPolicy']);
        expect((spec.productSpecCharacteristic?.[1].productSpecCharacteristicValue?.[0].value as unknown[]).length).toBe(2);
    });

    it('carries the metadata and the configuration options of the seller after the marker and the policy, and the API keeps none of them', () => {
        const seats = { id: 'urn:seats', name: 'Seats', configurable: true, valueType: 'number', productSpecCharacteristicValue: [{ value: 1 }] };
        const license = { id: 'urn:license', name: 'License', configurable: false, valueType: 'string', productSpecCharacteristicValue: [{ value: 'MIT' }] };

        const spec = buildApiProductSpec(service, definition, 'party-1', 'Active', [], undefined, [license, seats]);

        expect(spec.productSpecCharacteristic?.map(c => c.name)).toEqual(['apiAccess', 'authorizationPolicy', 'License', 'Seats']);
        expect(buildApiCharacteristics(definition).map((c: any) => c.name)).toEqual(['apiOperations', 'apiUrl']);
    });

    it('is recognised by its marker, which holds the id of the API', () => {
        const spec = buildApiProductSpec(service, definition, 'party-1');

        expect(isApiProduct(spec)).toBe(true);
        expect(apiIdOf(spec)).toBe(service.id);
        expect(isApiProduct({ productSpecCharacteristic: [{ name: 'dataset' }] })).toBe(false);
    });
});


describe('credentials configuration of the product of an API', () => {
    const config = { credentialsType: 'OperatorCredential', claims: [] };
    const withConfig = { name: 'Credentials configuration', valueType: 'credentialsConfiguration', productSpecCharacteristicValue: [{ isDefault: true, value: config }] };

    it('reads it as text, and reads nothing when there is none', () => {
        expect(JSON.parse(credentialsConfigurationOf({ productSpecCharacteristic: [{ name: 'x', valueType: 'string' }, withConfig] }))).toEqual(config);
        expect(credentialsConfigurationOf({ productSpecCharacteristic: [{ name: 'x', valueType: 'string' }] })).toBe('');
        expect(credentialsConfigurationOf(undefined)).toBe('');
    });

    it('adds it with its schema when the product had none, and leaves the other characteristics as they are', () => {
        const other = { name: 'x', valueType: 'string' };
        const result = withCredentialsConfiguration([other], JSON.stringify(config));

        expect(result[0]).toBe(other);
        expect(result[1]).toEqual(expect.objectContaining({
            name: 'Credentials configuration', valueType: 'credentialsConfiguration', configurable: false,
            productSpecCharacteristicValue: [{ isDefault: true, value: config }],
        }));
        expect(result[1]['@schemaLocation']).toContain('credentialConfigCharacteristic.json');
    });

    it('replaces its value in place and keeps what else the characteristic had', () => {
        const stored = { ...withConfig, id: 'c1', name: 'My credentials', configurable: true };
        const result = withCredentialsConfiguration([stored, { name: 'x', valueType: 'string' }], '{"credentialsType":"Other"}');

        expect(result.length).toBe(2);
        expect(result[0]).toEqual(expect.objectContaining({ id: 'c1', name: 'My credentials', configurable: true }));
        expect(result[0].productSpecCharacteristicValue).toEqual([{ isDefault: true, value: { credentialsType: 'Other' } }]);
    });

    it('removes it when the text is emptied, and does nothing when there was none', () => {
        expect(withCredentialsConfiguration([withConfig, { name: 'x' }], '  ')).toEqual([{ name: 'x' }]);
        const none = [{ name: 'x' }];
        expect(withCredentialsConfiguration(none, '')).toBe(none);
    });
});

describe('credentials configuration kept by the API itself', () => {
    const credentialsConfiguration = { credentialsType: 'OperatorCredential', claims: [] };
    const definition = { name: 'A', version: '1', url: 'https://a.example', operations: [{ id: 'list', action: 'read' as const, path: '/items' }], credentialsConfiguration };

    it('writes it as a characteristic of the service specification, and reads it back', () => {
        const spec = buildApiServiceSpec(definition, 'party-1');
        const stored = spec.specCharacteristic?.find(c => c.valueType === 'credentialsConfiguration');

        expect(stored?.characteristicValueSpecification).toEqual([{ isDefault: true, value: credentialsConfiguration }]);
        expect(stored?.['@schemaLocation']).toContain('credentialConfigCharacteristic.json');
        expect(readApiDefinition(spec).credentialsConfiguration).toEqual(credentialsConfiguration);
    });

    it('writes none when the API has none, so an edit that does not know it does not invent it', () => {
        const spec = buildApiServiceSpec({ ...definition, credentialsConfiguration: undefined }, 'party-1');

        expect(spec.specCharacteristic?.some(c => c.valueType === 'credentialsConfiguration')).toBe(false);
        expect('credentialsConfiguration' in readApiDefinition(spec)).toBe(false);
    });
});
