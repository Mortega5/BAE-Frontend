import { CORE_SCHEMA, dump, load, mergeTag } from 'js-yaml';

/**
 * The YAML schema of the app: the YAML 1.2 core schema plus merge keys (`<<: *anchor`). js-yaml 5 does not expand them by default, and
 * the Helm values a seller pastes use anchors, so without it a `<<` key would be kept as a literal key and change what is deployed.
 * Every place that reads YAML goes through `loadYaml`, so the editor, the validators and the forms agree on what is valid.
 */
const SCHEMA = CORE_SCHEMA.withTags(mergeTag);

/** Parses a YAML text. Throws a `YAMLException` (with `reason` and `mark`) when it is not valid. */
export function loadYaml(text: string): unknown {
  return load(text, { schema: SCHEMA });
}

/** Serialises a value to YAML. */
export function dumpYaml(value: unknown): string {
  return dump(value);
}
