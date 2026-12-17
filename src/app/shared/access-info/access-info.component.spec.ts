import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { NotificationService } from 'src/app/services/notification.service';
import { AccessInfoComponent } from './access-info.component';
import { SoldAccess } from './sold-access';

describe('AccessInfoComponent', () => {
    let fixture: ComponentFixture<AccessInfoComponent>;
    let component: AccessInfoComponent;
    let notifications: NotificationService;

    const dataset: SoldAccess = { kind: 'dataset', url: 'https://files.example.org/private/7c1e', operations: [] };
    const api: SoldAccess = {
        kind: 'api', url: 'https://api.example.org',
        operations: [{ id: 'op1', action: 'read', path: '/items', description: 'List the items' }],
    };
    const text = () => fixture.nativeElement.textContent as string;
    const find = (cy: string) => fixture.nativeElement.querySelector(`[data-cy="${cy}"]`);

    beforeEach(async () => {
        // jsdom has no Clipboard API; give it one the tests can spy on
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true });
        await TestBed.configureTestingModule({ imports: [AccessInfoComponent],
            providers: [provideTranslateService()]
        }).compileComponents();
        fixture = TestBed.createComponent(AccessInfoComponent);
        component = fixture.componentInstance;
        notifications = TestBed.inject(NotificationService);
    });

    afterEach(() => {
        delete (navigator as { clipboard?: unknown }).clipboard;
    });

    it('shows nothing when the product sells no address', () => {
        fixture.detectChanges();

        expect(find('accessInfo')).toBeNull();
    });

    it('shows the address of an active purchase as a link', () => {
        component.access = dataset;
        component.active = true;
        fixture.detectChanges();

        const link = find('accessAddress');
        expect(link.getAttribute('href')).toBe(dataset.url);
        expect(link.textContent.trim()).toBe(dataset.url);
        expect(find('accessPending')).toBeNull();
        expect(find('accessOperations')).toBeNull();
    });

    it('lists the operations of an API', () => {
        component.access = api;
        component.active = true;
        fixture.detectChanges();

        expect(find('accessOperations').textContent).toContain('/items');
        expect(find('accessOperations').textContent).toContain('List the items');
    });

    it('does not show the address before the purchase is active', () => {
        component.access = api;
        component.active = false;
        fixture.detectChanges();

        expect(find('accessPending')).not.toBeNull();
        expect(find('accessAddress')).toBeNull();
        expect(text()).not.toContain(api.url);
    });

    it('copies the address', async () => {
        const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
        const success = vi.spyOn(notifications, 'showSuccess').mockReturnValue(undefined);
        component.access = dataset;
        component.active = true;

        await component.copy();

        expect(write).toHaveBeenCalledWith(dataset.url);
        expect(success).toHaveBeenCalledWith('PRODUCT_DETAILS._dataset_address_copied');
    });

    it('says so when it cannot copy', async () => {
        vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
        const error = vi.spyOn(notifications, 'showError').mockReturnValue(undefined);
        component.access = dataset;
        component.active = true;

        await component.copy();

        expect(error).toHaveBeenCalledWith('PRODUCT_DETAILS._dataset_address_copy_error');
    });
});
