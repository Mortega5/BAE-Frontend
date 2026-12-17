import { CredentialsConfigModel } from './credentials-config.model';

describe('CredentialsConfigModel', () => {
    const config = '{"credentialsType":"OperatorCredential"}';

    it('is valid when empty unless it is mandatory, which is asked each time', () => {
        let mandatory = false;
        const model = new CredentialsConfigModel(() => mandatory);
        expect(model.valid).toBe(true);

        mandatory = true;
        expect(model.required).toBe(true);
        expect(model.valid).toBe(false);
        model.set('   ');
        expect(model.valid).toBe(false);
        model.set(config);
        expect(model.valid).toBe(true);
    });

    it('is not valid when what is written is not a configuration, mandatory or not', () => {
        const model = new CredentialsConfigModel();
        model.set('not json');
        expect(model.valid).toBe(false);
        model.set('{"claims":[]}');
        expect(model.valid).toBe(false);
        model.set(config);
        expect(model.valid).toBe(true);
    });

    it('reads what is written as text and as an object, and nothing when it is not an object', () => {
        const model = new CredentialsConfigModel();
        model.set(`  ${config}  `);
        expect(model.text).toBe(config);
        expect(model.object).toEqual({ credentialsType: 'OperatorCredential' });

        model.set('[1]');
        expect(model.object).toBeUndefined();
        model.set('');
        expect(model.object).toBeUndefined();
    });

    it('is loaded as what was stored, not as something the seller typed', () => {
        const model = new CredentialsConfigModel();
        model.form.markAsDirty();
        model.set(config);
        expect(model.form.dirty).toBe(false);
    });
});
