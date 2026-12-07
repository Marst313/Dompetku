import { applyKey } from '../Keypad';

jest.mock('@/components/Icon', () => ({ Icon: () => null }));
jest.mock('@/components/AppText', () => ({ AppText: () => null }));
jest.mock('@/theme/ThemeProvider', () => ({ useTheme: () => ({ colors: {} }) }));

describe('applyKey', () => {
  it('angka, 000, hapus', () => {
    expect(applyKey(0, '2')).toBe(2);
    expect(applyKey(22, '000')).toBe(22000);
    expect(applyKey(0, '000')).toBe(0);
    expect(applyKey(0, '0')).toBe(0);
    expect(applyKey(22000, 'back')).toBe(2200);
    expect(applyKey(5, 'back')).toBe(0);
  });
  it('maksimal 15 digit', () => {
    expect(applyKey(999_999_999_999_999, '9')).toBe(999_999_999_999_999);
  });
});
