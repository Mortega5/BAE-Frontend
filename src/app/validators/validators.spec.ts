import { FormControl } from '@angular/forms';
import { emailAddressValidator, hostnameValidator, portValidator } from './validators';

describe('hostnameValidator', () => {
  const check = (value: any) => hostnameValidator(new FormControl(value));

  it('accepts hostnames, with a final dot, underscores or a single label', () => {
    ['smtp.example.org', 'mail', 'localhost', 'smtp-1.mail.example.org.', 'bae_smtp', 'A.B.c'].forEach(value =>
      expect(check(value)).withContext(value).toBeNull());
  });

  it('accepts IPv4 and IPv6 addresses', () => {
    ['10.0.0.1', '255.255.255.255', '::1', '2001:db8::1', 'fe80::1:2'].forEach(value =>
      expect(check(value)).withContext(value).toBeNull());
  });

  it('is not held up by surrounding whitespace, and leaves an empty value to required', () => {
    expect(check('  smtp.example.org ')).toBeNull();
    expect(check('')).toBeNull();
    expect(check(null)).toBeNull();
  });

  it('rejects a protocol, a port, a path or spaces', () => {
    ['smtp://smtp.example.org', 'smtp.example.org:587', 'smtp.example.org/path', 'smtp example.org', 'user@smtp.example.org'].forEach(value =>
      expect(check(value)).withContext(value).toEqual({ invalidHostname: true }));
  });

  it('rejects malformed names', () => {
    ['-smtp.example.org', 'smtp-.example.org', 'smtp..example.org', '.example.org', 'sm tp', 'a'.repeat(64) + '.org', ('a.').repeat(130) + 'org'].forEach(value =>
      expect(check(value)).withContext(value.slice(0, 20)).toEqual({ invalidHostname: true }));
  });

  it('rejects an IPv4 address with a number over 255, and an IPv6 that is not one', () => {
    ['256.1.1.1', '1.2.3.999', '1.2.3.4.5'].forEach(value => expect(check(value)).withContext(value).not.toBeNull());
    ['12345::1', 'gggg::1', ':::', '1:2:3:4:5:6:7:8:9'].forEach(value => expect(check(value)).withContext(value).toEqual({ invalidHostname: true }));
  });
});

describe('portValidator', () => {
  const check = (value: any) => portValidator(new FormControl(value));

  it('accepts a whole number between 1 and 65535, as text or number', () => {
    ['1', '25', '587', '65535', ' 465 ', 587].forEach(value => expect(check(value)).withContext(String(value)).toBeNull());
  });

  it('rejects zero, too big numbers, decimals, signs and text', () => {
    ['0', '65536', '100000', '58.7', '-25', '+25', 'smtp', '5 87', '0x50'].forEach(value =>
      expect(check(value)).withContext(value).toEqual({ invalidPort: true }));
  });

  it('leaves an empty value to required', () => {
    expect(check('')).toBeNull();
    expect(check(null)).toBeNull();
  });
});

describe('emailAddressValidator', () => {
  const check = (value: any) => emailAddressValidator(new FormControl(value));

  it('accepts ordinary addresses, with dots, plus tags, symbols and subdomains', () => {
    ['name@example.org', 'first.last@mail.example.org', 'user+tag@example.org', "o'neil@example.org", 'a_b-c@example.co.uk', 'admin@localhost']
      .forEach(value => expect(check(value)).withContext(value).toBeNull());
  });

  it('is not held up by surrounding whitespace, and leaves an empty value to required', () => {
    expect(check(' name@example.org ')).toBeNull();
    expect(check('')).toBeNull();
    expect(check(null)).toBeNull();
  });

  it('rejects what the browser lets through', () => {
    ['a..b@example.org', '.a@example.org', 'a.@example.org', 'name@example.', 'name@-example.org', 'name@exa mple.org']
      .forEach(value => expect(check(value)).withContext(value).toEqual({ invalidEmail: true }));
  });

  it('rejects a missing part, a second at sign in the local part, an IP and a long local part', () => {
    ['name', '@example.org', 'name@', 'a b@example.org', 'name@10.0.0.1', 'name@[::1]', 'a'.repeat(65) + '@example.org']
      .forEach(value => expect(check(value)).withContext(value.slice(0, 20)).toEqual({ invalidEmail: true }));
  });
});
