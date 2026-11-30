import { normalizeProductSpec } from '../productSpecValidation';
import { adjustStock, assertSizeChosen, availableStock } from '../productStock';

const helmetInput = {
  attributes: {
    helmetType: 'Full Face',
    certifications: ['ISI/BIS', 'ECE 22.06'],
    bisNumber: 'CM/L-1234567',
    shellMaterial: 'ABS',
    unknownField: 'dropped',
  },
  sizeStock: [
    { size: 'L', stock: 2 },
    { size: 'M', stock: 3 },
  ],
  colors: ['Black', 'Black', 'Red'],
};

describe('normalizeProductSpec', () => {
  it('keeps known helmet fields, sorts sizes, totals stock', () => {
    const spec = normalizeProductSpec('helmet', helmetInput);
    expect(spec.attributes).toEqual({
      helmetType: 'Full Face',
      certifications: ['ISI/BIS', 'ECE 22.06'],
      bisNumber: 'CM/L-1234567',
      shellMaterial: 'ABS',
    });
    expect(spec.sizeStock).toEqual([
      { size: 'M', stock: 3 },
      { size: 'L', stock: 2 },
    ]);
    expect(spec.totalStock).toBe(5);
    expect(spec.colors).toEqual(['Black', 'Red']);
  });

  it('requires ISI/BIS for helmets', () => {
    expect(() =>
      normalizeProductSpec('helmet', {
        ...helmetInput,
        attributes: { ...helmetInput.attributes, certifications: ['DOT'] },
      }),
    ).toThrow(/ISI\/BIS/);
  });

  it('rejects unknown options, missing required fields and bad sizes', () => {
    expect(() =>
      normalizeProductSpec('helmet', { ...helmetInput, attributes: { ...helmetInput.attributes, helmetType: 'Cap' } }),
    ).toThrow();
    expect(() => normalizeProductSpec('helmet', { ...helmetInput, attributes: {} })).toThrow(/required/);
    expect(() => normalizeProductSpec('helmet', { ...helmetInput, sizeStock: [{ size: 'UK 9', stock: 1 }] })).toThrow();
    expect(() => normalizeProductSpec('helmet', { ...helmetInput, sizeStock: [] })).toThrow(/size/);
  });

  it('needs a gear type for riding gear and uses that type’s sizes', () => {
    expect(() => normalizeProductSpec('riding_gear', { sizeStock: [{ size: 'M', stock: 1 }] })).toThrow(/type/);
    const boots = normalizeProductSpec('riding_gear', {
      gearType: 'boots',
      attributes: { ceLevel: 'CE Level 2', features: ['Waterproof'] },
      sizeStock: [{ size: 'UK 9', stock: 4 }],
    });
    expect(boots.gearType).toBe('boots');
    expect(boots.totalStock).toBe(4);
  });

  it('leaves other products without structured details', () => {
    expect(normalizeProductSpec(undefined, helmetInput)).toEqual({ productKind: undefined });
  });
});

describe('productStock', () => {
  const sized = () => ({
    name: 'Helmet',
    stock: 5,
    status: 'active',
    sizeStock: [
      { size: 'M', stock: 3 },
      { size: 'L', stock: 2 },
    ],
  });

  it('tracks stock per size and keeps the total in step', () => {
    const p = sized();
    expect(availableStock(p, 'L')).toBe(2);
    adjustStock(p, -2, 'L');
    expect(p.sizeStock[1].stock).toBe(0);
    expect(p.stock).toBe(3);
    adjustStock(p, -3, 'M');
    expect(p.stock).toBe(0);
    expect(p.status).toBe('out_of_stock');
    adjustStock(p, 1, 'M');
    expect(p.status).toBe('active');
  });

  it('requires a valid size for sized products only', () => {
    expect(() => assertSizeChosen(sized())).toThrow(/size/);
    expect(() => assertSizeChosen(sized(), 'XXL')).toThrow();
    expect(() => assertSizeChosen({ name: 'Oil', stock: 4 })).not.toThrow();
  });
});
