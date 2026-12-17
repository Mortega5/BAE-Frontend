import { HttpEventType, HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { Dataset, DatasetService } from 'src/app/services/dataset.service';
import { DATASET_POLICY_TEMPLATE } from '../dataset-policy';
import { DatasetSourceModel } from './dataset-source.model';

describe('DatasetSourceModel', () => {
    let model: DatasetSourceModel;

    beforeEach(() => {
        model = new DatasetSourceModel('DATASETS._source_existing_hint');
    });

    it('offers the dataset the seller already has as the last way to have one, with the hint of the form', () => {
        const options = (model.sourceFields[0] as any).options;
        expect(options[options.length - 1]).toEqual(expect.objectContaining({ value: 'existing', description: 'DATASETS._source_existing_hint' }));
    });

    it('tells how the dataset is had', () => {
        model.sourceForm.patchValue({ source: 'url' });
        expect([model.urlSource, model.fileSource, model.existing]).toEqual([true, false, false]);
        model.sourceForm.patchValue({ source: 'file' });
        expect([model.urlSource, model.fileSource, model.existing]).toEqual([false, true, false]);
        model.sourceForm.patchValue({ source: 'existing' });
        expect([model.urlSource, model.fileSource, model.existing]).toEqual([false, false, true]);
    });

    it('needs the endpoint and its visibility for a new dataset made from one', () => {
        model.sourceForm.patchValue({ source: 'url' });
        model.form.patchValue({ visibility: 'private' });
        expect(model.newValid).toBe(false);
        model.urlForm.patchValue({ url: 'https://dsp.example.org/data', format: 'text/csv' });
        expect(model.newValid).toBe(true);
    });

    it('asks for the seller policy only for a new dataset that is custom, and checks it', () => {
        model.sourceForm.patchValue({ source: 'url' });
        model.form.patchValue({ visibility: 'custom' });
        expect(model.newIsCustom).toBe(true);
        expect(model.policyError(false)).toBeUndefined();
        expect(model.policy(false)).toBeUndefined();

        model.policyForm.patchValue({ policy: '{' });
        expect(model.policyError(true)).toBe('DATASETS._policy_error_invalid_json');

        model.sourceForm.patchValue({ source: 'existing' });
        expect(model.newIsCustom).toBe(false);
    });

    it('forgets the policy draft', () => {
        model.policyForm.patchValue({ policy: 'draft' });
        model.resetPolicy();
        expect(model.policyForm.value.policy).toBe(DATASET_POLICY_TEMPLATE);
    });

    it('makes the dataset from the endpoint, with the name given, and tells the progress of the upload until it is done', async () => {
        const created = { id: 'urn:ngsi-ld:service-specification:9' } as Dataset;
        const events = [{ type: HttpEventType.UploadProgress, loaded: 50, total: 100 }, new HttpResponse({ body: created })];
        const create = vi.fn().mockName('create').mockReturnValue(of(...events));
        const progress: (number | null)[] = [];
        model.sourceForm.patchValue({ source: 'url' });
        model.form.patchValue({ visibility: 'private' });
        model.urlForm.patchValue({ url: ' https://dsp.example.org/data ', format: 'text/csv' });

        const dataset = await model.create({ create } as unknown as DatasetService, 'Madrid dataset', percent => progress.push(percent));

        expect(dataset).toBe(created);
        expect(create).toHaveBeenCalledWith({ name: 'Madrid dataset', visibility: 'private', url: 'https://dsp.example.org/data', format: 'text/csv' }, undefined);
        expect(progress).toEqual([50, null]);
    });

    describe('credentials configuration', () => {
        const config = '{"credentialsType":"OperatorCredential"}';

        /** A dataset made from the endpoint or the file the seller chose, with everything else right. */
        const ready = (source: 'url' | 'file', credentialsEnabled = true) => {
            const made = new DatasetSourceModel('DATASETS._source_existing_hint', credentialsEnabled);
            made.sourceForm.patchValue({ source });
            made.form.patchValue({ visibility: 'private' });
            made.urlForm.patchValue({ url: 'https://data.example.org/set.csv', format: 'csv' });
            made.fileForm.patchValue({ file: { file: new File(['x'], 'x.csv') } });
            return made;
        };

        it('is mandatory for an endpoint: the dataset is not valid until it is given', () => {
            const made = ready('url');
            expect(made.credentials.required).toBe(true);
            expect(made.newValid).toBe(false);

            made.credentials.set(config);
            expect(made.newValid).toBe(true);
        });

        it('is optional for a file, and has to be right when it is given', () => {
            const made = ready('file');
            expect(made.credentials.required).toBe(false);
            expect(made.newValid).toBe(true);

            made.credentials.set('not json');
            expect(made.newValid).toBe(false);
            made.credentials.set(config);
            expect(made.newValid).toBe(true);
        });

        it('follows what the seller chooses: it becomes mandatory when the endpoint is chosen', () => {
            const made = ready('file');
            expect(made.credentials.required).toBe(false);
            made.sourceForm.patchValue({ source: 'url' });
            expect(made.credentials.required).toBe(true);
        });

        it('is not mandatory for a dataset the seller already has, nor when the form does not ask for it', () => {
            const made = ready('url');
            made.sourceForm.patchValue({ source: 'existing' });
            expect(made.credentials.required).toBe(false);
            expect(ready('url', false).credentials.required).toBe(false);
        });
    });

    describe('the conditions on the claims of the credentials configuration', () => {
        const config = (...names: string[]) => JSON.stringify({ credentialsType: 'Op', claims: names.map(name => ({ name, path: `$.${name}` })) });
        const jwtPaths = () => model.restrictions.map(restriction => restriction.path);
        const setConfig = (text: string) => model.credentials.form.controls.value.setValue(text);

        beforeEach(() => {
            model.sourceForm.patchValue({ source: 'url' });
            model.form.patchValue({ visibility: 'custom' });
            setConfig(config('role', 'org'));
        });

        it('can be on the claims of the configuration, and are written into the policy the seller edits', () => {
            const [role] = model.claims;
            model.setRestrictions([{ path: role.path, operator: 'odrl:eq', value: 'admin' }]);

            expect(model.restrictions).toEqual([{ path: role.path, operator: 'odrl:eq', value: 'admin' }]);
            expect(model.policyForm.value.policy).toContain('http:jwtValue');
        });

        it('go with the claim when the configuration no longer has it', () => {
            model.setRestrictions(model.claims.map(claim => ({ path: claim.path, operator: 'odrl:eq' as const, value: 'x' })));

            setConfig(config('role'));

            expect(jwtPaths()).toEqual([model.claims[0].path]);
        });

        it('all go when the configuration is taken away', () => {
            model.setRestrictions([{ path: model.claims[0].path, operator: 'odrl:eq', value: 'x' }]);

            setConfig('');

            expect(model.restrictions).toEqual([]);
            expect(model.policyForm.value.policy).not.toContain('http:jwtValue');
        });

        it('stay while the configuration is being typed and is not JSON yet', () => {
            model.setRestrictions([{ path: model.claims[0].path, operator: 'odrl:eq', value: 'x' }]);

            setConfig('{"credentialsType": "Op", "cla');

            expect(model.restrictions).toHaveLength(1);
        });

        it('are not written while the policy is not one', () => {
            model.policyForm.controls.policy.setValue('not json');

            model.setRestrictions([{ path: model.claims[0].path, operator: 'odrl:eq', value: 'x' }]);

            expect(model.policyForm.value.policy).toBe('not json');
        });

        describe('of a dataset whose policy the system makes', () => {
            beforeEach(() => model.form.patchValue({ visibility: 'private' }));

            it('have no policy to be written in, and are kept for the one that is made', () => {
                const restriction = { path: model.claims[0].path, operator: 'odrl:eq' as const, value: 'admin' };

                model.setRestrictions([restriction]);

                expect(model.restrictions).toEqual([restriction]);
                expect(model.policyForm.value.policy).toBe(DATASET_POLICY_TEMPLATE);
                expect((model.policy(false) as any)?.['odrl:permission']['odrl:constraint']['http:jwtValue']).toBe(restriction.path);
            });

            it('leave the policy to the system when there are none', () => {
                expect(model.policy(false)).toBeUndefined();
            });

            it('go with the claim when the configuration no longer has it', () => {
                model.setRestrictions([{ path: model.claims[1].path, operator: 'odrl:eq', value: 'x' }]);

                setConfig(config('role'));

                expect(model.restrictions).toEqual([]);
            });
        });
    });
});
