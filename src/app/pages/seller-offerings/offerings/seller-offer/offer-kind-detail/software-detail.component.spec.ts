import type { MockedObject } from "vitest";
import { SimpleChange } from '@angular/core';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import type { ResourceSpecification } from 'src/app/models/tmf/resource-catalog';
import { ResourceSpecServiceService } from 'src/app/services/resource-spec-service.service';
import { SoftwareDetailComponent } from './software-detail.component';

describe('SoftwareDetailComponent', () => {
    let fixture: ComponentFixture<SoftwareDetailComponent>;
    let component: SoftwareDetailComponent;
    let resSpecService: MockedObject<ResourceSpecServiceService>;

    const helm = { type: 'helm', version: '1.0', properties: { repository: 'https://charts.example', chart: 'nginx', version: '1.2.3' } };

    beforeEach(async () => {
        resSpecService = {
            getResSpecById: vi.fn().mockName("ResourceSpecServiceService.getResSpecById"),
            getSoftwareSupportPackage: vi.fn().mockName("ResourceSpecServiceService.getSoftwareSupportPackage")
        } as unknown as MockedObject<ResourceSpecServiceService>;
        resSpecService.getResSpecById.mockResolvedValue({ id: 'urn:ngsi-ld:software-1', name: 'Web server software', softwareSupportPackage: { id: 'pkg-1' }, isDistributable: true, numUsersMax: 5, majorVersion: '2' } as unknown as ResourceSpecification);
        resSpecService.getSoftwareSupportPackage.mockReturnValue(of({
            resourceCharacteristic: [{ name: 'deploymentDefinition', value: helm }, { name: 'artifactType', value: 'HelmChart' }],
        } as any));
        await TestBed.configureTestingModule({
            imports: [SoftwareDetailComponent],
            providers: [provideTranslateService(), provideRouter([]), { provide: ResourceSpecServiceService, useValue: resSpecService }],
        }).compileComponents();
        fixture = TestBed.createComponent(SoftwareDetailComponent);
        component = fixture.componentInstance;
    });

    it('reads the deployment of the software a product specification points at', async () => {
        component.spec = { resourceSpecification: [{ id: 'urn:ngsi-ld:resource-catalog:1' }, { id: 'urn:ngsi-ld:software-1' }] };
        await component.ngOnChanges({ spec: new SimpleChange(null, component.spec, true) });

        expect(resSpecService.getResSpecById).toHaveBeenCalledWith('urn:ngsi-ld:software-1', 'SoftwareSpecification');
        expect(component.deployment).toEqual(helm as any);
        expect(component.artifact).toBe('HelmChart');
        expect(component.prop('chart')).toBe('nginx');
        const config = Object.fromEntries(component.configuration.map(item => [item.name, item.value]));
        expect(config['numUsersMax']).toBe('5');
        expect(config['majorVersion']).toBe('2');
        expect(config['minorVersion']).toBe('-');
        expect(component.configuration.length).toBe(7);
    });

    it('shows the software specification itself', async () => {
        component.specId = 'urn:ngsi-ld:software-1';
        await component.ngOnChanges({ specId: new SimpleChange(null, component.specId, true) });

        expect(component.deployment).toEqual(helm as any);
    });

    it('reads nothing when the product has no software', async () => {
        component.spec = { resourceSpecification: [{ id: 'urn:ngsi-ld:resource-catalog:1' }] };
        await component.ngOnChanges({ spec: new SimpleChange(null, component.spec, true) });

        expect(resSpecService.getResSpecById).not.toHaveBeenCalled();
        expect(component.deployment).toBeUndefined();
    });

    it('shows no deployment when the package cannot be read', async () => {
        resSpecService.getResSpecById.mockRejectedValue(new Error('nope'));
        component.spec = { resourceSpecification: [{ id: 'urn:ngsi-ld:software-1' }] };
        await component.ngOnChanges({ spec: new SimpleChange(null, component.spec, true) });

        expect(component.deployment).toBeUndefined();
        expect(component.loading).toBe(false);
    });
});
