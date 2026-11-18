import { API_CHARACTERISTICS } from 'src/app/models/api-access.model';
import { soldAccessOf } from './sold-access';

describe('soldAccessOf', () => {
  const service = (name: string, value: unknown) => ({ specCharacteristic: [{ name, characteristicValueSpecification: [{ value }] }] });
  const api = (url: string, operations: unknown[]) => ({
    name: 'My API',
    specCharacteristic: [
      { name: API_CHARACTERISTICS.url, characteristicValueSpecification: [{ value: url }] },
      { name: API_CHARACTERISTICS.operations, characteristicValueSpecification: [{ value: operations }] },
    ],
  });
  const file = (value: unknown) => ({ resourceSpecCharacteristic: [{ name: 'fileUrl', resourceSpecCharacteristicValue: [{ value }] }] });

  it('is the address of a dataset the seller serves', () => {
    expect(soldAccessOf([service('datasetUrl', 'https://dsp.example.org/consumo')], [])).toEqual({
      kind: 'dataset', url: 'https://dsp.example.org/consumo', operations: [],
    });
  });

  it('is the address a dataset that is a file, and a service, is read from', () => {
    expect(soldAccessOf([service('fileUrl', 'https://files.example.org/private/f1')], [])).toEqual({
      kind: 'dataset', url: 'https://files.example.org/private/f1', operations: [],
    });
  });

  it('is the address of an API, with its operations', () => {
    const access = soldAccessOf([api('https://api.example.org', [{ id: 'op1', action: 'read', path: '/items' }])], []);

    expect(access?.kind).toBe('api');
    expect(access?.url).toBe('https://api.example.org');
    expect(access?.operations.map(operation => operation.path)).toEqual(['/items']);
  });

  it('is the address a dataset that is a file is read from', () => {
    expect(soldAccessOf([], [file('https://files.example.org/private/7c1e')])).toEqual({
      kind: 'dataset', url: 'https://files.example.org/private/7c1e', operations: [],
    });
  });

  it('prefers the address of a dataset the seller serves, then the API, then the file', () => {
    const dataset = service('datasetUrl', 'https://dsp.example.org/d');
    const anApi = api('https://api.example.org', []);
    const aFile = file('https://files.example.org/private/1');

    expect(soldAccessOf([anApi, dataset], [aFile])?.url).toBe('https://dsp.example.org/d');
    expect(soldAccessOf([anApi], [aFile])?.url).toBe('https://api.example.org');
  });

  it('is nothing for a product that sells none, or whose address is not an http one', () => {
    expect(soldAccessOf([], [])).toBeNull();
    expect(soldAccessOf([{ name: 'plain service' }], [{ name: 'plain resource' }])).toBeNull();
    expect(soldAccessOf([service('datasetUrl', 'javascript:alert(1)')], [file('ftp://files.example.org/x')])).toBeNull();
  });

  it('tolerates specifications that were not read', () => {
    expect(soldAccessOf(undefined as any, undefined as any)).toBeNull();
  });
});
