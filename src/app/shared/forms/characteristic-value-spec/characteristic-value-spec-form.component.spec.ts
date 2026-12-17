import { FormControl, FormGroup } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { environment } from 'src/environments/environment';
import { CharacteristicValueSpecFormComponent, CharValueType } from './characteristic-value-spec-form.component';

describe('CharacteristicValueSpecFormComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [CharacteristicValueSpecFormComponent], providers: [provideTranslateService()] }));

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
    expect(field.predefined).toBe(true);
  });

  describe('the line of a credentials configuration', () => {
    const withValue = (value: string, readonly = false) => {
      const component = make('credentialsConfiguration', readonly);
      component.form.controls['value'].setValue(value);
      return component;
    };

    it('says nothing is asked while it is empty, and the type and the claims when it is JSON', () => {
      expect(withValue('  ').summary).toBeUndefined();
      expect(withValue('{"credentialsType":"Op","claims":[{"name":"a"},{"name":"b"}]}').summary).toEqual({ type: 'Op', claims: 2, readable: true });
      expect(withValue('{"credentialsType":"Op"}').summary).toEqual({ type: 'Op', claims: 0, readable: true });
    });

    it('says it is not readable while it is not JSON', () => {
      expect(withValue('{"credentialsType":').summary).toEqual({ type: '', claims: 0, readable: false });
    });

    it('goes back to what it was when the edit is cancelled, and stays when it is accepted', () => {
      const component = withValue('{"credentialsType":"Old"}');

      component.open();
      component.form.controls['value'].setValue('{"credentialsType":"New"}');
      component.cancel();
      expect(component.form.controls['value'].value).toBe('{"credentialsType":"Old"}');
      expect(component.modalOpen).toBe(false);

      component.open();
      component.form.controls['value'].setValue('{"credentialsType":"New"}');
      component.accept();
      expect(component.form.controls['value'].value).toBe('{"credentialsType":"New"}');
      expect(component.modalOpen).toBe(false);
    });

    it('is emptied by removing it', () => {
      const component = withValue('{"credentialsType":"Op"}');

      component.clear();
      expect(component.summary).toBeUndefined();
    });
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
