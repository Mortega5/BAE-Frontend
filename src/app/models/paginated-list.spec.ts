import { TestBed } from '@angular/core/testing';
import { PaginatedList } from './paginated-list';

describe('PaginatedList', () => {
    const PAGE_SIZE = 10;

    function makeItems(count: number, offset = 0): string[] {
        return Array.from({ length: count }, (_, i) => `item-${offset + i}`);
    }

    beforeEach(() => {
        TestBed.configureTestingModule({});
    });

    it('should start with empty items, loading false and hasMore false', () => {
        const list = new PaginatedList(() => Promise.resolve([]), PAGE_SIZE);
        expect(list.items()).toEqual([]);
        expect(list.loading()).toBe(false);
        expect(list.loadingMore()).toBe(false);
        expect(list.hasMore()).toBe(false);
    });

    it('load should set loading=true during fetch and false when done', async () => {
        const loadingStates: boolean[] = [];
        const fetcher = vi.fn().mockImplementation(() => {
            loadingStates.push(list.loading());
            return Promise.resolve([]);
        });
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        expect(loadingStates[0]).toBe(true);
        expect(list.loading()).toBe(false);
    });

    it('load should populate items from the first fetch call', async () => {
        const page0 = makeItems(10);
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(page0)).mockReturnValueOnce(Promise.resolve([]));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        expect(list.items()).toEqual(page0);
    });

    it('load should set hasMore=true when prefetch returns non-null items', async () => {
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(makeItems(10))).mockReturnValueOnce(Promise.resolve(makeItems(10, 10)));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        expect(list.hasMore()).toBe(true);
    });

    it('load should set hasMore=false when prefetch returns empty array', async () => {
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(makeItems(5))).mockReturnValueOnce(Promise.resolve([]));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        expect(list.hasMore()).toBe(false);
    });

    it('load should set hasMore=false when prefetch returns array of nulls', async () => {
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(makeItems(5))).mockReturnValueOnce(Promise.resolve([null, null] as any));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        expect(list.hasMore()).toBe(false);
    });

    it('load should reset items and state on reload', async () => {
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(makeItems(10))).mockReturnValueOnce(// first load: page 0
        Promise.resolve(makeItems(10, 10))).mockReturnValueOnce(// first load: prefetch
        Promise.resolve(makeItems(10, 20))).mockReturnValueOnce(// loadMore: next prefetch
        Promise.resolve(makeItems(3, 30))).mockReturnValueOnce(// second load: page 0
        Promise.resolve([]) // second load: prefetch
        );
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        await list.loadMore();
        await list.load();
        expect(list.items()).toEqual(makeItems(3, 30));
    });

    it('load should set loading=false even when fetcher rejects', async () => {
        const fetcher = vi.fn().mockRejectedValue(new Error('fail'));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        try {
            await list.load();
        }
        catch {
            // expected
        }
        expect(list.loading()).toBe(false);
    });

    it('loadMore should do nothing when hasMore is false', async () => {
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(makeItems(5))).mockReturnValueOnce(Promise.resolve([]));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        const callCount = vi.mocked(fetcher).mock.calls.length;

        await list.loadMore();
        expect(vi.mocked(fetcher).mock.calls.length).toBe(callCount);
        expect(list.items()).toEqual(makeItems(5));
    });

    it('loadMore should set loadingMore=true during fetch and false when done', async () => {
        let resolveSecond!: (v: string[]) => void;
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(makeItems(10))).mockReturnValueOnce(Promise.resolve(makeItems(10, 10))).mockReturnValueOnce(new Promise<string[]>(r => { resolveSecond = r; }));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();

        const morePromise = list.loadMore();
        expect(list.loadingMore()).toBe(true);
        resolveSecond([]);
        await morePromise;
        expect(list.loadingMore()).toBe(false);
    });

    it('loadMore should append prefetched items to existing items', async () => {
        const page0 = makeItems(10);
        const page1 = makeItems(10, 10);
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(page0)).mockReturnValueOnce(Promise.resolve(page1)).mockReturnValueOnce(Promise.resolve([]));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        await list.loadMore();
        expect(list.items()).toEqual([...page0, ...page1]);
    });

    it('loadMore should update hasMore based on next prefetch result', async () => {
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(makeItems(10))).mockReturnValueOnce(Promise.resolve(makeItems(10, 10))).mockReturnValueOnce(Promise.resolve(makeItems(5, 20))).mockReturnValueOnce(Promise.resolve([]));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        expect(list.hasMore()).toBe(true);
        await list.loadMore();
        expect(list.hasMore()).toBe(true);
        await list.loadMore();
        expect(list.hasMore()).toBe(false);
    });

    it('loadMore should set loadingMore=false even when fetcher rejects', async () => {
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(makeItems(10))).mockReturnValueOnce(Promise.resolve(makeItems(10, 10))).mockReturnValueOnce(Promise.reject(new Error('fail')));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        try {
            await list.loadMore();
        }
        catch {
            // expected
        }
        expect(list.loadingMore()).toBe(false);
    });

    it('load should call fetcher with page 0 first, then pageSize', async () => {
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve([])).mockReturnValueOnce(Promise.resolve([]));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        expect(vi.mocked(fetcher).mock.calls[0]).toEqual([0]);
        expect(vi.mocked(fetcher).mock.calls[1]).toEqual([PAGE_SIZE]);
    });

    it('loadMore should advance the page cursor on each call', async () => {
        const fetcher = vi.fn().mockReturnValueOnce(Promise.resolve(makeItems(10))).mockReturnValueOnce(Promise.resolve(makeItems(10, 10))).mockReturnValueOnce(Promise.resolve(makeItems(10, 20))).mockReturnValueOnce(Promise.resolve([]));
        const list = new PaginatedList(fetcher, PAGE_SIZE);
        await list.load();
        await list.loadMore();
        expect(vi.mocked(fetcher).mock.calls[2]).toEqual([PAGE_SIZE * 2]);
    });
});
