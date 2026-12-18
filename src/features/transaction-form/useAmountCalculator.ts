/**
 * State kalkulator nominal: ekspresi yang diketik di keypad + apakah keypad terbuka.
 * Setiap tombol langsung memperbarui nominal form dengan hasil hitungan (0 bila belum valid),
 * jadi "Simpan" selalu memakai hasil terbaru tanpa harus menekan "=".
 * Tombol kembali Android menutup keypad lebih dulu, seperti keyboard.
 */
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { evaluate, pressKey, type CalcKey } from '@/lib/calc';

export function useAmountCalculator(amount: number, setAmount: (value: number) => void, initiallyOpen: boolean) {
  const [expr, setExpr] = useState(() => (amount > 0 ? String(amount) : ''));
  const [open, setOpen] = useState(initiallyOpen);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [open]);

  const press = (key: CalcKey) => {
    const next = pressKey(expr, key);
    setExpr(next);
    const value = evaluate(next);
    setAmount(value !== null && value > 0 ? value : 0);
  };

  return {
    expr,
    result: evaluate(expr),
    open,
    show: () => setOpen(true),
    hide: () => setOpen(false),
    press,
  };
}
