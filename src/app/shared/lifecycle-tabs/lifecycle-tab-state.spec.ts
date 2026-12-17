import type { MockedObject } from "vitest";
import { convertToParamMap, ActivatedRoute, Router } from '@angular/router';
import { LifecycleTabState } from './lifecycle-tab-state';

describe('LifecycleTabState', () => {
    const routeWith = (status?: string) => ({
        snapshot: { queryParamMap: convertToParamMap(status ? { status } : {}) },
    } as unknown as ActivatedRoute);
    let router: MockedObject<Router>;

    beforeEach(() => {
        router = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
    });

    it('starts on the published tab', () => {
        expect(new LifecycleTabState(router, routeWith()).active).toBe('Launched');
    });

    it('starts on the tab in the URL, ignoring anything that is not a lifecycle tab', () => {
        expect(new LifecycleTabState(router, routeWith('Active')).active).toBe('Active');
        expect(new LifecycleTabState(router, routeWith('Retired')).active).toBe('Retired');
        expect(new LifecycleTabState(router, routeWith('Obsolete')).active).toBe('Launched');
        expect(new LifecycleTabState(router, routeWith('nonsense')).active).toBe('Launched');
    });

    it('asks for the statuses of the active tab, Deleted including the legacy Obsolete', () => {
        const state = new LifecycleTabState(router, routeWith());
        expect(state.statuses).toEqual(['Launched']);
        state.active = 'Active';
        expect(state.statuses).toEqual(['Active']);
        state.active = 'Retired';
        expect(state.statuses).toEqual(['Retired', 'Obsolete']);
    });

    it('puts the selected tab in the URL without adding a history entry', () => {
        const route = routeWith();
        const state = new LifecycleTabState(router, route);

        state.select('Launched');

        expect(state.active).toBe('Launched');
        expect(router.navigate).toHaveBeenCalledWith([], { relativeTo: route, queryParams: { status: 'Launched' }, replaceUrl: true });
    });
});
