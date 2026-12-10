import type { Characteristic } from 'src/app/models/tmf/software-catalog';
import { SoftwareDeploymentDefinition } from 'src/app/models/software.model';
import { environment } from 'src/environments/environment';

/** The kind of artifact a deployment definition describes, which the proxy keeps next to it. */
export function artifactTypeOf(deployment: SoftwareDeploymentDefinition): string | undefined {
  switch (deployment.type) {
    case 'helm':
      return 'HelmChart';
    case 'docker':
      return deployment.properties?.composeFile ? 'DockerCompose' : 'DockerImage';
  }
}

/** The "Package Deployment" characteristics of a software resource specification: the deployment definition and its artifact type.
 * They go under `resourceCharacteristic` (not the spec's own `resourceSpecCharacteristic`): the proxy moves them onto the software
 * support package resource it makes together with the specification. */
export function deploymentCharacteristics(deployment: SoftwareDeploymentDefinition): Characteristic[] {
  return [
    {
      name: 'deploymentDefinition',
      valueType: 'deployment',
      value: deployment,
      '@schemaLocation': environment.DEPLOYMENT_SCHEMA_LOCATION,
    },
    { name: 'artifactType', valueType: 'string', value: artifactTypeOf(deployment) },
  ];
}

/** What the resource specification of a software takes besides the name and description: its package deployment, the
 * configuration form's value (as the resource form sends it) and the schema of the installed software it is deployed as. */
export function softwareResourceExtras(deployment: SoftwareDeploymentDefinition, configuration: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    '@type': 'SoftwareSpecification',
    '@baseType': 'ResourceSpecification',
    resourceCharacteristic: deploymentCharacteristics(deployment),
    ...configuration,
    targetResourceSchema: { '@type': 'InstalledSoftware', '@schemaLocation': '' },
  };
}
