import {
  normalizePolicyInput,
  resolveDeliveryCharge,
  resolveReturnPolicy,
} from '../productPolicies';
import { normalizeSubCategories, readSubCategories, addSubCategoryFilter } from '../serviceSubCategories';

describe('resolveReturnPolicy', () => {
  it('uses structured fields first', () => {
    expect(resolveReturnPolicy({ returnable: false, returnPolicy: '7 day return' })).toEqual({ returnable: false });
    expect(resolveReturnPolicy({ returnable: true, returnDays: 10 })).toEqual({ returnable: true, returnDays: 10 });
  });

  it('falls back to the free-text policy for older products', () => {
    expect(resolveReturnPolicy({})).toEqual({ returnable: false });
    expect(resolveReturnPolicy({ returnPolicy: 'No returns on electrical parts' })).toEqual({ returnable: false });
    expect(resolveReturnPolicy({ returnPolicy: 'Non-returnable' })).toEqual({ returnable: false });
    expect(resolveReturnPolicy({ returnPolicy: '7-day return on unused items' })).toEqual({
      returnable: true,
      returnDays: 7,
    });
    expect(resolveReturnPolicy({ returnPolicy: 'Exchange if damaged' })).toEqual({
      returnable: true,
      returnDays: undefined,
    });
  });
});

describe('resolveDeliveryCharge', () => {
  it('handles free, paid and unset', () => {
    expect(resolveDeliveryCharge({ deliveryChargeType: 'free', deliveryCharge: 50 })).toEqual({ configured: true, charge: 0 });
    expect(resolveDeliveryCharge({ deliveryChargeType: 'paid', deliveryCharge: 49 })).toEqual({ configured: true, charge: 49 });
    expect(resolveDeliveryCharge({})).toEqual({ configured: false, charge: 0 });
  });
});

describe('normalizePolicyInput', () => {
  it('only returns keys that were sent', () => {
    expect(normalizePolicyInput({})).toEqual({});
  });

  it('requires valid return days when returnable', () => {
    expect(normalizePolicyInput({ returnable: true, returnDays: 7 })).toEqual({ returnable: true, returnDays: 7 });
    expect(() => normalizePolicyInput({ returnable: true })).toThrow();
    expect(() => normalizePolicyInput({ returnable: true, returnDays: 0 })).toThrow();
    expect(normalizePolicyInput({ returnable: false, returnDays: 7 })).toEqual({
      returnable: false,
      returnDays: undefined,
    });
  });

  it('requires a positive charge when delivery is paid', () => {
    expect(normalizePolicyInput({ deliveryChargeType: 'free', deliveryCharge: 99 })).toEqual({
      deliveryChargeType: 'free',
      deliveryCharge: 0,
    });
    expect(normalizePolicyInput({ deliveryChargeType: 'paid', deliveryCharge: 40 })).toEqual({
      deliveryChargeType: 'paid',
      deliveryCharge: 40,
    });
    expect(() => normalizePolicyInput({ deliveryChargeType: 'paid', deliveryCharge: 0 })).toThrow();
  });
});

describe('service subcategories', () => {
  it('normalises lists and falls back to the single value', () => {
    expect(normalizeSubCategories([' exterior_wash ', 'interior_wash', 'exterior_wash', ''])).toEqual([
      'exterior_wash',
      'interior_wash',
    ]);
    expect(normalizeSubCategories(undefined, 'interior_wash')).toEqual(['interior_wash']);
    expect(normalizeSubCategories([], 'interior_wash')).toEqual([]);
  });

  it('reads old and new documents', () => {
    expect(readSubCategories({ serviceSubCategory: 'polish_wax' })).toEqual(['polish_wax']);
    expect(readSubCategories({ serviceSubCategories: ['a', 'b'], serviceSubCategory: 'a' })).toEqual(['a', 'b']);
  });

  it('adds a filter without overwriting an existing $or', () => {
    const filter: Record<string, any> = { $or: [{ name: 'x' }] };
    addSubCategoryFilter(filter, 'exterior_wash');
    expect(filter.$or).toEqual([{ name: 'x' }]);
    expect(filter.$and).toHaveLength(1);
  });
});
