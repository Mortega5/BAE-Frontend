import type { Characteristic, ResourceStatusType, SoftwareResource, SoftwareSpecification, SoftwareSupportPackage, SoftwareSupportPackageRef, SoftwareSupportPackageSpecification } from 'src/app/models/tmf/software-catalog';
export type { ResourceStatusType, SoftwareResource, SoftwareSpecification, SoftwareSupportPackage, SoftwareSupportPackageRef, SoftwareSupportPackageSpecification };

export type SoftwareCharacteristic = Characteristic;

export interface HelmDeploymentProperties {
  repository: string;
  chart: string;
  version: string;
  /** Provider defaults — applied below everything the consumer sets, so the consumer can override them. */
  values?: string | string[];
  /** Provider locks — applied last; an order that sets one of these keys is rejected. */
  enforcedValues?: string | string[];
}

export interface DockerDeploymentProperties {
  image: string;
  tag?: string;
  composeFile?: string;
  envFile?: string;
}

export interface HelmDeploymentDefinition {
  type: 'helm';
  version: string;
  properties: HelmDeploymentProperties;
}

export interface DockerDeploymentDefinition {
  type: 'docker';
  version: string;
  properties: DockerDeploymentProperties;
}

export type SoftwareDeploymentDefinition = HelmDeploymentDefinition | DockerDeploymentDefinition;

export const RESOURCE_STATUS_TYPES: ResourceStatusType[] = ['standby', 'alarm', 'available', 'reserved', 'unknown', 'suspended'];
