import { itemsToMetadata, metadataChanged, metadataOf, metadataToItems, reservedOf, withMetadata } from './spec-metadata';

describe('spec metadata', () => {
  const reserved = ['datasetUrl', 'visibility'];
  const char = (name: string, value = 'x') => ({ id: name, name, valueType: 'string', characteristicValueSpecification: [{ value }] });
  const specCharacteristic = [char('datasetUrl'), char('license'), char('visibility'), char('frequency')];

  it('hides the characteristics the kind keeps and shows the others', () => {
    expect(metadataOf(specCharacteristic, reserved).map(c => c.name)).toEqual(['license', 'frequency']);
    expect(reservedOf(specCharacteristic, reserved).map(c => c.name)).toEqual(['datasetUrl', 'visibility']);
  });

  it('keeps the reserved characteristics when the metadata is written, and drops the old metadata', () => {
    const written = withMetadata(specCharacteristic, reserved, [char('origin')]);
    expect(written.map(c => c.name)).toEqual(['datasetUrl', 'visibility', 'origin']);
  });

  it('goes to the editor and back without changing', () => {
    const metadata = metadataOf(specCharacteristic, reserved).map(c => ({ ...c, description: '', configurable: false }));
    expect(itemsToMetadata(metadataToItems(metadata))).toEqual(metadata);
  });

  it('tells a change apart', () => {
    expect(metadataChanged([char('a')], [char('a')])).toBeFalse();
    expect(metadataChanged([char('a')], [])).toBeTrue();
  });
});
