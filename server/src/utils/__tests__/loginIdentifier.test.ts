import { parseLoginIdentifier } from '../loginIdentifier';

describe('parseLoginIdentifier', () => {
  it('reads emails', () => {
    expect(parseLoginIdentifier(' Rider@Example.com ')).toEqual({ type: 'email', value: 'rider@example.com' });
    expect(parseLoginIdentifier('not-an-email@')).toBeNull();
  });

  it('reads Indian mobile numbers in common formats', () => {
    for (const raw of ['9876543210', '+91 98765 43210', '919876543210', '09876543210', '98765-43210']) {
      expect(parseLoginIdentifier(raw)).toEqual({ type: 'phone', value: '9876543210' });
    }
  });

  it('rejects anything else', () => {
    expect(parseLoginIdentifier('12345')).toBeNull();
    expect(parseLoginIdentifier('rider')).toBeNull();
    expect(parseLoginIdentifier('')).toBeNull();
    expect(parseLoginIdentifier(undefined)).toBeNull();
  });
});
