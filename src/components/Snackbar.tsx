/**
 * Snackbar (tidak ada di Figma) — permukaan terbalik (latar teks-utama, teks kanvas),
 * aksi berwarna hijau kontras. Muncul di atas Bottom Nav; hilang otomatis (default 5 detik, §9).
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { AppText } from '@/components/AppText';
import { NAV_PAD_BOTTOM } from '@/components/BottomNav';
import { safely } from '@/lib/safely';
import { useBottomPadding } from '@/theme/insets';
import { useTheme } from '@/theme/ThemeProvider';
import { palette } from '@/theme/tokens';

type SnackOptions = { message: string; actionLabel?: string; onAction?: () => void; duration?: number };
type Snack = SnackOptions & { id: number };

const SnackbarContext = createContext<(o: SnackOptions) => void>(() => {});

/** Bottom Nav tanpa padding bawah (garis 1 + pad atas 8 + item 56) dan jarak 12 di atasnya. */
const NAV_BODY = 65;
const GAP_ABOVE_NAV = 12;

export function SnackbarProvider({ children }: PropsWithChildren) {
  const { colors, scheme } = useTheme();
  // Ikut padding bawah Bottom Nav (desain 19), jadi tetap 12 di atas nav di iOS (96) maupun Android.
  const bottom = NAV_BODY + useBottomPadding(NAV_PAD_BOTTOM) + GAP_ABOVE_NAV;
  const [snack, setSnack] = useState<Snack | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  const show = useCallback((o: SnackOptions) => {
    if (timer.current) clearTimeout(timer.current);
    const next = { ...o, id: ++seq.current };
    setSnack(next);
    AccessibilityInfo.announceForAccessibility(o.message);
    timer.current = setTimeout(() => setSnack((s) => (s?.id === next.id ? null : s)), o.duration ?? 5000);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const actionColor = scheme === 'light' ? colors.hero : palette.light.primary;

  return (
    <SnackbarContext.Provider value={show}>
      {children}
      {snack && (
        <View pointerEvents="box-none" style={[styles.host, { bottom }]}>
          <Animated.View
            key={snack.id}
            entering={FadeInDown.duration(180)}
            exiting={FadeOutDown.duration(150)}
            accessibilityLiveRegion="polite"
            style={[styles.bar, { backgroundColor: colors.textPrimary }]}>
            <AppText variant="labelRegular" style={[styles.message, { color: colors.canvas }]} numberOfLines={2}>
              {snack.message}
            </AppText>
            {snack.actionLabel && (
              <Pressable
                onPress={() => {
                  const action = snack.onAction;
                  setSnack(null);
                  // Urungkan bisa gagal (mis. data sudah berubah) → beri tahu, jangan crash.
                  if (action) safely(action, () => show({ message: 'Belum bisa diurungkan. Coba sekali lagi.' }));
                }}
                accessibilityRole="button"
                hitSlop={8}
                style={styles.action}>
                <AppText variant="labelMedium" style={{ color: actionColor }}>
                  {snack.actionLabel}
                </AppText>
              </Pressable>
            )}
          </Animated.View>
        </View>
      )}
    </SnackbarContext.Provider>
  );
}

export const useSnackbar = () => useContext(SnackbarContext);

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 20, right: 20 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 8,
    borderRadius: 12,
    boxShadow: '0px 6px 20px 0px rgba(0, 0, 0, 0.18)',
  },
  message: { flex: 1 },
  action: { paddingHorizontal: 8, minHeight: 44, justifyContent: 'center' },
});
