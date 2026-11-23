import { ApiSourceModel } from './api-source.model';

describe('ApiSourceModel', () => {
  let model: ApiSourceModel;
  const operation = { id: 'list', action: 'read', path: '/items' } as any;

  beforeEach(() => {
    model = new ApiSourceModel('API_ACCESS._source_existing_hint_product');
  });

  it('makes a new API unless the seller says they have one, and says what reusing it does where it is used', () => {
    expect(model.existing).toBeFalse();
    const options = (model.sourceFields[0] as any).options;
    expect(options[1]).toEqual(jasmine.objectContaining({ value: 'existing', description: 'API_ACCESS._source_existing_hint_product' }));

    model.sourceForm.patchValue({ source: 'existing' });
    expect(model.existing).toBeTrue();
  });

  it('needs the endpoint and an operation for a new API', () => {
    expect(model.newValid).toBeFalse();
    model.form.patchValue({ url: 'https://api.example.org/v1' });
    expect(model.newValid).toBeFalse();
    model.setOperations([operation]);
    expect(model.newValid).toBeTrue();
    model.setOperations([]);
    expect(model.newValid).toBeFalse();
  });

  it('marks the form as touched by the seller when the operations change', () => {
    expect(model.form.dirty).toBeFalse();
    model.setOperations([operation]);
    expect(model.form.dirty).toBeTrue();
  });

  it('describes the API with what is sold and trims its endpoint', () => {
    model.form.patchValue({ url: ' https://api.example.org/v1 ' });
    model.setOperations([operation]);

    expect(model.definition({ name: 'Weather API', description: 'About it', version: '2.0' })).toEqual({
      name: 'Weather API', description: 'About it', version: '2.0', url: 'https://api.example.org/v1', operations: [operation],
    });
  });
});
