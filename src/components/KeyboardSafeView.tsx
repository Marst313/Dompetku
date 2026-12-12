/**
 * Pembungkus yang menaikkan isinya di atas keyboard — dipakai semua form & bottom sheet.
 *
 * Kenapa `behavior="padding"` juga di Android: aplikasi Expo di Android selalu edge-to-edge, jadi jendela
 * TIDAK lagi di-resize saat keyboard muncul. Tanpa `behavior`, input di bagian bawah tertutup keyboard
 * (https://docs.expo.dev/guides/keyboard-handling/). Jangan set `softwareKeyboardLayoutMode: "pan"`
 * di app.json — isi akan terdorong dua kali.
 */
import type { PropsWithChildren } from 'react';
import { KeyboardAvoidingView, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

export function KeyboardSafeView({ style, children }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.root, style]}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
