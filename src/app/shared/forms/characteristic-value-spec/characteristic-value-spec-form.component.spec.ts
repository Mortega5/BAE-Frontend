import { FormControl, FormGroup } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { environment } from 'src/environments/environment';
import { CharacteristicValueSpecFormComponent, CharValueType } from './characteristic-value-spec-form.component';

describe('CharacteristicValueSpecFormComponent', () => {
    beforeEach(() => TestBed.configureTestingModule({ imports: [CharacteristicValueSpecFormComponent],
        providers: [provideTranslateService()]
    }));

    const make = (valueType: CharValueType, readonly = false) => {
        const component = TestBed.createComponent(CharacteristicValueSpecFormComponent).componentInstance;
        component.valueType = valueType;
        component.readonly = readonly;
        component.form = new FormGroup({ value: new FormControl('') });
        return component;
    };

    it('writes an authorization policy with the policy field, which offers the predefined policies for the authorization of a product', () => {
        const [field] = make('authorizationPolicy').fields as any[];

        expect(field.type).toBe('odrlPolicy');
        expect(field.name).toBe('value');
        expect(field.predefined).toBe('authorization');
    });

    describe('the saved credential configurations', () => {
        let flag: boolean;
        beforeEach(() => {
            flag = environment.CREDENTIAL_TEMPLATES_ENABLED;
            environment.CREDENTIAL_TEMPLATES_ENABLED = true;
        });
        afterEach(() => (environment.CREDENTIAL_TEMPLATES_ENABLED = flag));

        it('are offered for a credentials configuration, with the feature on and where it can be written', () => {
            expect(make('credentialsConfiguration').showTemplatePicker).toBe(true);
            expect(make('credentialsConfiguration', true).showTemplatePicker).toBe(false);
            expect(make('object').showTemplatePicker).toBe(false);

            environment.CREDENTIAL_TEMPLATES_ENABLED = false;
            expect(make('credentialsConfiguration').showTemplatePicker).toBe(false);
        });
    });
});
