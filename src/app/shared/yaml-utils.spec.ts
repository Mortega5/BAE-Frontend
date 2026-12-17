import { dumpYaml, loadYaml } from './yaml-utils';

describe('yaml-utils', () => {
  it('parses plain YAML', () => {
    expect(loadYaml('replicas: 2\nimage:\n  tag: v1\nports:\n  - 80\n  - 443\n')).toEqual({ replicas: 2, image: { tag: 'v1' }, ports: [80, 443] });
  });

  it('expands merge keys, as the Helm values of a seller use them', () => {
    const text = 'base: &base\n  cpu: 1\n  memory: 2Gi\nworker:\n  <<: *base\n  cpu: 4\n';

    expect(loadYaml(text)).toEqual({ base: { cpu: 1, memory: '2Gi' }, worker: { cpu: 4, memory: '2Gi' } });
  });

  it('keeps a date as text, so the value stays what the seller typed when it is stored as JSON', () => {
    expect(loadYaml('since: 2001-12-14')).toEqual({ since: '2001-12-14' });
  });

  it('throws on invalid YAML, with the position of the error', () => {
    expect(() => loadYaml('a: [1, 2')).toThrow();
    try {
      loadYaml('a: [1, 2');
    } catch (error) {
      expect((error as { mark?: { position?: number } }).mark?.position).toBeTypeOf('number');
    }
  });

  it('dumps a value that loads back to the same value', () => {
    const value = { a: 1, b: ['x', 'yes'], c: { d: null, e: 'multi\nline' } };

    expect(loadYaml(dumpYaml(value))).toEqual(value);
  });
});
