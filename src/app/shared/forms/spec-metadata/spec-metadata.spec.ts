import { itemsToMetadata, metadataChanged, metadataOf, metadataToItems, metadataToSpecCharacteristics, otherCharacteristics, reservedOf, withMetadata } from './spec-metadata';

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

  it('writes the metadata as the characteristics of a product specification, with the same ids and values', () => {
    const [mirrored] = metadataToSpecCharacteristics([{ ...char('license', 'MIT'), description: 'How it is licensed', configurable: true }]);
    expect(mirrored).toEqual({
      id: 'license',
      name: 'license',
      description: 'How it is licensed',
      configurable: true,
      valueType: 'string',
      productSpecCharacteristicValue: [{ value: 'MIT' }],
    });
    expect(metadataToSpecCharacteristics(undefined)).toEqual([]);
  });

  it('is not configurable unless the metadata says so', () => {
    expect(metadataToSpecCharacteristics([char('license')])[0].configurable).toBeFalse();
  });

  it('keeps what was added to the product apart from its kind and the metadata', () => {
    const isReserved = (c: any) => c.name === 'marker';
    const product = [char('marker'), char('license'), char('own')];
    const others = otherCharacteristics(product, isReserved, [char('license')], [char('frequency')]);
    expect(others.map(c => c.name)).toEqual(['own']);
  });
});
