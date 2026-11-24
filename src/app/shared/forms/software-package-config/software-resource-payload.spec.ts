import { SoftwareDeploymentDefinition } from 'src/app/models/software.model';
import { artifactTypeOf, deploymentCharacteristics, softwareResourceExtras } from './software-resource-payload';

describe('software resource payload', () => {
  const helm = { type: 'helm', version: '1.0', properties: { repository: 'r', chart: 'c', version: '1' } } as unknown as SoftwareDeploymentDefinition;
  const compose = { type: 'docker', version: '1.0', properties: { image: 'i', composeFile: 'services: {}' } } as unknown as SoftwareDeploymentDefinition;
  const image = { type: 'docker', version: '1.0', properties: { image: 'i' } } as unknown as SoftwareDeploymentDefinition;

  it('tells the artifact of each deployment', () => {
    expect(artifactTypeOf(helm)).toBe('HelmChart');
    expect(artifactTypeOf(compose)).toBe('DockerCompose');
    expect(artifactTypeOf(image)).toBe('DockerImage');
  });

  it('makes the deployment and artifact characteristics', () => {
    const chars = deploymentCharacteristics(helm);
    expect(chars.map(c => c.name)).toEqual(['deploymentDefinition', 'artifactType']);
    expect(chars[0].value).toBe(helm);
    expect(chars[1].value).toBe('HelmChart');
  });

  it('adds the configuration and the installed software schema to a software resource', () => {
    const extras = softwareResourceExtras(helm, { numUsersMax: 3 });
    expect(extras['@type']).toBe('SoftwareSpecification');
    expect(extras['numUsersMax']).toBe(3);
    expect(extras['targetResourceSchema']).toEqual({ '@type': 'InstalledSoftware', '@schemaLocation': '' });
  });

  it('sends no configuration when there is none', () => {
    expect(Object.keys(softwareResourceExtras(helm))).toEqual(['@type', '@baseType', 'resourceCharacteristic', 'targetResourceSchema']);
  });
});
