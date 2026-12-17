/** What a product offering says about its terms: the text of its license and the files of its conditions. They travel in
 * `productOfferingTerm`, told apart by the name of each term. */

/** The name of the term that holds the text of the license. */
export const LICENSE_TERM = 'License';
/** The name of a term whose description is the address of a file with conditions. */
export const TERMS_FILE_TERM = 'terms-file';

export interface TermsFile {
  id: string;
  name: string;
  url: string;
  attachmentType: 'terms-file';
}

/** The term with the text of the license, if the offering has one. */
export function licenseTermOf<T extends { name?: string }>(terms: T[] | undefined): T | undefined {
  return (terms || []).find(term => term?.name === LICENSE_TERM);
}

/** The name a file shows with: the last part of its address, without the prefix the upload put before an underscore. */
export function fileNameFromUrl(value: string): string {
  const last = value.split('/').pop() || value;
  let decoded = last;
  try { decoded = decodeURIComponent(last); } catch { /* a name that is not encoded: it is used as it is */ }
  const underscore = decoded.indexOf('_');
  return underscore > -1 ? decoded.slice(underscore + 1) : decoded;
}

/** The files of conditions the offering points to. */
export function termsFilesOf(terms: { id?: string; name?: string; description?: string }[] | undefined): TermsFile[] {
  return (terms || [])
    .filter(term => String(term?.name || '').toLowerCase() === TERMS_FILE_TERM && term?.description)
    .map((term, index) => ({
      id: term.id || `terms-file-${index}`,
      name: fileNameFromUrl(term.description as string),
      url: term.description as string,
      attachmentType: TERMS_FILE_TERM as 'terms-file',
    }));
}
