import { DockSelectionState } from './dock-selection-state';

describe('DockSelectionState', () => {
  it('opens an offer, closes it when the same one is picked again and switches when another is', () => {
    const state = new DockSelectionState();
    expect(state.selected).toBeUndefined();
    expect(state.tableMaxHeight).toBeNull();

    state.toggle({ id: 'a' });
    expect(state.selected.id).toBe('a');
    expect(state.tableMaxHeight).toContain('calc(100vh');

    state.toggle({ id: 'b' });
    expect(state.selected.id).toBe('b');

    state.toggle({ id: 'b' });
    expect(state.selected).toBeUndefined();
  });

  it('close should leave nothing selected', () => {
    const state = new DockSelectionState();
    state.toggle({ id: 'a' });
    state.close();
    expect(state.selected).toBeUndefined();
  });
});
