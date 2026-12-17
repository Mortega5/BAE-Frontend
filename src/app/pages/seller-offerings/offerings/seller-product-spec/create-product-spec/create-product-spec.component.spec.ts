import type { Mock, MockedObject } from "vitest";
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { environment } from 'src/environments/environment';
import { HttpResponse } from '@angular/common/http';
import { DatasetService } from 'src/app/services/dataset.service';

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { PaginationService } from 'src/app/services/pagination.service';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import { CreateProductSpecComponent } from './create-product-spec.component';

describe('CreateProductSpecComponent', () => {
    let component: CreateProductSpecComponent;
    let fixture: ComponentFixture<CreateProductSpecComponent>;

    let messagesSubject: Subject<any>;
    let routerSpy: MockedObject<Router>;
    let prodSpecServiceSpy: MockedObject<ProductSpecServiceService>;
    let localStorageSpy: MockedObject<LocalStorageService>;
    let eventMessageSpy: MockedObject<EventMessageService>;
    let servSpecServiceSpy: MockedObject<ServiceSpecServiceService>;
    let resSpecServiceSpy: MockedObject<ResourceSpecServiceService>;
    let paginationServiceSpy: MockedObject<PaginationService>;

    const defaultPaginationData = {
        page_check: true,
        items: [{ id: 'item-1' }],
        nextItems: [{ id: 'item-2' }],
        page: 10
    };

    // Jasmine removed the spies after each test; the spy on document.createElement would break the next TestBed root element.
    afterEach(() => vi.restoreAllMocks());

    beforeEach(async () => {
        messagesSubject = new Subject<any>();
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        prodSpecServiceSpy = {
            getProdSpecByUser: vi.fn().mockName("ProductSpecServiceService.getProdSpecByUser"),
            getProdSpecByUserPaged: vi.fn().mockName("ProductSpecServiceService.getProdSpecByUserPaged"),
            postProdSpec: vi.fn().mockName("ProductSpecServiceService.postProdSpec")
        } as unknown as MockedObject<ProductSpecServiceService>;
        localStorageSpy = {
            getValidLoginInfo: vi.fn().mockName("LocalStorageService.getValidLoginInfo")
        } as unknown as MockedObject<LocalStorageService>;
        eventMessageSpy = {
            emitSellerProductSpec: vi.fn().mockName("EventMessageService.emitSellerProductSpec"),
            messages$: messagesSubject.asObservable()
        } as unknown as MockedObject<EventMessageService>;
        servSpecServiceSpy = {
            getServiceSpecByUserPaged: vi.fn().mockName("ServiceSpecServiceService.getServiceSpecByUserPaged")
        } as unknown as MockedObject<ServiceSpecServiceService>;
        resSpecServiceSpy = {
            getResourceSpecByUserPaged: vi.fn().mockName("ResourceSpecServiceService.getResourceSpecByUserPaged"),
            postResSpec: vi.fn().mockName("ResourceSpecServiceService.postResSpec"),
            updateResSpec: vi.fn().mockName("ResourceSpecServiceService.updateResSpec")
        } as unknown as MockedObject<ResourceSpecServiceService>;
        paginationServiceSpy = {
            getItemsPaginated: vi.fn().mockName("PaginationService.getItemsPaginated")
        } as unknown as MockedObject<PaginationService>;

        localStorageSpy.getValidLoginInfo.mockReturnValue({} as any);
        prodSpecServiceSpy.postProdSpec.mockReturnValue(of({ id: 'created' }));
        paginationServiceSpy.getItemsPaginated.mockResolvedValue(defaultPaginationData);
        servSpecServiceSpy.getServiceSpecByUserPaged.mockResolvedValue({ items: [], total: 0 } as any);
        resSpecServiceSpy.getResourceSpecByUserPaged.mockResolvedValue({ items: [], total: 0 } as any);

        await TestBed.configureTestingModule({
            imports: [CreateProductSpecComponent],
            schemas: [NO_ERRORS_SCHEMA],
            providers: [provideTranslateService(),
                provideHttpClient(),
                provideHttpClientTesting(),
                { provide: Router, useValue: routerSpy },
                { provide: ActivatedRoute, useValue: {} },
                { provide: ProductSpecServiceService, useValue: prodSpecServiceSpy },
                { provide: LocalStorageService, useValue: localStorageSpy },
                { provide: EventMessageService, useValue: eventMessageSpy },
                { provide: ServiceSpecServiceService, useValue: servSpecServiceSpy },
                { provide: ResourceSpecServiceService, useValue: resSpecServiceSpy },
                { provide: PaginationService, useValue: paginationServiceSpy },
                { provide: DatasetService, useValue: {
                        listAll: vi.fn().mockName("DatasetService.listAll"),
                        create: vi.fn().mockName("DatasetService.create")
                    } }
            ]
        })
            .overrideComponent(CreateProductSpecComponent, {
            set: { template: '' }
        })
            .compileComponents();

        fixture = TestBed.createComponent(CreateProductSpecComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    describe('compliance uploads', () => {
        beforeEach(() => component.ngOnInit());

        it('should keep the self-attestation and certificates in sync with the compliance form', () => {
            component.complianceForm.get('selfAttestation')!.setValue({ name: 'self.pdf', url: 'https://files/self.pdf' });
            component.complianceForm.get('additionalAttachments')!.setValue([{ name: 'iso.pdf', url: 'https://files/iso.pdf' }]);

            expect(component.selfAtt?.productSpecCharacteristicValue?.[0]?.value).toBe('https://files/self.pdf');
            expect(component.additionalISOS).toEqual([{ name: 'Compliance:iso.pdf', url: 'https://files/iso.pdf' }]);

            component.complianceForm.get('selfAttestation')!.setValue(null);
            expect(component.selfAtt).toBeNull();
        });

        it('should fill the compliance form from the current state when the step opens', () => {
            component.additionalISOS = [{ name: 'Compliance:iso.pdf', url: 'https://files/iso.pdf' }];

            component.onStepChanged({ step: 0, stepId: 'compliance', isLastStep: false } as any);

            expect(component.complianceForm.value.additionalAttachments).toEqual([
                expect.objectContaining({ url: 'https://files/iso.pdf' }),
            ]);
        });
    });

    it('should react to ChangedSession event', () => {
        const initSpy = vi.spyOn(component, 'initPartyInfo').mockReturnValue(undefined);
        messagesSubject.next({ type: 'ChangedSession' });
        expect(initSpy).toHaveBeenCalled();
    });

    it('should stop event subscription on destroy', () => {
        const initSpy = vi.spyOn(component, 'initPartyInfo').mockReturnValue(undefined);
        messagesSubject.next({ type: 'ChangedSession' });
        expect(initSpy).toHaveBeenCalledTimes(1);
        component.ngOnDestroy();
        messagesSubject.next({ type: 'ChangedSession' });
        expect(initSpy).toHaveBeenCalledTimes(1);
    });

    it('ngOnInit should call initPartyInfo', () => {
        const initSpy = vi.spyOn(component, 'initPartyInfo').mockReturnValue(undefined);
        component.ngOnInit();
        expect(initSpy).toHaveBeenCalled();
    });

    it('initPartyInfo should set partyId when logged directly', () => {
        localStorageSpy.getValidLoginInfo.mockReturnValue({
            expire: Math.floor(Date.now() / 1000) + 500,
            logged_as: 'user-1',
            id: 'user-1',
            partyId: 'party-direct',
            organizations: []
        } as any);
        component.initPartyInfo();
        expect(component.partyId).toBe('party-direct');
    });

    it('initPartyInfo should set org partyId when logged as organization', () => {
        localStorageSpy.getValidLoginInfo.mockReturnValue({
            expire: Math.floor(Date.now() / 1000) + 500,
            logged_as: 'org-1',
            id: 'user-1',
            partyId: 'party-direct',
            organizations: [{ id: 'org-1', partyId: 'party-org' }]
        } as any);
        component.initPartyInfo();
        expect(component.partyId).toBe('party-org');
    });

    it('initPartyInfo should ignore expired/empty sessions', () => {
        component.partyId = 'kept-party';
        localStorageSpy.getValidLoginInfo.mockReturnValue(null);
        component.initPartyInfo();
        expect(component.partyId).toBe('kept-party');
    });

    it('goBack should navigate to the product specs list', () => {
        component.goBack();
        expect(routerSpy.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.productSpecs.list()], { queryParams: undefined });
    });

    it('onStepChanged should update currentStepId and rebuild the characteristic editor items', () => {
        component.prodChars = [{ id: '1', name: 'Latency', valueType: 'string' } as any];
        component.onStepChanged({ step: 1, isLastStep: false, label: 'Characteristics', stepId: 'characteristics' });
        expect(component.currentStepId).toBe('characteristics');
        expect(component.characteristicItems.map(c => c.name)).toEqual(['Latency']);
    });

    it('onStepChanged should load related product specs on relationships step', () => {
        const relSpy = vi.spyOn(component, 'getProdSpecsRel').mockReturnValue(undefined as never);
        component.onStepChanged({ step: 7, isLastStep: false, label: 'Relationships', stepId: 'relationships' });
        expect(relSpy).toHaveBeenCalledWith(false);
    });

    it('onStepChanged should call showFinish when it is the last step', () => {
        const finishSpy = vi.spyOn(component, 'showFinish').mockReturnValue(undefined);
        component.onStepChanged({ step: 9, isLastStep: true, label: 'Summary', stepId: 'summary' });
        expect(finishSpy).toHaveBeenCalled();
    });

    describe('canAdvance', () => {
        it('should reflect general form validity on the general step', () => {
            component.currentStepId = 'general';
            component.generalForm.patchValue({ name: '', brand: '', version: '' });
            expect(component.canAdvance).toBe(false);
            component.generalForm.patchValue({ name: 'A', brand: 'B', version: '1.0' });
            expect(component.canAdvance).toBe(true);
        });

        it('should require at least 2 bundled products when bundle is checked', () => {
            component.currentStepId = 'bundle';
            component.bundleChecked = true;
            component.prodSpecsBundle = [{ id: '1' } as any];
            expect(component.canAdvance).toBe(false);
            component.prodSpecsBundle.push({ id: '2' } as any);
            expect(component.canAdvance).toBe(true);
        });

        it('should allow advancing on bundle step when bundle is unchecked', () => {
            component.currentStepId = 'bundle';
            component.bundleChecked = false;
            component.prodSpecsBundle = [];
            expect(component.canAdvance).toBe(true);
        });

        it('should default to true on the compliance step', () => {
            component.currentStepId = 'compliance';
            expect(component.canAdvance).toBe(true);
        });

        it('should require at least one relationship on relationships step for blueprint template', () => {
            component.currentStepId = 'relationships';
            component.generalForm.patchValue({ baseTemplate: 'BlueprintProductSpecification' });
            component.prodRelationships = [];
            expect(component.canAdvance).toBe(false);
            component.prodRelationships = [{ id: 'r1' }];
            expect(component.canAdvance).toBe(true);
        });

        it('should not require relationships on relationships step for non-blueprint template', () => {
            component.currentStepId = 'relationships';
            component.generalForm.patchValue({ baseTemplate: '' });
            component.prodRelationships = [];
            expect(component.canAdvance).toBe(true);
        });

        it('should reflect blueprintConfig validity on orchestrationPlan step', () => {
            component.currentStepId = 'orchestrationPlan';
            component.blueprintConfig = { selectedItems: [], orchestrationSteps: [], valid: false };
            expect(component.canAdvance).toBe(false);
            component.blueprintConfig = { selectedItems: [], orchestrationSteps: [], valid: true };
            expect(component.canAdvance).toBe(true);
        });

        it('should default to true on other steps', () => {
            component.currentStepId = 'characteristics';
            expect(component.canAdvance).toBe(true);
        });
    });

    it('templateName should read the baseTemplate control value', () => {
        component.generalForm.patchValue({ baseTemplate: '' });
        expect(component.templateName).toBe('');
        component.generalForm.patchValue({ baseTemplate: 'BlueprintProductSpecification' });
        expect(component.templateName).toBe('BlueprintProductSpecification');
    });

    it('toggleBundleCheck should enable the bundle', () => {
        component.bundleChecked = false;
        component.toggleBundleCheck();
        expect(component.bundleChecked).toBe(true);
    });

    it('toggleBundleCheck should clear selected bundled products when disabled', () => {
        component.bundleChecked = true;
        component.prodSpecsBundle = [{ id: '1' } as any];
        component.toggleBundleCheck();
        expect(component.bundleChecked).toBe(false);
        expect(component.prodSpecsBundle).toEqual([]);
    });

    it('fetchBundleProdSpecs should page the party\'s active and launched product specs', async () => {
        prodSpecServiceSpy.getProdSpecByUserPaged.mockResolvedValue({ items: [{ id: 'p1' }], total: 1 });
        component.partyId = 'party-1';
        const page = await component.fetchBundleProdSpecs({ limit: 5, offset: 0 } as any);
        expect(prodSpecServiceSpy.getProdSpecByUserPaged).toHaveBeenCalledWith(expect.objectContaining({ limit: 5, offset: 0 }), undefined, ['Active', 'Launched'], 'party-1', undefined);
        expect(page.items.length).toBe(1);
    });

    it('onBundleSelectionChange should keep only the bundledProductSpecification fields', () => {
        component.onBundleSelectionChange([
            { id: 'p1', href: 'h', lifecycleStatus: 'Active', name: 'Prod', isBundle: false, lastUpdate: 'x' }
        ]);
        expect(component.prodSpecsBundle).toEqual([{ id: 'p1', href: 'h', lifecycleStatus: 'Active', name: 'Prod' } as any]);
    });

    it('selfAttFile should derive the display file from selfAtt, stripping the uuid prefix', () => {
        expect(component.selfAttFile).toBeNull();
        component.selfAtt = {
            id: 'self-att-1',
            name: 'Compliance:SelfAtt',
            productSpecCharacteristicValue: [{ isDefault: true, value: 'https://host/11111111-1111-1111-1111-111111111111_doc.pdf' }]
        };
        expect(component.selfAttFile).toEqual({ name: 'doc.pdf', url: 'https://host/11111111-1111-1111-1111-111111111111_doc.pdf', attachmentType: '' });
    });

    it('onSelfAttestationChange should set and clear selfAtt', () => {
        component.onSelfAttestationChange({ url: 'https://uploaded.file', name: 'doc.pdf' });
        expect(component.selfAtt!.name).toBe('Compliance:SelfAtt');
        expect(component.selfAtt!.productSpecCharacteristicValue![0].value).toBe('https://uploaded.file');

        component.onSelfAttestationChange(null);
        expect(component.selfAtt).toBeNull();
    });

    it('additionalAttestationFiles should derive display files from additionalISOS', () => {
        component.additionalISOS = [{ name: 'Compliance:extra.pdf', url: 'https://doc' }];
        expect(component.additionalAttestationFiles).toEqual([{ name: 'extra.pdf', url: 'https://doc', attachmentType: '' }]);
    });

    it('onComplianceAttachmentsChange should rebuild additionalISOS from uploaded files', () => {
        component.onComplianceAttachmentsChange([{ name: 'a.pdf', url: 'https://a' }, { name: 'b.pdf', url: 'https://b' }]);
        expect(component.additionalISOS).toEqual([{ name: 'Compliance:a.pdf', url: 'https://a' }, { name: 'Compliance:b.pdf', url: 'https://b' }]);
        component.onComplianceAttachmentsChange([]);
        expect(component.additionalISOS).toEqual([]);
    });

    it('downloadSelfAttestationTemplate should trigger a download link click', () => {
        const clickSpy = vi.fn().mockName('click');
        const anchor = { click: clickSpy } as any;
        vi.spyOn(document, 'createElement').mockReturnValue(anchor);
        vi.spyOn(document.body, 'appendChild').mockImplementation((n: any) => n);
        vi.spyOn(document.body, 'removeChild').mockImplementation((n: any) => n);
        component.downloadSelfAttestationTemplate();
        expect(anchor.href).toContain('self-attestation-template.docx');
        expect(clickSpy).toHaveBeenCalled();
    });

    it('fetchResourceSpecs should delegate to ResourceSpecServiceService', async () => {
        component.partyId = 'party-1';
        const params = { limit: 10, offset: 0 } as any;
        await component.fetchResourceSpecs(params);
        expect(resSpecServiceSpy.getResourceSpecByUserPaged).toHaveBeenCalledWith(params, undefined, ['Active', 'Launched'], 'party-1');
    });

    it('prodAttachments should be settable directly, backing the general-info attachment field', () => {
        component.prodAttachments = [{ name: 'Manual', url: 'https://manual', attachmentType: 'application/pdf' } as any];
        expect(component.prodAttachments.length).toBe(1);
        expect(component.prodAttachments[0].name).toBe('Manual');
    });

    it('getProdSpecsRel and nextProdSpecsRel should update relationship pagination state', async () => {
        await component.getProdSpecsRel(false);
        expect(component.prodSpecRels.length).toBe(1);
        const spy = vi.spyOn(component, 'getProdSpecsRel').mockResolvedValue();
        await component.nextProdSpecsRel();
        expect(spy).toHaveBeenCalledWith(true);
    });

    it('saveRel and deleteRel should manage relationships', () => {
        const detectSpy = vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);
        component.relForm.patchValue({ relType: 'dependency', prodSpec: { id: 'r1', href: 'href-1' } });
        component.saveRel();
        expect(component.showCreateRel).toBe(false);
        expect(component.prodRelationships.length).toBe(1);
        expect(component.prodRelationships[0].relationshipType).toBe('dependency');
        expect(component.relForm.value.relType).toBe('migration');
        component.deleteRel({ id: 'r1' });
        expect(component.prodRelationships.length).toBe(0);
        expect(detectSpy).toHaveBeenCalled();
    });

    it('getFilteredCharacteristicsForCurrentStep should split default and dataspace characteristics', () => {
        component.prodChars = [
            { id: '1', name: 'Latency', valueType: 'string' },
            { id: '2', name: 'Compliance: ISO 27001', valueType: 'string' },
            { id: '3', name: 'DCP endpoint', valueType: 'endpointUrl' },
            { id: '4', name: 'Policy', valueType: 'authorizationPolicy' }
        ] as any;

        component.currentStepId = 'characteristics';
        expect(component.getFilteredCharacteristicsForCurrentStep().map(char => char.name)).toEqual(['Latency', 'DCP endpoint']);

        expect(component.getDataspaceCharacteristics().map(char => char.name)).toEqual(['Policy']);
    });

    it('edits the data space configuration in its own table of the options step, without touching the options', () => {
        component.prodChars = [
            { id: 's', name: 'Seats', configurable: true, valueType: 'number', productSpecCharacteristicValue: [] } as any,
            { id: 'p', name: 'Policy', configurable: false, valueType: 'authorizationPolicy', productSpecCharacteristicValue: [] } as any,
        ];
        component.onStepChanged({ stepId: 'characteristics' } as any);
        expect(component.characteristicItems.map(i => i.name)).toEqual(['Seats']);
        expect(component.dataspaceItems.map(i => i.name)).toEqual(['Policy']);
        expect(component.dataspaceOtherNames).toEqual(['Seats']);

        component.onDataspaceCharacteristicsChange([]);
        expect(component.prodChars.map(c => c.name)).toEqual(['Seats']);
        expect(component.dataspaceItems).toEqual([]);

        component.onCharacteristicsChange([]);
        expect(component.prodChars).toEqual([]);
    });

    it('edits the metadata and the configuration options in their own steps, one list underneath', () => {
        component.prodChars = [
            { id: 'm', name: 'License', configurable: false, valueType: 'string', productSpecCharacteristicValue: [] } as any,
            { id: 'o', name: 'Seats', configurable: true, valueType: 'number', productSpecCharacteristicValue: [] } as any,
            { id: 'u', name: 'Unsaid', valueType: 'string', productSpecCharacteristicValue: [] } as any,
        ];

        component.currentStepId = 'metadata';
        expect(component.currentCharacteristicRole).toBe('metadata');
        expect(component.getFilteredCharacteristicsForCurrentStep().map(c => c.name)).toEqual(['License']);

        // a characteristic that says nothing about it is a configuration option
        component.currentStepId = 'characteristics';
        expect(component.currentCharacteristicRole).toBe('options');
        expect(component.getFilteredCharacteristicsForCurrentStep().map(c => c.name)).toEqual(['Seats', 'Unsaid']);
    });

    it('keeps the other list when one of them is edited, and gives the names it has', () => {
        component.prodChars = [
            { id: 'm', name: 'License', configurable: false, valueType: 'string', productSpecCharacteristicValue: [] } as any,
            { id: 'o', name: 'Seats', configurable: true, valueType: 'number', productSpecCharacteristicValue: [] } as any,
        ];
        component.onStepChanged({ stepId: 'metadata' } as any);
        expect(component.characteristicItems.map(i => [i.name, i.configurable])).toEqual([['License', false]]);
        expect(component.otherCharacteristicNames).toEqual(['Seats']);

        component.onCharacteristicsChange([]);
        expect(component.prodChars.map(c => c.name)).toEqual(['Seats']);
    });

    it('onCharacteristicsChange should map generic items emitted by app-characteristics-editor back into prodChars', () => {
        component.currentStepId = 'characteristics';
        component.onCharacteristicsChange([
            { id: 'char-1', name: 'Custom Char', description: 'desc', configurable: true, valueType: 'string', values: [{ isDefault: true, value: 'x' } as any] }
        ]);
        expect(component.prodChars.length).toBe(1);
        expect(component.prodChars[0].name).toBe('Custom Char');
        expect(component.characteristicItems.length).toBe(1);
        expect(component.characteristicItems[0].name).toBe('Custom Char');
    });

    it('onCharacteristicsChange should cascade-delete the related "- enabled" companion when its main characteristic is removed', () => {
        component.currentStepId = 'characteristics';
        component.prodChars = [
            { id: 'a', name: 'Bandwidth', productSpecCharacteristicValue: [] } as any,
            { id: 'b', name: 'Bandwidth - enabled', productSpecCharacteristicValue: [] } as any,
            { id: 'c', name: 'Other', productSpecCharacteristicValue: [] } as any
        ];
        component.onCharacteristicsChange([
            { id: 'b', name: 'Bandwidth - enabled', description: '', configurable: false, valueType: 'string', values: [] },
            { id: 'c', name: 'Other', description: '', configurable: false, valueType: 'string', values: [] }
        ]);
        expect(component.prodChars.map(c => c.name)).toEqual(['Other']);
    });

    it('showFinish should build the final product payload', () => {
        component.partyId = 'party-1';
        component.bundleChecked = true;
        component.generalForm.patchValue({
            name: 'My Product',
            description: 'Desc',
            version: '1.0',
            brand: 'Brand',
            number: 'PN-1'
        });
        component.prodSpecsBundle = [{ id: 'bundle-1' } as any];
        component.prodChars = [{ id: 'char-1', name: 'Feature', productSpecCharacteristicValue: [{ value: 'x' }] } as any];
        component.additionalISOS = [{ name: 'Compliance:Custom', url: 'https://custom' }];
        component.prodRelationships = [{ id: 'rel-1', href: 'href-1', name: 'RelName', relationshipType: 'migration' }];
        component.prodAttachments = [{ name: 'Manual', url: 'https://doc', attachmentType: 'application/pdf' } as any];
        component.selectedResourceSpecs = [{ id: 'res-1', href: 'href-res' } as any];
        component.selectedServiceSpecs = [{ id: 'srv-1', href: 'href-srv' } as any];

        component.showFinish();

        expect(component.productSpecToCreate).toBeDefined();
        expect(component.productSpecToCreate?.name).toBe('My Product');
        expect(component.productSpecToCreate?.isBundle).toBe(true);
        expect(component.productSpecToCreate?.bundledProductSpecification?.length).toBe(1);
        expect(component.productSpecToCreate?.productSpecCharacteristic?.length).toBeGreaterThan(0);
        expect(component.productSpecToCreate?.productSpecificationRelationship?.length).toBe(1);
        expect(component.productSpecToCreate?.resourceSpecification).toEqual([{ id: 'res-1', href: 'href-res' }]);
        expect(component.productSpecToCreate?.serviceSpecification).toEqual([{ id: 'srv-1', href: 'href-srv' }]);
        expect(component.productSpecToCreate?.relatedParty?.[0]?.id).toBe('party-1');
    });

    it('showFinish should not build a product when required general fields are missing', () => {
        component.generalForm.patchValue({ name: null, brand: null, version: null });
        component.productSpecToCreate = undefined;
        component.showFinish();
        expect(component.productSpecToCreate).toBeUndefined();
    });

    it('showFinish should include self attestation even when it is not in prodChars', () => {
        component.generalForm.patchValue({ name: 'My Product', version: '1.0', brand: 'Brand' });
        component.prodChars = [{ id: 'char-1', name: 'Feature', productSpecCharacteristicValue: [{ value: 'x' }] } as any];
        component.selfAtt = {
            id: 'self-att-1',
            name: 'Compliance:SelfAtt',
            productSpecCharacteristicValue: [{ isDefault: true, value: 'https://self-att' }]
        };

        component.showFinish();

        const selfAtt = component.productSpecToCreate?.productSpecCharacteristic?.find((c: any) => c.name === 'Compliance:SelfAtt');
        expect(selfAtt).toBeDefined();
        expect((selfAtt as any)?.productSpecCharacteristicValue?.[0]?.value).toBe('https://self-att');
    });

    it('showFinish should set blueprint metadata and orchestration plan when blueprintConfig is set', () => {
        component.generalForm.patchValue({ name: 'Blueprint Product', version: '1.0', brand: 'Brand' });
        component.blueprintConfig = { selectedItems: [], orchestrationSteps: [{ step: 1 } as any], valid: true };

        component.showFinish();

        expect((component.productSpecToCreate as any)?.['@type']).toBe('BlueprintProductSpecification');
        expect((component.productSpecToCreate as any)?.orchestrationPlan).toEqual({ steps: [{ step: 1 }] });
    });

    // the product is saved after its pending files are uploaded, so it is saved a moment after the call
    const savedAfterUploads = () => new Promise<void>(resolve => setTimeout(resolve));

    it('saveDraft should call the API and go back on success', async () => {
        const backSpy = vi.spyOn(component, 'goBack').mockReturnValue(undefined);
        component.productSpecToCreate = { name: 'Prod' } as any;
        component.saveDraft();
        await savedAfterUploads();
        expect(prodSpecServiceSpy.postProdSpec).toHaveBeenCalledWith(component.productSpecToCreate!);
        expect(component.loading).toBe(false);
        expect(backSpy).toHaveBeenCalled();
    });

    it('saveDraft should handle API errors and show a notification', async () => {
        const notificationService = TestBed.inject(NotificationService);
        const showErrorSpy = vi.spyOn(notificationService, 'showError').mockReturnValue(undefined);
        prodSpecServiceSpy.postProdSpec.mockReturnValue(throwError(() => ({ error: { error: 'boom' } })));
        component.productSpecToCreate = { name: 'Prod' } as any;
        component.saveDraft();
        await savedAfterUploads();
        expect(component.loading).toBe(false);
        expect(showErrorSpy).toHaveBeenCalledWith('CREATE_PROD_SPEC._save_error', { details: 'boom' });
    });

    it('hasLongWord should detect words above the threshold', () => {
        expect(component.hasLongWord('small words only', 20)).toBe(false);
        expect(component.hasLongWord('averyveryveryveryverylongword here', 10)).toBe(true);
        expect(component.hasLongWord(undefined, 10)).toBe(false);
    });

    it('getValuePreview should truncate long values and keep short ones intact', () => {
        const shortValue = component.getValuePreview({ key: 'value' }, 80);
        const longValue = component.getValuePreview('a'.repeat(200), 40);
        expect(shortValue).toContain('"key":"value"');
        expect(longValue.endsWith('...')).toBe(true);
        expect(component.getValuePreview(null)).toBe('');
        expect(component.getValuePreview(undefined)).toBe('');
    });

    it('normalizeName should strip the compliance prefix and trim whitespace', () => {
        expect(component.normalizeName('Compliance: ISO 27001 ')).toBe('ISO 27001');
        expect(component.normalizeName('compliance:Custom')).toBe('Custom');
        expect(component.normalizeName(undefined)).toBe('');
    });

    it('onBlueprintConfigChange should store the config and map selected items to relationships', () => {
        const value = {
            selectedItems: [{ id: 'i1', href: 'h1', name: 'Item1' }],
            orchestrationSteps: [],
            valid: true
        };
        component.onBlueprintConfigChange(value);
        expect(component.blueprintConfig).toBe(value);
        expect(component.prodRelationships.length).toBe(1);
        expect(component.prodRelationships[0].relationshipType).toBe('dependency');
        expect(component.prodRelationships[0].id).toBe('i1');
    });

    describe('dataset mode', () => {
        const datasets = [
            { id: 'urn:ngsi-ld:service-specification:1', name: 'DS 1', visibility: 'private', fileId: 'f-1' },
            { id: 'urn:ngsi-ld:service-specification:2', name: 'DS 2', visibility: 'custom', url: 'https://dsp.example.org/data/a' },
            { id: 'urn:ngsi-ld:service-specification:3', name: 'DS 3', visibility: 'public', fileId: 'f-3' },
        ] as any[];
        let notificationSpy: MockedObject<NotificationService>;
        let originalFlag: boolean;
        const flush = () => new Promise<void>(resolve => setTimeout(resolve));

        beforeEach(() => {
            originalFlag = environment.DATASETS_ENABLED;
            environment.DATASETS_ENABLED = true;
            notificationSpy = TestBed.inject(NotificationService) as MockedObject<NotificationService>;
            vi.spyOn(notificationSpy, 'showError').mockReturnValue(undefined);
            vi.spyOn(notificationSpy, 'showSuccess').mockReturnValue(undefined);
            component.ngOnInit();
            component.partyId = 'org-1';
            component.generalForm.patchValue({ name: 'Madrid data', version: '1.0', baseTemplate: 'dataset' });
            component.datasetSource.sourceForm.patchValue({ source: 'existing' });
            component.onDatasetChange(datasets[0]);
            prodSpecServiceSpy.postProdSpec.mockReturnValue(of({ id: 'prod-1' } as any));
            component.embedded = true;
        });

        afterEach(() => { environment.DATASETS_ENABLED = originalFlag; });

        it('opened from the dataset specs section, is a dataset without a template to choose and goes back to its list', () => {
            (component as any).route = { snapshot: { data: { kind: 'dataset' } } };
            component.generalForm.patchValue({ baseTemplate: '' });
            component.ngOnInit();

            expect(component.lockedTemplate).toBe('dataset');
            expect(component.datasetMode).toBe(true);
            expect(component.generalFormFields.map(f => f.name)).not.toContain('baseTemplate');

            component.embedded = false;
            component.goBack();
            expect(routerSpy.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.datasetSpecs.list()], { queryParams: undefined });
        });

        it('is only active when the flag is on and the dataset template is chosen', () => {
            expect(component.datasetMode).toBe(true);
            environment.DATASETS_ENABLED = false;
            expect(component.datasetMode).toBe(false);
        });

        it('offers the dataset template only when the flag is on', () => {
            const options = (component.generalFormFields.find(f => f.name === 'baseTemplate') as any).options;
            expect(options.map((o: any) => o.value)).not.toContain('dataset');
        });

        it('builds a product spec with the one dataset, its metadata, its mark and the policy that grants its path for a private one', () => {
            component.prodChars = [{ name: 'license' } as any];
            component.bundleChecked = true;
            component.showFinish();

            const spec = component.productSpecToCreate as any;
            expect(spec['@type']).toBeUndefined();
            expect(spec.isBundle).toBe(false);
            expect(spec.serviceSpecification).toEqual([
                { id: 'urn:ngsi-ld:service-specification:1', href: 'urn:ngsi-ld:service-specification:1' },
            ]);
            expect(spec.resourceSpecification).toEqual([]);
            expect(spec.productSpecCharacteristic.map((c: any) => c.name)).toEqual(['license', 'dataset', 'authorizationPolicy']);
            const [granted] = spec.productSpecCharacteristic[2].productSpecCharacteristicValue[0].value;
            expect(granted['odrl:uid']).toBe('urn:policy:dataset:1:f-1');
            expect(granted['odrl:permission']['odrl:target']['odrl:refinement']['odrl:rightOperand']).toBe('/private/f-1');
        });

        it('sends the seller policy of a custom dataset restricted to it, with its uid forced', () => {
            component.onDatasetChange(datasets[1]);
            component.datasetSource.policyForm.patchValue({ policy: JSON.stringify({ 'odrl:uid': 'mine', 'odrl:permission': { 'odrl:action': { '@id': 'odrl:read' } } }) });
            component.showFinish();

            const chars = (component.productSpecToCreate as any).productSpecCharacteristic;
            expect(chars.map((c: any) => c.name)).toEqual(['dataset', 'authorizationPolicy']);
            const [granted] = chars[1].productSpecCharacteristicValue[0].value;
            expect(granted['odrl:uid']).toBe('urn:policy:dataset:2:url');
            expect(granted['odrl:permission']['odrl:action']).toEqual({ '@id': 'odrl:read' });
            expect(granted['odrl:permission']['odrl:target']['odrl:refinement']['odrl:rightOperand']).toBe('/data/a');
        });

        it('creates the product spec in a single request and never touches resource specs', async () => {
            component.showFinish();
            component.publish();
            await flush();

            expect(prodSpecServiceSpy.postProdSpec).toHaveBeenCalledTimes(1);
            const body = vi.mocked(prodSpecServiceSpy.postProdSpec).mock.lastCall![0] as any;
            expect(body.lifecycleStatus).toBe('Launched');
            expect(body.authorizationPolicy).toBeUndefined();
            expect(body.serviceSpecification.map((r: any) => r.id)).toEqual([datasets[0].id]);
            expect(JSON.stringify(body)).toContain('authorizationPolicy');
            expect(resSpecServiceSpy.postResSpec).not.toHaveBeenCalled();
            expect(resSpecServiceSpy.updateResSpec).not.toHaveBeenCalled();
        });

        it('uses the draft status when saving a draft', async () => {
            component.showFinish();
            component.saveDraft();
            await flush();

            expect((vi.mocked(prodSpecServiceSpy.postProdSpec).mock.lastCall![0] as any).lifecycleStatus).toBe('Active');
        });

        it('shows the proxy message when the product spec fails', async () => {
            prodSpecServiceSpy.postProdSpec.mockReturnValue(throwError(() => ({ error: { error: 'dataset X is not active' } })));
            component.showFinish();
            component.publish();
            await flush();

            expect(notificationSpy.showError).toHaveBeenCalledWith('CREATE_PROD_SPEC._save_error', { details: 'dataset X is not active' });
            expect(component.loading).toBe(false);
        });

        it('requires a dataset to leave the datasets step', () => {
            component.currentStepId = 'datasets';
            component.onDatasetChange(null);
            expect(component.canAdvance).toBe(false);
            component.onDatasetChange(datasets[0]);
            expect(component.canAdvance).toBe(true);
        });

        it('does not leave the step while the policy of a custom dataset is invalid', () => {
            component.currentStepId = 'datasets';
            component.onDatasetChange(datasets[1]);
            expect(component.canAdvance).toBe(true);

            component.datasetSource.policyForm.patchValue({ policy: '{' });
            expect(component.policyError).toBe('DATASETS._policy_error_invalid_json');
            expect(component.canAdvance).toBe(false);
        });

        it('keeps the policy draft for the same dataset and drops it when the selection changes', () => {
            component.onDatasetChange(datasets[1]);
            component.datasetSource.policyForm.patchValue({ policy: 'draft' });
            component.onDatasetChange({ ...datasets[1] });
            expect(component.datasetSource.policyForm.value.policy).toBe('draft');

            component.onDatasetChange(datasets[0]);
            component.onDatasetChange(datasets[1]);
            expect(component.datasetSource.policyForm.value.policy).not.toBe('draft');
        });

        it('does not offer public datasets', async () => {
            const datasetService = TestBed.inject(DatasetService) as MockedObject<DatasetService>;
            (datasetService as any).listAll = vi.fn().mockResolvedValue(datasets);

            const page = await component.fetchDatasets({ offset: 0, limit: 10 } as any);
            expect(page.items.map(d => d.id)).toEqual([datasets[0].id, datasets[1].id]);
        });

        describe('a new dataset', () => {
            let datasetService: MockedObject<DatasetService>;
            const created = { id: 'urn:ngsi-ld:service-specification:9', name: 'Madrid data dataset', visibility: 'private', url: 'https://dsp.example.org/data' } as any;

            beforeEach(() => {
                datasetService = TestBed.inject(DatasetService) as MockedObject<DatasetService>;
                datasetService.create.mockReturnValue(of(new HttpResponse({ body: created, status: 201 })));
                component.onDatasetChange(null);
                component.datasetSource.sourceForm.patchValue({ source: 'url' });
                component.datasetSource.urlForm.patchValue({ url: 'https://dsp.example.org/data', format: 'text/csv' });
                component.datasetSource.form.patchValue({ visibility: 'private' });
            });

            it('offers a file, an endpoint or one the seller has, and needs what each asks for to leave the step', () => {
                const source = component.datasetSource.sourceFields[0] as any;
                expect(source.options.map((o: any) => o.value)).toContain('existing');
                expect(source.options.map((o: any) => o.value)).toContain('url');

                component.currentStepId = 'datasets';
                expect(component.canAdvance).toBe(true);
                component.datasetSource.urlForm.patchValue({ url: '' });
                expect(component.canAdvance).toBe(false);

                component.datasetSource.sourceForm.patchValue({ source: 'existing' });
                expect(component.canAdvance).toBe(false);
                component.onDatasetChange(datasets[0]);
                expect(component.canAdvance).toBe(true);
            });

            it('is made first, named after the product, and the product sells it', async () => {
                component.showFinish();
                component.publish();
                await flush();

                const [data] = vi.mocked(datasetService.create).mock.lastCall!;
                expect(data).toEqual({ name: 'Madrid data dataset', visibility: 'private', url: 'https://dsp.example.org/data', format: 'text/csv' });
                const body = vi.mocked(prodSpecServiceSpy.postProdSpec).mock.lastCall![0] as any;
                expect(body.serviceSpecification.map((r: any) => r.id)).toEqual([created.id]);
                expect(body.productSpecCharacteristic.map((c: any) => c.name)).toContain('authorizationPolicy');
            });

            it('is not made twice when saving the product again after it failed', async () => {
                prodSpecServiceSpy.postProdSpec.mockReturnValue(throwError(() => ({ error: { error: 'nope' } })));
                component.showFinish();
                component.publish();
                await flush();
                component.publish();
                await flush();

                expect(datasetService.create).toHaveBeenCalledTimes(1);
                expect(prodSpecServiceSpy.postProdSpec).toHaveBeenCalledTimes(2);
            });

            it('does not make the product when the dataset fails', async () => {
                datasetService.create.mockReturnValue(throwError(() => ({ status: 500 })));
                component.showFinish();
                component.publish();
                await flush();

                expect(prodSpecServiceSpy.postProdSpec).not.toHaveBeenCalled();
                expect(notificationSpy.showError).toHaveBeenCalled();
                expect(component.loading).toBe(false);
            });

            it('asks for the policy of a custom one', () => {
                component.datasetSource.form.patchValue({ visibility: 'custom' });
                expect(component.customDatasetSelected).toBe(true);
                component.datasetSource.policyForm.patchValue({ policy: '{' });
                component.currentStepId = 'datasets';
                expect(component.canAdvance).toBe(false);
            });
        });

        it('shows the proxy message next to the policy editor on a 422', async () => {
            component.onDatasetChange(datasets[1]);
            prodSpecServiceSpy.postProdSpec.mockReturnValue(throwError(() => ({ status: 422, error: { error: 'bad policy' } })));
            component.showFinish();
            component.publish();
            await flush();

            expect(component.datasetSource.policyServerError).toBe('bad policy');
        });
    });

    describe('API mode', () => {
        let originalFlag: boolean;
        const api = {
            id: 'urn:ngsi-ld:service-specification:9', name: 'Weather', version: '1.0', lifecycleStatus: 'Launched',
            specCharacteristic: [
                { name: 'apiUrl', valueType: 'string', characteristicValueSpecification: [{ isDefault: true, value: 'https://api.example.org/v1' }] },
                { name: 'apiOperations', valueType: 'object', characteristicValueSpecification: [{ isDefault: true, value: [{ id: 'list', action: 'read', path: '/items' }] }] },
            ],
        } as any;

        beforeEach(() => {
            originalFlag = environment.API_ACCESS_ENABLED;
            environment.API_ACCESS_ENABLED = true;
            // The templates on offer are read when the component is made
            fixture = TestBed.createComponent(CreateProductSpecComponent);
            component = fixture.componentInstance;
            component.ngOnInit();
            component.partyId = 'org-1';
        });

        afterEach(() => { environment.API_ACCESS_ENABLED = originalFlag; });

        it('opened from the API specs section, is an API without a template to choose and goes back to its list', () => {
            (component as any).route = { snapshot: { data: { kind: 'api' } } };
            component.ngOnInit();

            expect(component.lockedTemplate).toBe('api');
            expect(component.apiMode).toBe(true);
            expect(component.generalFormFields.map(f => f.name)).not.toContain('baseTemplate');

            component.embedded = false;
            component.goBack();
            expect(routerSpy.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.apiSpecs.list()], { queryParams: undefined });
        });

        it('offers the API template only when the flag is on', () => {
            const options = (component.generalFormFields.find(f => f.name === 'baseTemplate') as any).options;
            expect(options.map((o: any) => o.value)).toContain('api');
            environment.API_ACCESS_ENABLED = false;
            expect(component.apiMode).toBe(false);
        });

        it('needs an API to go past the general information when it reuses one', () => {
            component.generalForm.patchValue({ baseTemplate: 'api' });
            component.apiSource.sourceForm.patchValue({ source: 'existing' });
            component.currentStepId = 'general' as any;
            expect(component.canAdvance).toBe(false);
            component.onApiChange(api);
            expect(component.canAdvance).toBe(component.generalForm.valid && component.apiConnectionValid);
        });

        describe('the DSP configuration', () => {
            it('asks for the credentials configuration as the characteristic of that type does: a configuration with a credentialsType', () => {
                const credentials = component.dspCredentialsForm.controls['value'];

                expect(component.dspCredentialsForm).toBe(component.dspConfigForm.controls.credentialsConfig);
                expect(credentials.valid).toBe(false);

                credentials.setValue('{"claims":[]}');
                expect(credentials.valid).toBe(false);

                credentials.setValue('{"credentialsType":"OperatorCredential"}');
                expect(credentials.valid).toBe(true);
            });

            it('keeps the credentials out of the fields of the form and offers the predefined policies for the authorization of a product for its policy', () => {
                expect(component.dspFormFields.map(f => f.name)).not.toContain('credentialsConfig');
                expect(component.dspFormFields.map(f => f.name)).not.toContain('policyConfig');
                expect(component.dspPolicyFields.map(f => [f.name, (f as any).predefined])).toEqual([['policyConfig', 'authorization']]);
            });

            it('requires at least one endpoint to advance or save a DSP-compatible product specification', () => {
                component.generalForm.patchValue({ name: 'DSP product', version: '1.0', dspCompatible: true });
                component.dspConfigForm.patchValue({
                    upstreamAddress: 'https://u.example.org',
                    transferType: 'HttpData-PULL',
                    targetSpecification: '{"a":1}',
                    serviceConfiguration: '{"b":2}',
                    policyConfig: '{"odrl:uid":"p"}',
                    credentialsConfig: { value: '{"credentialsType":"OperatorCredential"}' },
                });
                component.currentStepId = 'dsp_config';

                expect(component.dspConfigurationValid).toBe(false);
                expect(component.canAdvance).toBe(false);
                expect(component.canSaveDraft).toBe(false);

                component.endpointUrls = [{ name: 'e', url: 'https://e.example.org', description: 'An endpoint' }];

                expect(component.dspConfigurationValid).toBe(true);
                expect(component.canAdvance).toBe(true);
                expect(component.canSaveDraft).toBe(true);

                component.removeEndpointUrl(0);
                expect(component.dspConfigurationValid).toBe(false);
            });

            it('adds an endpoint from the modal and closes it after a valid submission', () => {
                component.openEndpointModal();
                expect(component.showEndpointModal).toBe(true);

                component.newEndpointForm.patchValue({
                    name: '  API  ',
                    url: '  https://api.example.org  ',
                    description: '  API endpoint  ',
                });
                component.addEndpointUrl();

                expect(component.endpointUrls).toEqual([{
                        name: 'API',
                        url: 'https://api.example.org',
                        description: 'API endpoint',
                    }]);
                expect(component.showEndpointModal).toBe(false);
                expect(component.newEndpointForm.value.url).toBeNull();
            });

            it('puts the credentials and the policy of the configuration in the characteristics of the product', () => {
                component.generalForm.patchValue({ name: 'DSP product', version: '1.0', dspCompatible: true });
                component.endpointUrls = [{ name: 'e', url: 'https://e.example.org', description: 'An endpoint' }] as any;
                component.dspConfigForm.patchValue({
                    upstreamAddress: 'https://u.example.org',
                    transferType: 'HttpData-PULL',
                    targetSpecification: '{"a":1}',
                    serviceConfiguration: '{"b":2}',
                    policyConfig: '{"odrl:uid":"p"}',
                    credentialsConfig: { value: '{"credentialsType":"OperatorCredential"}' },
                });

                component.showFinish();

                const chars = (component.productSpecToCreate as any).productSpecCharacteristic as any[];
                const valueOf = (id: string) => chars.find(c => c.id === id).productSpecCharacteristicValue[0].value;
                expect(valueOf('credentialsConfig')).toEqual({ credentialsType: 'OperatorCredential' });
                expect(valueOf('policyConfig')).toEqual({ 'odrl:uid': 'p' });
            });
        });

        describe('the credentials of the API that is reused', () => {
            const credentials = { credentialsType: 'OperatorCredential', claims: [{ name: 'roles', path: '$.roles[*]', allowedValues: ['OPERATOR'] }] };
            const withCredentials = {
                ...api,
                specCharacteristic: [
                    ...api.specCharacteristic,
                    { name: 'Credentials', valueType: 'credentialsConfiguration', characteristicValueSpecification: [{ isDefault: true, value: credentials }] },
                ],
            };

            beforeEach(() => component.apiSource.sourceForm.patchValue({ source: 'existing' }));

            it('starts the credentials of the product with the ones the API has, which the seller can change', () => {
                component.onApiChange(withCredentials);

                expect(JSON.parse(component.apiSource.credentialsText)).toEqual(credentials);
                expect(component.apiSource.credentials.valid).toBe(true);
            });

            it('leaves what the seller wrote when the API has none, and when the choice is cleared', () => {
                component.apiSource.setCredentials('{"credentialsType":"Mine"}');

                component.onApiChange(api);
                expect(component.apiSource.credentialsText).toBe('{"credentialsType":"Mine"}');

                component.onApiChange(null);
                expect(component.apiSource.credentialsText).toBe('{"credentialsType":"Mine"}');
            });

            it('takes the ones of the API picked last', () => {
                component.onApiChange(withCredentials);
                const other = { ...withCredentials, id: 'other', specCharacteristic: [
                        ...api.specCharacteristic,
                        { name: 'Credentials', valueType: 'credentialsConfiguration', characteristicValueSpecification: [{ isDefault: true, value: { credentialsType: 'Other' } }] },
                    ] };

                component.onApiChange(other);

                expect(JSON.parse(component.apiSource.credentialsText)).toEqual({ credentialsType: 'Other' });
            });
        });

        it('builds a product spec with the one API, its metadata, its mark and the policy of its operations', () => {
            component.generalForm.patchValue({ name: 'Weather data', version: '1.0', baseTemplate: 'api' });
            component.apiSource.sourceForm.patchValue({ source: 'existing' });
            component.prodChars = [{ name: 'license' } as any];
            component.onApiChange(api);
            component.showFinish();

            const spec = component.productSpecToCreate as any;
            expect(spec.isBundle).toBe(false);
            expect(spec.resourceSpecification).toEqual([]);
            expect(spec.serviceSpecification).toEqual([{ id: api.id, href: api.id, name: 'Weather' }]);
            const names = spec.productSpecCharacteristic.map((c: any) => c.name);
            expect(names).toEqual(['license', 'apiAccess', 'authorizationPolicy']);
        });

        describe('a new API', () => {
            const created = { ...api, id: 'urn:ngsi-ld:service-specification:77', name: 'Weather data API' };
            let createSpy: Mock;

            beforeEach(() => {
                component.embedded = true;
                component.generalForm.patchValue({ name: 'Weather data', version: '2.0', baseTemplate: 'api' });
                createSpy = vi.spyOn((component as any).apiService, 'create').mockReturnValue(of(created)) as unknown as Mock;
                prodSpecServiceSpy.postProdSpec.mockReturnValue(of({ id: 'prod-1' } as any));
                component.apiSource.form.patchValue({ url: 'https://api.example.org/v1' });
                component.apiSource.setOperations([{ id: 'list', action: 'read', path: '/items' } as any]);
            });

            it('is a new API by default, and needs its endpoint and an operation to go past its step', () => {
                expect(component.apiSource.existing).toBe(false);
                component.currentStepId = 'apis' as any;
                expect(component.canAdvance).toBe(true);
                component.apiSource.form.patchValue({ url: '' });
                expect(component.canAdvance).toBe(false);
                component.apiSource.form.patchValue({ url: 'https://api.example.org/v1' });
                component.apiSource.setOperations([]);
                expect(component.canAdvance).toBe(false);
            });

            it('is made first, named after the product, and the product sells it with the policy of its operations', async () => {
                component.showFinish();
                component.saveDraft();
                await new Promise(resolve => setTimeout(resolve));

                const [definition, , status] = vi.mocked(createSpy).mock.lastCall!;
                expect(definition.name).toBe('Weather data API');
                expect(definition.url).toBe('https://api.example.org/v1');
                expect(status).toBe('Active');
                const body = vi.mocked(prodSpecServiceSpy.postProdSpec).mock.lastCall![0] as any;
                expect(body.serviceSpecification).toEqual([{ id: created.id, href: created.id, name: 'Weather data API' }]);
                expect(body.productSpecCharacteristic.map((c: any) => c.name)).toEqual(['apiAccess', 'authorizationPolicy']);
            });
        });
    });
});
