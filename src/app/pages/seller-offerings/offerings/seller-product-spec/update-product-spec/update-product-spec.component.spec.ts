import type { MockedObject } from "vitest";
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { DatasetService } from 'src/app/services/dataset.service';

import { UpdateProductSpecComponent } from './update-product-spec.component';
import type { OrchestrationStepEmit } from '../blueprint-product-form/blueprint-product-form.component';
import { ApiServiceService } from 'src/app/services/product-service.service';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { NotificationService } from 'src/app/services/notification.service';
import { EventMessageService } from 'src/app/services/event-message.service';
import { ServiceSpecServiceService } from 'src/app/services/service-spec-service.service';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { PaginationService } from 'src/app/services/pagination.service';
import { SellerOfferingsPaths } from 'src/app/pages/seller-offerings/seller-offerings.paths';

const asJwt = (payload: any): string => {
    const encode = (value: any) => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');

    return `${encode({ alg: 'none', typ: 'JWT' })}.${encode(payload)}.`;
};

describe('UpdateProductSpecComponent', () => {
    let component: UpdateProductSpecComponent;
    let fixture: ComponentFixture<UpdateProductSpecComponent>;

    let messages$: Subject<any>;
    let apiSpy: MockedObject<ApiServiceService>;
    let prodSpecServiceSpy: MockedObject<ProductSpecServiceService>;
    let localStorageSpy: MockedObject<LocalStorageService>;
    let eventMessageSpy: MockedObject<EventMessageService>;
    let servSpecServiceSpy: MockedObject<ServiceSpecServiceService>;
    let resSpecServiceSpy: MockedObject<ResourceSpecServiceService>;
    let paginationServiceSpy: MockedObject<PaginationService>;
    let routerSpy: MockedObject<Router>;
    let datasetServiceSpy: MockedObject<DatasetService>;
    let activatedRouteStub: {
        snapshot: {
            paramMap: any;
        };
    };

    const defaultPaginationData = {
        page_check: true,
        items: [{ id: 'item-1' }],
        nextItems: [{ id: 'item-2' }],
        page: 10
    };

    const baseProd = {
        id: 'prod-1',
        name: 'Product',
        description: 'Description',
        lifecycleStatus: 'Active',
        isBundle: false,
        brand: 'Brand',
        version: '1.0',
        productNumber: 'PN-1',
        productSpecCharacteristic: [],
        resourceSpecification: [],
        serviceSpecification: [],
        attachment: [],
        bundledProductSpecification: [],
        productSpecificationRelationship: []
    };

    beforeEach(async () => {
        datasetServiceSpy = {
            get: vi.fn().mockName("DatasetService.get")
        } as unknown as MockedObject<DatasetService>;
        messages$ = new Subject<any>();
        apiSpy = {
            getProducts: vi.fn().mockName("ApiServiceService.getProducts")
        } as unknown as MockedObject<ApiServiceService>;
        prodSpecServiceSpy = {
            getProdSpecByUser: vi.fn().mockName("ProductSpecServiceService.getProdSpecByUser"),
            getResSpecById: vi.fn().mockName("ProductSpecServiceService.getResSpecById"),
            updateProdSpec: vi.fn().mockName("ProductSpecServiceService.updateProdSpec")
        } as unknown as MockedObject<ProductSpecServiceService>;
        localStorageSpy = {
            getValidLoginInfo: vi.fn().mockName("LocalStorageService.getValidLoginInfo")
        } as unknown as MockedObject<LocalStorageService>;
        eventMessageSpy = {
            messages$: messages$.asObservable()
        } as unknown as MockedObject<EventMessageService>;
        servSpecServiceSpy = {
            getServiceSpecByUserPaged: vi.fn().mockName("ServiceSpecServiceService.getServiceSpecByUserPaged")
        } as unknown as MockedObject<ServiceSpecServiceService>;
        resSpecServiceSpy = {
            getResourceSpecByUserPaged: vi.fn().mockName("ResourceSpecServiceService.getResourceSpecByUserPaged")
        } as unknown as MockedObject<ResourceSpecServiceService>;
        paginationServiceSpy = {
            getItemsPaginated: vi.fn().mockName("PaginationService.getItemsPaginated")
        } as unknown as MockedObject<PaginationService>;
        routerSpy = {
            navigate: vi.fn().mockName("Router.navigate")
        } as unknown as MockedObject<Router>;
        activatedRouteStub = { snapshot: { paramMap: convertToParamMap({ id: 'prod-1' }) } };

        localStorageSpy.getValidLoginInfo.mockReturnValue({} as any);
        prodSpecServiceSpy.getResSpecById.mockResolvedValue({ ...baseProd });
        prodSpecServiceSpy.updateProdSpec.mockReturnValue(of({ id: 'updated' }));
        paginationServiceSpy.getItemsPaginated.mockResolvedValue(defaultPaginationData);

        await TestBed.configureTestingModule({
            imports: [UpdateProductSpecComponent],
            schemas: [NO_ERRORS_SCHEMA],
            providers: [provideTranslateService(),
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                DatePipe,
                { provide: ApiServiceService, useValue: apiSpy },
                { provide: ProductSpecServiceService, useValue: prodSpecServiceSpy },
                { provide: LocalStorageService, useValue: localStorageSpy },
                { provide: EventMessageService, useValue: eventMessageSpy },
                { provide: ServiceSpecServiceService, useValue: servSpecServiceSpy },
                { provide: ResourceSpecServiceService, useValue: resSpecServiceSpy },
                { provide: PaginationService, useValue: paginationServiceSpy },
                { provide: Router, useValue: routerSpy },
                { provide: DatasetService, useValue: datasetServiceSpy },
                { provide: ActivatedRoute, useValue: activatedRouteStub },
            ]
        })
            .overrideComponent(UpdateProductSpecComponent, {
            set: { template: '' },
        })
            .compileComponents();

        fixture = TestBed.createComponent(UpdateProductSpecComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should load available ISOs in constructor and react to ChangedSession event', () => {
        expect(component.availableISOS.length).toBeGreaterThan(0);
        const initSpy = vi.spyOn(component, 'initPartyInfo').mockReturnValue(undefined);
        messages$.next({ type: 'ChangedSession' });
        expect(initSpy).toHaveBeenCalled();
    });

    it('should stop reacting to events after ngOnDestroy', () => {
        const initSpy = vi.spyOn(component, 'initPartyInfo').mockReturnValue(undefined);
        messages$.next({ type: 'ChangedSession' });
        expect(initSpy).toHaveBeenCalledTimes(1);
        component.ngOnDestroy();
        messages$.next({ type: 'ChangedSession' });
        expect(initSpy).toHaveBeenCalledTimes(1);
    });

    describe('ngOnInit', () => {
        it('should call initPartyInfo, load the product by route id and populate the form', async () => {
            const initSpy = vi.spyOn(component, 'initPartyInfo').mockReturnValue(undefined);
            const populateSpy = vi.spyOn(component, 'populateProductInfo').mockReturnValue(undefined);

            await component.ngOnInit();

            expect(initSpy).toHaveBeenCalled();
            expect(prodSpecServiceSpy.getResSpecById).toHaveBeenCalledWith('prod-1');
            expect(component.prod).toEqual(expect.objectContaining({ id: 'prod-1' }));
            expect(populateSpy).toHaveBeenCalled();
            expect(component.loading).toBe(false);
            expect(component.notFound).toBe(false);
        });

        it('should set loading false and leave prod undefined when the fetch fails', async () => {
            prodSpecServiceSpy.getResSpecById.mockRejectedValue(new Error('not found'));
            vi.spyOn(console, 'error').mockReturnValue(undefined);

            await component.ngOnInit();

            expect(component.prod).toBeUndefined();
            expect(component.loading).toBe(false);
            expect(component.notFound).toBe(true);
            expect(console.error).toHaveBeenCalled();
        });
    });

    describe('notFound getter', () => {
        it('should be false while loading regardless of prod', () => {
            component.loading = true;
            component.prod = undefined;
            expect(component.notFound).toBe(false);
            component.prod = { id: '1' };
            expect(component.notFound).toBe(false);
        });

        it('should be true only when not loading and prod is missing', () => {
            component.loading = false;
            component.prod = undefined;
            expect(component.notFound).toBe(true);
            component.prod = { id: '1' };
            expect(component.notFound).toBe(false);
        });
    });

    it('goBack should navigate to the product specs list', () => {
        component.goBack();
        expect(routerSpy.navigate).toHaveBeenCalledWith([SellerOfferingsPaths.productSpecs.list()], { queryParams: undefined });
    });

    describe('canAdvance', () => {
        it('should require a valid general form on the general step', () => {
            component.currentStepId = 'general';
            component.generalForm.reset();
            expect(component.canAdvance).toBe(false);
            component.generalForm.patchValue({ name: 'N', brand: 'B', version: '1.0' });
            expect(component.canAdvance).toBe(true);
        });

        it('should require at least 2 bundled products when bundle is checked', () => {
            component.currentStepId = 'bundle';
            component.bundleChecked = true;
            component.prodSpecsBundle = [{ id: '1' } as any];
            expect(component.canAdvance).toBe(false);
            component.prodSpecsBundle = [{ id: '1' } as any, { id: '2' } as any];
            expect(component.canAdvance).toBe(true);
        });

        it('should allow advancing on the bundle step when bundle is unchecked', () => {
            component.currentStepId = 'bundle';
            component.bundleChecked = false;
            component.prodSpecsBundle = [];
            expect(component.canAdvance).toBe(true);
        });

        it('should require valid ISO urls on the compliance step', () => {
            component.currentStepId = 'compliance';
            component.selectedISOS = [{ name: 'Compliance:ISO-A', url: '' }];
            expect(component.canAdvance).toBe(false);
            component.selectedISOS = [{ name: 'Compliance:ISO-A', url: 'https://doc' }];
            expect(component.canAdvance).toBe(true);
        });

        it('should allow advancing on other steps', () => {
            component.currentStepId = 'characteristics';
            expect(component.canAdvance).toBe(true);
        });
    });

    describe('onStepChanged', () => {
        it('should update currentStepId and rebuild the characteristic editor items', () => {
            component.prodChars = [{ id: '1', name: 'Latency', valueType: 'string' } as any];
            component.onStepChanged({ step: 1, isLastStep: false, label: 'Chars', stepId: 'characteristics' });
            expect(component.currentStepId).toBe('characteristics');
            expect(component.characteristicItems.map((c: any) => c.name)).toEqual(['Latency']);
        });

        it('should request relationships when entering the relationships step', () => {
            const getRelSpy = vi.spyOn(component, 'getProdSpecsRel').mockReturnValue(undefined as never);
            component.onStepChanged({ step: 2, isLastStep: false, label: 'Rel', stepId: 'relationships' });
            expect(getRelSpy).toHaveBeenCalledWith(false);
        });

        it('should build the final product data on the last step', () => {
            const showFinishSpy = vi.spyOn(component, 'showFinish').mockReturnValue(undefined);
            component.onStepChanged({ step: 3, isLastStep: true, label: 'Summary', stepId: 'summary' });
            expect(showFinishSpy).toHaveBeenCalled();
        });
    });

    describe('initPartyInfo', () => {
        it('should set partyId when logged in directly', () => {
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

        it('should set partyId from the logged organization', () => {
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

        it('should ignore expired or empty sessions', () => {
            component.partyId = 'kept-party';
            localStorageSpy.getValidLoginInfo.mockReturnValue(null);
            component.initPartyInfo();
            expect(component.partyId).toBe('kept-party');
        });
    });

    describe('populateProductInfo', () => {
        it('should fill the general form from prod data', () => {
            component.prod = { ...baseProd };
            component.populateProductInfo();
            expect(component.generalForm.value.name).toBe('Product');
            expect(component.generalForm.value.brand).toBe('Brand');
            expect(component.generalForm.value.version).toBe('1.0');
            expect(component.generalForm.value.lifecycleStatus).toBe('Active');
        });

        it('should preserve existing characteristic ids', () => {
            component.prod = {
                ...baseProd,
                productSpecCharacteristic: [
                    {
                        id: 'urn:ngsi-ld:characteristic:platinum-id',
                        name: 'platinum',
                        description: 'desc',
                        productSpecCharacteristicValue: [{ isDefault: true, value: true }]
                    }
                ]
            };

            component.populateProductInfo();

            expect(component.prodChars.length).toBe(1);
            expect(component.prodChars[0].id).toBe('urn:ngsi-ld:characteristic:platinum-id');
        });

        it('should decode Compliance:VC and expose the compliance level', () => {
            const vcToken = asJwt({ vc: { credentialSubject: { 'gx:labelLevel': 'P' } } });
            component.prod = {
                ...baseProd,
                productSpecCharacteristic: [
                    {
                        id: 'urn:ngsi-ld:characteristic:vc-id',
                        name: 'Compliance:VC',
                        productSpecCharacteristicValue: [{ isDefault: true, value: vcToken }]
                    }
                ]
            };

            component.populateProductInfo();

            expect(component.complianceVCId).toBe('urn:ngsi-ld:characteristic:vc-id');
            expect(component.complianceVC).toBe(vcToken);
            expect(component.complianceLevel).toBe('P');
        });

        it('should trigger bundle loading when prod is a bundle', () => {
            const toggleSpy = vi.spyOn(component, 'toggleBundleCheck').mockReturnValue(undefined);
            component.prod = { ...baseProd, isBundle: true, bundledProductSpecification: [{ id: 'b1' }] };

            component.populateProductInfo();

            expect(toggleSpy).toHaveBeenCalled();
            expect(component.prodSpecsBundle).toEqual([{ id: 'b1' } as any]);
        });

        it('should populate resource, service and attachment selections, keeping the product image apart from the attachments', () => {
            const picture = { name: 'Profile Picture', url: 'https://img', attachmentType: 'image/png' };
            const document = { name: 'terms.pdf', url: 'https://doc', attachmentType: 'application/pdf' };
            component.prod = {
                ...baseProd,
                resourceSpecification: [{ id: 'res-1' }],
                serviceSpecification: [{ id: 'serv-1' }],
                attachment: [picture, document]
            };

            component.populateProductInfo();

            expect(component.selectedResourceSpecs).toEqual([{ id: 'res-1' }] as any);
            expect(component.selectedServiceSpecs).toEqual([{ id: 'serv-1' }] as any);
            expect(component.prodImage).toEqual(picture as any);
            expect(component.prodAttachments).toEqual([document] as any);
        });

        it('should mark dspCompatible based on whether the loaded product has an externalId', () => {
            component.prod = { ...baseProd, externalId: 'urn:ngsi-ld:product:1' };

            component.populateProductInfo();

            expect(component.generalForm.value.dspCompatible).toBe(true);
        });

        it('should leave dspCompatible false when the loaded product has no externalId', () => {
            component.prod = { ...baseProd };

            component.populateProductInfo();

            expect(component.generalForm.value.dspCompatible).toBe(false);
        });

        it('should build orchestration plan config when prod has an orchestrationPlan', () => {
            component.prod = { ...baseProd, orchestrationPlan: { steps: [{ id: 'step-1' } as unknown as OrchestrationStepEmit] } };

            component.populateProductInfo();

            expect(component.blueprintConfig).toEqual({
                selectedItems: [],
                orchestrationSteps: [{ id: 'step-1' }],
                valid: true
            } as any);
        });
    });

    describe('hasUnsavedComplianceProfileChanges', () => {
        it('should return false when the compliance profile matches persisted data', () => {
            component.prod = {
                ...baseProd,
                productSpecCharacteristic: [
                    {
                        id: 'urn:ngsi-ld:characteristic:self-att',
                        name: 'Compliance:SelfAtt',
                        productSpecCharacteristicValue: [{ isDefault: true, value: 'https://self-attestation.pdf' }]
                    },
                    {
                        id: 'urn:ngsi-ld:characteristic:custom-cert',
                        name: 'Compliance:CustomCert',
                        productSpecCharacteristicValue: [{ isDefault: true, value: 'https://custom-cert.pdf' }]
                    }
                ]
            };

            component.populateProductInfo();

            expect(component.hasUnsavedComplianceProfileChanges()).toBe(false);
        });

        it('should return true after the compliance profile changes without saving', () => {
            component.prod = {
                ...baseProd,
                productSpecCharacteristic: [
                    {
                        id: 'urn:ngsi-ld:characteristic:self-att',
                        name: 'Compliance:SelfAtt',
                        productSpecCharacteristicValue: [{ isDefault: true, value: 'https://self-attestation.pdf' }]
                    },
                    {
                        id: 'urn:ngsi-ld:characteristic:custom-cert',
                        name: 'Compliance:CustomCert',
                        productSpecCharacteristicValue: [{ isDefault: true, value: 'https://custom-cert.pdf' }]
                    }
                ]
            };

            component.populateProductInfo();
            component.additionalISOS[0].url = 'https://custom-cert-updated.pdf';

            expect(component.hasUnsavedComplianceProfileChanges()).toBe(true);
        });
    });

    describe('bundle handling', () => {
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
    });

    describe('compliance ISO handling', () => {
        it('removeISO should move an item back to available', () => {
            const detectSpy = vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);
            component.selectedISOS = [{ name: 'Compliance:ISO123', url: '', mandatory: false, domesupported: true }];
            component.availableISOS = [];
            component.removeISO(component.selectedISOS[0]);
            expect(component.selectedISOS.length).toBe(0);
            expect(component.availableISOS[0].name).toBe('ISO123');
            expect(detectSpy).toHaveBeenCalled();
        });

        it('checkValidISOS should detect missing urls', () => {
            component.selectedISOS = [{ name: 'Compliance:ISO-A', url: '' }];
            expect(component.checkValidISOS()).toBe(true);
            component.selectedISOS = [{ name: 'Compliance:ISO-A', url: 'https://doc' }];
            expect(component.checkValidISOS()).toBe(false);
        });

        it('hasSelfAttestation should reflect the presence of a self attestation value', () => {
            component.selfAtt = undefined;
            expect(component.hasSelfAttestation()).toBe(false);
            component.selfAtt = { productSpecCharacteristicValue: [{ value: '  ' }] };
            expect(component.hasSelfAttestation()).toBe(false);
            component.selfAtt = { productSpecCharacteristicValue: [{ value: 'https://self.pdf' }] };
            expect(component.hasSelfAttestation()).toBe(true);
        });

        it('selfAttFile should derive the display file from selfAtt, stripping the uuid prefix', () => {
            component.selfAtt = undefined;
            expect(component.selfAttFile).toBeNull();
            component.selfAtt = {
                productSpecCharacteristicValue: [{ value: 'https://files/11111111-1111-1111-1111-111111111111_self-att.pdf' }]
            };
            expect(component.selfAttFile).toEqual({
                name: 'self-att.pdf',
                url: 'https://files/11111111-1111-1111-1111-111111111111_self-att.pdf',
                attachmentType: ''
            });
        });

        it('onSelfAttestationChange should set and clear selfAtt, preserving an existing id', () => {
            component.selfAtt = { id: 'urn:ngsi-ld:characteristic:existing', name: 'Compliance:SelfAtt', productSpecCharacteristicValue: [{ isDefault: true, value: 'old' }] };
            component.onSelfAttestationChange({ name: 'new.pdf', url: 'https://new.pdf', attachmentType: '' });
            expect(component.selfAtt.id).toBe('urn:ngsi-ld:characteristic:existing');
            expect(component.selfAtt!.productSpecCharacteristicValue![0].value).toBe('https://new.pdf');

            component.onSelfAttestationChange(null);
            expect(component.selfAtt).toBeNull();
        });

        it('additionalAttestationFiles should derive display files from additionalISOS', () => {
            component.additionalISOS = [{ name: 'Compliance: Custom Cert', url: 'https://cert.pdf' }];
            expect(component.additionalAttestationFiles).toEqual([
                { name: 'Custom Cert', url: 'https://cert.pdf', attachmentType: '' }
            ]);
        });

        it('onComplianceAttachmentsChange should rebuild additionalISOS from uploaded files, preserving ids matched by url', () => {
            component.additionalISOS = [{ id: 'urn:ngsi-ld:characteristic:existing', name: 'Compliance:Old', url: 'https://kept.pdf' }];
            component.onComplianceAttachmentsChange([
                { name: 'Kept', url: 'https://kept.pdf', attachmentType: '' },
                { name: 'New', url: 'https://new.pdf', attachmentType: '' }
            ]);
            expect(component.additionalISOS).toEqual([
                { id: 'urn:ngsi-ld:characteristic:existing', name: 'Compliance:Kept', url: 'https://kept.pdf' },
                { id: undefined, name: 'Compliance:New', url: 'https://new.pdf' }
            ]);
        });

        it('downloadSelfAttestationTemplate should trigger a download link click', () => {
            const link = document.createElement('a');
            vi.spyOn(document, 'createElement').mockReturnValue(link);
            const clickSpy = vi.spyOn(link, 'click').mockReturnValue(undefined);
            component.downloadSelfAttestationTemplate();
            expect(link.href).toContain('self-attestation-template.docx');
            expect(clickSpy).toHaveBeenCalled();
        });
    });

    describe('attachments (light touch)', () => {
        it('prodAttachments should be settable directly, backing the general-info attachment field', () => {
            component.prodAttachments = [{ name: 'Manual', url: 'https://manual', attachmentType: 'application/pdf' } as any];
            expect(component.prodAttachments.length).toBe(1);
            expect(component.prodAttachments[0].name).toBe('Manual');
        });
    });

    describe('characteristics', () => {
        it('onCharacteristicsChange should map generic items emitted by app-characteristics-editor back into prodChars', () => {
            component.currentStepId = 'characteristics';
            component.onCharacteristicsChange([
                { id: 'char-1', name: 'Custom Char', description: 'desc', configurable: true, valueType: 'string', values: [{ isDefault: true, value: 'x' } as any] }
            ]);
            expect(component.prodChars.length).toBe(1);
            expect(component.prodChars[0].name).toBe('Custom Char');
            expect(component.characteristicItems.length).toBe(1);
        });

        it('getFilteredCharacteristicsForCurrentStep should exclude compliance characteristics', () => {
            component.currentStepId = 'characteristics';
            component.prodChars = [
                { id: '1', name: 'Latency', valueType: 'string' },
                { id: '2', name: 'Compliance: ISO 27001', valueType: 'string' }
            ] as any;
            expect(component.getFilteredCharacteristicsForCurrentStep().map(c => c.name)).toEqual(['Latency']);
        });
    });

    describe('relationships', () => {
        it('getProdSpecsRel and nextProdSpecsRel should update relationship pagination state', async () => {
            await component.getProdSpecsRel(false);
            expect(component.prodSpecRels.length).toBe(1);
            const spy = vi.spyOn(component, 'getProdSpecsRel').mockResolvedValue();
            await component.nextProdSpecsRel();
            expect(spy).toHaveBeenCalledWith(true);
        });

        it('saveRel and deleteRel should manage prodRelationships', () => {
            const detectSpy = vi.spyOn((component as any).cdr, 'markForCheck').mockReturnValue(undefined);
            component.relForm.patchValue({
                relType: 'dependency',
                prodSpec: { id: 'r1', href: 'href', name: 'Rel1' }
            });
            component.saveRel();
            expect(component.prodRelationships.length).toBe(1);
            expect(component.prodRelationships[0].relationshipType).toBe('dependency');
            expect(component.showCreateRel).toBe(false);

            component.deleteRel({ id: 'r1' });
            expect(component.prodRelationships.length).toBe(0);
            expect(detectSpy).toHaveBeenCalled();
        });
    });

    describe('setProductData / updateProduct', () => {
        beforeEach(() => {
            component.generalForm.patchValue({
                name: 'My Product',
                version: '1.0',
                brand: 'Brand',
                description: '',
                number: ''
            });
        });

        it('setProductData should preserve selected ISO ids', () => {
            component.prod = { ...baseProd };
            component.selectedISOS = [
                { id: 'urn:ngsi-ld:characteristic:iso-id', name: 'Compliance:ISO27001', url: 'https://iso' }
            ];

            component.setProductData();

            const isoChar = component.productSpecToUpdate?.productSpecCharacteristic?.find((item: any) => item.name === 'Compliance:ISO27001');
            expect(isoChar?.id).toBe('urn:ngsi-ld:characteristic:iso-id');
        });

        it('setProductData should preserve the Compliance:VC id when available', () => {
            component.prod = { ...baseProd };
            component.complianceVCId = 'urn:ngsi-ld:characteristic:vc-id';
            component.complianceVC = 'vc-token';

            component.setProductData();

            const vcChar = component.productSpecToUpdate?.productSpecCharacteristic?.find((item: any) => item.name === 'Compliance:VC');
            expect(vcChar?.id).toBe('urn:ngsi-ld:characteristic:vc-id');
        });

        it('setProductData should include the self attestation from selfAtt state', () => {
            component.prod = { ...baseProd };
            component.selfAtt = {
                id: 'urn:ngsi-ld:characteristic:self-att-id',
                name: 'Compliance:SelfAtt',
                productSpecCharacteristicValue: [{ isDefault: true, value: 'https://self-attestation.pdf' }]
            };

            component.setProductData();

            const selfAttChar = component.productSpecToUpdate?.productSpecCharacteristic?.find((item: any) => item.name === 'Compliance:SelfAtt');
            expect(selfAttChar).toBeDefined();
            expect((selfAttChar as any)?.productSpecCharacteristicValue?.[0]?.value).toBe('https://self-attestation.pdf');
        });

        it('updateProduct should call the update API and navigate back on success', async () => {
            component.prod = { ...baseProd };
            const goBackSpy = vi.spyOn(component, 'goBack').mockReturnValue(undefined);

            await component.updateProduct();

            expect(prodSpecServiceSpy.updateProdSpec).toHaveBeenCalledWith(component.productSpecToUpdate!, 'prod-1');
            expect(component.loading).toBe(false);
            expect(goBackSpy).toHaveBeenCalled();
        });

        it('updateProduct should surface an error notification when the API call fails', async () => {
            const notificationService = TestBed.inject(NotificationService);
            const showErrorSpy = vi.spyOn(notificationService, 'showError').mockReturnValue(undefined);
            component.prod = { ...baseProd };
            prodSpecServiceSpy.updateProdSpec.mockReturnValue(throwError(() => ({ error: { error: 'Update failed' } })));

            await component.updateProduct();

            expect(showErrorSpy).toHaveBeenCalledWith('CREATE_PROD_SPEC._save_error', { details: 'Update failed' });
            expect(component.loading).toBe(false);
        });
    });

    describe('utility methods', () => {
        it('hasLongWord should detect words above the threshold', () => {
            expect(component.hasLongWord('short words only', 10)).toBe(false);
            expect(component.hasLongWord('containsaveryverylongword here', 10)).toBe(true);
            expect(component.hasLongWord(undefined, 10)).toBe(false);
        });

        it('getValuePreview should truncate long values and stringify non-strings', () => {
            expect(component.getValuePreview(null)).toBe('');
            expect(component.getValuePreview('short')).toBe('short');
            expect(component.getValuePreview('a'.repeat(100), 10)).toBe(`${'a'.repeat(10)}...`);
            expect(component.getValuePreview({ a: 1 })).toBe('{"a":1}');
        });

        it('normalizeName should strip the Compliance: prefix and trim whitespace', () => {
            expect(component.normalizeName('Compliance: ISO27001 ')).toBe('ISO27001');
            expect(component.normalizeName(undefined)).toBe('');
        });
    });

    it('onBlueprintConfigChange should update blueprintConfig and derive relationships', () => {
        const value = {
            selectedItems: [{ id: 'i1', href: 'h1', name: 'Item 1' }],
            orchestrationSteps: [],
            valid: true
        };

        component.onBlueprintConfigChange(value as any);

        expect(component.blueprintConfig).toBe(value as any);
        expect(component.prodRelationships).toEqual([
            { id: 'i1', href: 'h1', relationshipType: 'dependency', name: 'Item 1' }
        ]);
    });

    describe('dataset product', () => {
        const datasetProd = {
            ...baseProd,
            productSpecCharacteristic: [
                { name: 'dataset', valueType: 'dataset', productSpecCharacteristicValue: [{ isDefault: true, value: true }] },
                { name: 'authorizationPolicy', valueType: 'authorizationPolicy', productSpecCharacteristicValue: [{ value: [
                                { 'odrl:uid': 'urn:policy:dataset:rs-1:file-1', 'odrl:permission': { 'odrl:action': { '@id': 'odrl:read' } } },
                                { 'odrl:uid': 'urn:policy:other', 'odrl:permission': { 'odrl:action': { '@id': 'odrl:use' } } },
                            ] }] },
            ],
            resourceSpecification: [{ id: 'rs-1', href: 'rs-1' }, { id: 'rs-2', href: 'rs-2' }, { id: 'rs-3', href: 'rs-3' }],
            isBundle: false,
        };

        beforeEach(async () => {
            prodSpecServiceSpy.getResSpecById.mockResolvedValue(JSON.parse(JSON.stringify(datasetProd)));
            datasetServiceSpy.get.mockImplementation((id: string) => id === 'rs-1' ? of({ id, name: 'DS 1', version: '1.0', visibility: 'custom', mimeType: 'text/csv', size: 2048 } as any)
                : throwError(() => ({ status: id === 'rs-2' ? 404 : 502 })));
            await component.ngOnInit();
        });

        it('is detected from the dataset mark and shows the template as Dataset', () => {
            expect(component.datasetMode).toBe(true);
            expect(component.generalForm.value.baseTemplate).toBe('dataset');
            expect(component.templateName).toBe('');
        });

        it('lists the referenced datasets, leaves out what is not one (404) and shows by id what cannot be read', async () => {
            expect(component.selectedDatasets.map(d => d.name)).toEqual(['DS 1', 'rs-3']);
        });

        it('shows only the policy of the custom dataset, read-only', () => {
            expect(component.showDatasetPolicy).toBe(true);
            expect(JSON.parse(component.datasetPolicyForm.value.policy!)['odrl:uid']).toBe('urn:policy:dataset:rs-1:file-1');
        });

        it('edits the metadata apart from its mark and policy, and writes all of them', () => {
            component.currentStepId = 'metadata';
            expect(component.kindMode).toBe(true);
            expect(component.apiMode).toBe(false);
            expect(component.getFilteredCharacteristicsForCurrentStep()).toEqual([]);

            component.onCharacteristicsChange([{ name: 'license', description: '', configurable: false, valueType: 'string', values: [{ isDefault: true, value: 'CC-BY' } as any] }]);
            component.showFinish();

            const names = (component.productSpecToUpdate as any).productSpecCharacteristic.map((c: any) => c.name);
            expect(names).toEqual(['dataset', 'authorizationPolicy', 'license']);
        });

        it('does not send what it sells again, and keeps its characteristics', () => {
            component.showFinish();

            const body = component.productSpecToUpdate as any;
            expect('productSpecCharacteristic' in body).toBe(true);
            ['resourceSpecification', 'bundledProductSpecification', 'isBundle', 'serviceSpecification', 'productSpecificationRelationship']
                .forEach(field => expect(field in body, field).toBe(false));
            expect(body.name).toBe('Product');
            expect(body.attachment).toEqual([]);
        });

        it('does not mark an untouched dataset product as changed', () => {
            expect(component.hasUnsavedChanges()).toBe(false);
        });
    });
});
