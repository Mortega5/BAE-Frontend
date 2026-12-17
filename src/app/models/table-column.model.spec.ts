import { actionButtonClass } from './table-column.model';

describe('actionButtonClass', () => {
  it('falls back to the primary background', () => {
    expect(actionButtonClass({})).toBe('table-input-action-bg');
  });

  it('uses the solid colour of the variant', () => {
    expect(actionButtonClass({ variant: 'danger' })).toContain('bg-danger-solid');
    expect(actionButtonClass({ variant: 'success' })).toContain('bg-success-solid');
  });

  it('adds buttonClass to the variant, and replaces the default background without one', () => {
    expect(actionButtonClass({ variant: 'danger', buttonClass: '!w-7' })).toMatch(/bg-danger-solid.*!w-7$/);
    expect(actionButtonClass({ buttonClass: 'bg-primary-100' })).toBe('bg-primary-100');
  });
});
