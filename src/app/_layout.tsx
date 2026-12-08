import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { DatabaseError } from '@/components/DatabaseError';
import { SnackbarProvider } from '@/components/Snackbar';
import { useDatabaseSetup } from '@/db/useDatabaseSetup';
import { OnboardingProvider, useOnboarding } from '@/features/onboarding/OnboardingContext';
import { appFonts } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(appFonts);
  const { ready: dbReady, error: dbError } = useDatabaseSetup();

  const ready = (fontsLoaded || !!fontError) && (dbReady || !!dbError);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider>
        {dbError ? (
          <DatabaseError error={dbError} />
        ) : (
          <OnboardingProvider>
            <SnackbarProvider>
              <RootStack />
            </SnackbarProvider>
          </OnboardingProvider>
        )}
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function RootStack() {
  const { scheme, colors } = useTheme();
  const { onboarded } = useOnboarding();
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvas } }}>
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="transaksi/baru" />
          <Stack.Screen name="transaksi/[id]" />
          <Stack.Screen name="catat-cepat/atur" />
          <Stack.Screen name="kategori/kelola" />
          <Stack.Screen name="kategori/ubah" />
          <Stack.Screen name="kategori/[id]" />
          <Stack.Screen name="aset/[id]" />
          <Stack.Screen name="aset/ubah" />
          <Stack.Screen name="emas/transaksi" />
          <Stack.Screen name="pengaturan" />
        </Stack.Protected>
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Screen name="ekspor-impor" />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
