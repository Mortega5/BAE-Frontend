import { ApiSourceModel } from './api-source.model';

describe('ApiSourceModel', () => {
    let model: ApiSourceModel;
    const operation = { id: 'list', action: 'read', path: '/items' } as any;

    beforeEach(() => {
        model = new ApiSourceModel('API_ACCESS._source_existing_hint_product');
    });

    it('makes a new API unless the seller says they have one, and says what reusing it does where it is used', () => {
        expect(model.existing).toBe(false);
        const options = (model.sourceFields[0] as any).options;
        expect(options[1]).toEqual(expect.objectContaining({ value: 'existing', description: 'API_ACCESS._source_existing_hint_product' }));

        model.sourceForm.patchValue({ source: 'existing' });
        expect(model.existing).toBe(true);
    });

    it('needs the endpoint and an operation for a new API', () => {
        expect(model.newValid).toBe(false);
        model.form.patchValue({ url: 'https://api.example.org/v1' });
        expect(model.newValid).toBe(false);
        model.setOperations([operation]);
        expect(model.newValid).toBe(true);
        model.setOperations([]);
        expect(model.newValid).toBe(false);
    });

    it('marks the form as touched by the seller when the operations change', () => {
        expect(model.form.dirty).toBe(false);
        model.setOperations([operation]);
        expect(model.form.dirty).toBe(true);
    });

    it('describes the API with what is sold and trims its endpoint', () => {
        model.form.patchValue({ url: ' https://api.example.org/v1 ' });
        model.setOperations([operation]);

        expect(model.definition({ name: 'Weather API', description: 'About it', version: '2.0' })).toEqual({
            name: 'Weather API', description: 'About it', version: '2.0', url: 'https://api.example.org/v1', operations: [operation],
        });
    });

    describe('credentials configuration', () => {
        const config = '{"credentialsType":"OperatorCredential"}';

        it('is optional by default: an API is valid without it', () => {
            model.form.patchValue({ url: 'https://api.example.org/v1' });
            model.setOperations([operation]);

            expect(model.credentialsRequired).toBe(false);
            expect(model.newValid).toBe(true);
        });

        it('is mandatory when the form asks for it: the API is not valid until it is given', () => {
            const required = new ApiSourceModel(undefined, true);
            required.form.patchValue({ url: 'https://api.example.org/v1' });
            required.setOperations([operation]);
            expect(required.newValid).toBe(false);

            required.setCredentials('   ');
            expect(required.newValid).toBe(false);

            required.setCredentials(config);
            expect(required.newValid).toBe(true);
            expect(required.credentialsObject).toEqual({ credentialsType: 'OperatorCredential' });
        });

        it('is not an object when it is not JSON, so nothing invalid is written', () => {
            model.setCredentials('not json');
            expect(model.credentialsObject).toBeUndefined();
            model.setCredentials('[1]');
            expect(model.credentialsObject).toBeUndefined();
        });

        it('is not valid when what is written is not a configuration, even if nothing shows the fields', () => {
            const required = new ApiSourceModel(undefined, true);
            required.form.patchValue({ url: 'https://api.example.org/v1' });
            required.setOperations([operation]);

            required.setCredentials('not json');
            expect(required.newValid).toBe(false);
            required.setCredentials('{"claims":[]}');
            expect(required.newValid).toBe(false);
            required.setCredentials(config);
            expect(required.newValid).toBe(true);
        });
    });
});
