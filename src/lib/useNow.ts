import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/**
 * Waktu "sekarang" yang stabil selama render, diperbarui setiap kali layar kembali fokus
 * (mis. setelah lewat tengah malam / ganti bulan). Render tetap murni (aturan React Compiler).
 */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
    }, []),
  );
  return now;
}
