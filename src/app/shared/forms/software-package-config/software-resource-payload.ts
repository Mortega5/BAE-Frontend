import { deploymentProfile } from 'src/app/models/deployment-profiles';
import { SoftwareDeploymentDefinition } from 'src/app/models/software.model';
import { environment } from 'src/environments/environment';

/** The kind of artifact a deployment definition describes, which the proxy keeps next to it. */
export function artifactTypeOf(deployment: SoftwareDeploymentDefinition): string | undefined {
  return deploymentProfile(deployment)?.artifactType(deployment);
}

/** The "Package Deployment" characteristics of a software resource specification: the deployment definition, its artifact type and
 * the environment it needs. They go under `resourceCharacteristic` (not the spec's own `resourceSpecCharacteristic`): the proxy moves
 * them onto the software support package resource it makes together with the specification. */
export function deploymentCharacteristics(deployment: SoftwareDeploymentDefinition): any[] {
  const chars: any[] = [
    {
      name: 'deploymentDefinition',
      valueType: 'DeploymentDefinition',
      value: deployment,
      '@schemaLocation': environment.DEPLOYMENT_SCHEMA_LOCATION,
    },
  ];
  const profile = deploymentProfile(deployment);
  if (profile) {
    chars.push(
      { name: 'artifactType', valueType: 'string', value: profile.artifactType(deployment) },
      { name: 'requiredEnvironmentType', valueType: 'string', value: profile.requiredEnvironmentType },
    );
  }
  return chars;
}

/** What the resource specification of a software takes besides the name and description: its package deployment, the
 * configuration form's value (as the resource form sends it) and the schema of the installed software it is deployed as. */
export function softwareResourceExtras(deployment: SoftwareDeploymentDefinition, configuration: Record<string, any> = {}): Record<string, any> {
  return {
    '@type': 'SoftwareSpecification',
    '@baseType': 'ResourceSpecification',
    resourceCharacteristic: deploymentCharacteristics(deployment),
    ...configuration,
    targetResourceSchema: { '@type': 'InstalledSoftware', '@schemaLocation': '' },
  };
}
