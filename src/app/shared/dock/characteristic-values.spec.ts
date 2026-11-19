import { valueText, valuesText } from './characteristic-values';

describe('characteristic values as text', () => {
  it('writes plain values as they are and skips the empty ones', () => {
    expect(valueText('eu-west')).toBe('eu-west');
    expect(valueText(500)).toBe('500');
    expect(valueText(false)).toBe('false');
    expect(valueText(null)).toBe('');
    expect(valueText('')).toBe('');
  });

  it('writes what is not text out instead of showing [object Object]', () => {
    expect(valueText({ replicas: 3 })).toBe('{"replicas":3}');
    expect(valueText(['a', 'b'])).toBe('["a","b"]');
  });

  it('joins the values of a characteristic with their unit', () => {
    expect(valuesText([{ value: 500, unitOfMeasure: 'GB' }, { value: 1000, unitOfMeasure: 'GB' }])).toBe('500 GB, 1000 GB');
    expect(valuesText([{ value: 'SAML' }, { value: { a: 1 } }])).toBe('SAML, {"a":1}');
    expect(valuesText(undefined)).toBe('');
  });
});
