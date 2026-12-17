import { renewPolicyIds } from './predefined-policies';

describe('renewPolicyIds', () => {
  const policy = {
    '@context': { odrl: 'http://www.w3.org/ns/odrl/2/' },
    '@type': 'odrl:Policy',
    'odrl:uid': 'urn:uuid:old',
    'odrl:permission': { 'odrl:uid': 'inner', 'odrl:action': { '@id': 'odrl:read' } },
  };

  it('gives the root a new id of its own, and nothing else changes', () => {
    const renewed = renewPolicyIds(policy);

    expect(renewed['odrl:uid']).toMatch(/^urn:uuid:[0-9a-f-]{36}$/);
    expect(renewed['odrl:uid']).not.toBe('urn:uuid:old');
    expect({ ...renewed, 'odrl:uid': undefined }).toEqual({ ...policy, 'odrl:uid': undefined });
  });

  it('never touches the references to the vocabulary or the ids that are not the root\'s', () => {
    const renewed = renewPolicyIds({ '@id': 'old', ...policy }) as any;

    expect(renewed['@id']).toMatch(/^urn:uuid:/);
    expect(renewed['odrl:permission']['odrl:action']).toEqual({ '@id': 'odrl:read' });
    expect(renewed['odrl:permission']['odrl:uid']).toBe('inner');
  });

  it('does not give an id to a policy that has none, and does not change the one it was given', () => {
    const bare = { '@type': 'odrl:Set' };

    expect(renewPolicyIds(bare)).toEqual({ '@type': 'odrl:Set' });
    renewPolicyIds(policy);
    expect(policy['odrl:uid']).toBe('urn:uuid:old');
  });

  it('gives a different id each time', () => {
    expect(renewPolicyIds(policy)['odrl:uid']).not.toBe(renewPolicyIds(policy)['odrl:uid']);
  });

  it('leaves an id that is not a text as it is', () => {
    expect(renewPolicyIds({ 'odrl:uid': { '@id': 'x' } })).toEqual({ 'odrl:uid': { '@id': 'x' } });
  });

  it('keeps an id that has a placeholder, so that the value given goes there, and renews the others', () => {
    const renewed = renewPolicyIds({ '@id': 'old', 'odrl:uid': 'urn:{{TARGET}}', uid: 'x' }) as any;

    expect(renewed['odrl:uid']).toBe('urn:{{TARGET}}');
    expect(renewed['@id']).toMatch(/^urn:uuid:/);
    expect(renewed.uid).toMatch(/^urn:uuid:/);
  });
});
