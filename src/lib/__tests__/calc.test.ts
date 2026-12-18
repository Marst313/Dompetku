import { evaluate, formatExpression, hasOperator, pressKey, type CalcKey } from '@/lib/calc';

/** Tekan tombol berurutan mulai dari ekspresi kosong. */
const type = (...keys: CalcKey[]) => keys.reduce(pressKey, '');

describe('pressKey', () => {
  it('menyusun angka dan operator', () => {
    expect(type('3', '5', '000', '+', '1', '2', '5', '0', '0')).toBe('35000+12500');
  });

  it('tidak menerima operator di awal', () => {
    expect(type('+', '-', '5')).toBe('5');
  });

  it('mengganti operator yang ditekan berturut-turut', () => {
    expect(type('5', '+', '*', '2')).toBe('5*2');
  });

  it('nol di depan diganti angka berikutnya, 000 butuh angka bukan nol', () => {
    expect(type('0', '7')).toBe('7');
    expect(type('0', '000')).toBe('0');
    expect(type('000')).toBe('');
    expect(type('5', '+', '000')).toBe('5+');
  });

  it('menghapus satu karakter dan menghapus semua', () => {
    expect(type('1', '2', '+', 'back')).toBe('12');
    expect(type('1', '2', '+', '3', 'clear')).toBe('');
  });

  it('membatasi digit per angka sampai 15', () => {
    const keys = Array.from({ length: 20 }, () => '9' as const);
    expect(type(...keys)).toHaveLength(15);
  });

  it('= mengganti ekspresi dengan hasilnya', () => {
    expect(type('2', '0', '000', '+', '5', '000', '=')).toBe('25000');
    expect(type('5', '-', '5', '=')).toBe('');
  });

  it('= tidak mengubah ekspresi yang tidak valid atau negatif', () => {
    expect(type('5', '/', '0', '=')).toBe('5/0');
    expect(type('5', '-', '9', '=')).toBe('5-9');
  });
});

describe('evaluate', () => {
  it('× dan ÷ dihitung lebih dulu', () => {
    expect(evaluate('10000+2000*3')).toBe(16000);
    expect(evaluate('90000/3-5000')).toBe(25000);
  });

  it('membulatkan hasil bagi ke Rupiah terdekat', () => {
    expect(evaluate('100000/3')).toBe(33333);
    expect(evaluate('20/3')).toBe(7);
  });

  it('mengabaikan operator di ujung', () => {
    expect(evaluate('35000+')).toBe(35000);
  });

  it('kosong → 0, dibagi nol atau terlalu besar → null, boleh negatif', () => {
    expect(evaluate('')).toBe(0);
    expect(evaluate('5/0')).toBeNull();
    expect(evaluate('999999999999999*10')).toBeNull();
    expect(evaluate('5000-8000')).toBe(-3000);
  });
});

describe('format', () => {
  it('memformat ekspresi dengan pemisah ribuan dan simbol operator', () => {
    expect(formatExpression('35000+12500*2-1/4')).toBe('35.000 + 12.500 × 2 − 1 ÷ 4');
    expect(formatExpression('35000+')).toBe('35.000 +');
  });

  it('hasOperator hanya true bila ada operator di antara angka', () => {
    expect(hasOperator('35000')).toBe(false);
    expect(hasOperator('35000+')).toBe(false);
    expect(hasOperator('35000+1')).toBe(true);
  });
});
