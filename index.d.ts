export type IdentificationField = 'canonical' | 'authorship' | 'identifiedBy' | 'dateIdentified';
/** Missing properties are allowed; explicitly present undefined is not a value. */
export type Identification = {readonly [K in IdentificationField]?: string | null};
export interface DiffOptions { readonly detectTransposition?: boolean; }
export interface IdentificationChange {
  field: IdentificationField; from: string | null | undefined; to: string | null | undefined;
}
export type IdentificationHint =
  | { code: 'WHITESPACE_ONLY' | 'UNICODE_NORMALIZATION_ONLY'; fields: [IdentificationField] }
  | { code: 'POSSIBLE_EPITHET_TYPO'; fields: ['canonical']; operation: 'insertion' | 'deletion' | 'substitution' }
  | { code: 'POSSIBLE_EPITHET_TRANSPOSITION'; fields: ['canonical'] }
  | { code: 'POSSIBLE_ROLE_SWAP'; fields: ['authorship', 'identifiedBy'] };
export function diffIdentification(before: Identification, after: Identification, options?: DiffOptions): {
  changes: IdentificationChange[]; hints: IdentificationHint[];
};
