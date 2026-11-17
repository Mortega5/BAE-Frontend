import { fileNameFromUrl, licenseTermOf, termsFilesOf } from './offering-terms';

describe('offering terms', () => {
  it('finds the license term', () => {
    const license = { name: 'License', description: 'MIT' };

    expect(licenseTermOf([{ name: 'Other' }, license])).toBe(license);
    expect(licenseTermOf([{ name: 'Other' }])).toBeUndefined();
    expect(licenseTermOf(undefined)).toBeUndefined();
  });

  it('lists the files of conditions, whatever the case of the term name, with the name they were uploaded under', () => {
    const files = termsFilesOf([
      { id: 't1', name: 'terms-file', description: 'https://media.example.org/files/abc123_Conditions%20v2.pdf' },
      { name: 'Terms-File', description: 'https://media.example.org/files/plain.pdf' },
      { name: 'terms-file', description: '' },
      { name: 'License', description: 'MIT' },
    ]);

    expect(files).toEqual([
      { id: 't1', name: 'Conditions v2.pdf', url: 'https://media.example.org/files/abc123_Conditions%20v2.pdf', attachmentType: 'terms-file' },
      { id: 'terms-file-1', name: 'plain.pdf', url: 'https://media.example.org/files/plain.pdf', attachmentType: 'terms-file' },
    ]);
  });

  it('tolerates a name that cannot be decoded', () => {
    expect(fileNameFromUrl('https://x/y/%E0%A4%A')).toBe('%E0%A4%A');
  });
});
