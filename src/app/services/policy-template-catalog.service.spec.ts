import type { MockedObject } from "vitest";
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { PolicyTemplate } from 'src/app/models/policy-template.model';
import { PolicyTemplateCatalog } from './policy-template-catalog.service';
import { PolicyTemplateService } from './policy-template.service';

const template = (id: string): PolicyTemplate => ({
    id, name: id, version: 1, odrl: {}, placeholders: [], scope: 'own', editable: true, readOnly: false, enabled: true, appliesTo: [], createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z',
});

describe('PolicyTemplateCatalog', () => {
    let service: MockedObject<PolicyTemplateService> & {
        changes: Subject<void>;
    };
    let catalog: PolicyTemplateCatalog;

    beforeEach(() => {
        service = Object.assign({
            listAll: vi.fn().mockName("PolicyTemplateService.listAll")
        }, { changes: new Subject<void>() }) as unknown as typeof service;
        service.listAll.mockResolvedValue([template('a')]);
        TestBed.configureTestingModule({ providers: [{ provide: PolicyTemplateService, useValue: service }] });
        catalog = TestBed.inject(PolicyTemplateCatalog);
    });

    it('asks for the list once however many fields want it', async () => {
        const lists = await Promise.all([catalog.list(), catalog.list(), catalog.list()]);

        expect(service.listAll).toHaveBeenCalledTimes(1);
        expect(lists.every((list) => list[0].id === 'a')).toBe(true);
    });

    it('asks again after the section changed a policy', async () => {
        await catalog.list();
        service.listAll.mockResolvedValue([template('a'), template('b')]);

        service.changes.next();

        expect((await catalog.list()).map((t) => t.id)).toEqual(['a', 'b']);
        expect(service.listAll).toHaveBeenCalledTimes(2);
    });

    it('does not ask again when the proxy says it does not have the feature (404): that is its answer', async () => {
        service.listAll.mockRejectedValue({ status: 404 });

        expect(await catalog.list()).toEqual([]);
        expect(await catalog.list()).toEqual([]);

        expect(service.listAll).toHaveBeenCalledTimes(1);
    });

    it('asks again after the section changed a policy even when the answer was a 404', async () => {
        service.listAll.mockRejectedValue({ status: 404 });
        await catalog.list();
        service.listAll.mockResolvedValue([template('a')]);

        service.changes.next();

        expect((await catalog.list()).length).toBe(1);
    });

    it('gives an empty list when it cannot be read, and tries again the next time', async () => {
        service.listAll.mockRejectedValue({ status: 500 });
        expect(await catalog.list()).toEqual([]);

        service.listAll.mockResolvedValue([template('a')]);

        expect((await catalog.list()).length).toBe(1);
        expect(service.listAll).toHaveBeenCalledTimes(2);
    });
});
