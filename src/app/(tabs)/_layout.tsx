import { Tabs } from 'expo-router/tabs';

import { BottomNav } from '@/components/BottomNav';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <BottomNav {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="statistik" />
      <Tabs.Screen name="riwayat" />
      <Tabs.Screen name="aset" />
      {/*
        06 Kategori: dibuka dari Statistik, bottom nav tetap tampil (Statistik aktif).
        Tidak memakai `href: null` — di Expo Router kini itu menyembunyikan route (navigasi dialihkan);
        BottomNav kustom memang hanya menggambar 4 tab di atas.
      */}
      <Tabs.Screen name="kategori" />
    </Tabs>
  );
}
