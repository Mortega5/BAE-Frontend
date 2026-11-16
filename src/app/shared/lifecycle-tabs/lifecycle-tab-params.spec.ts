import { lifecycleTabParams } from './lifecycle-tab-state';

describe('lifecycleTabParams', () => {
  it('opens the tab of the status, Deleted also for the legacy Obsolete', () => {
    expect(lifecycleTabParams('Active')).toEqual({ status: 'Active' });
    expect(lifecycleTabParams('Launched')).toEqual({ status: 'Launched' });
    expect(lifecycleTabParams('Retired')).toEqual({ status: 'Retired' });
    expect(lifecycleTabParams('Obsolete')).toEqual({ status: 'Retired' });
  });

  it('gives nothing for a status without a tab', () => {
    expect(lifecycleTabParams('Rejected')).toBeUndefined();
    expect(lifecycleTabParams(undefined)).toBeUndefined();
    expect(lifecycleTabParams(null)).toBeUndefined();
  });
});
