import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState } from 'react';

import { db } from './client';
import migrations from './migrations/migrations';

type State = { ready: boolean; error: Error | null };

/**
 * Jalankan migrasi. Data awal dibuat lewat layar Onboarding (§6.3).
 * Database tidak pernah dihapus bila gagal — error ditampilkan ke pengguna.
 */
export function useDatabaseSetup(): State {
  const [state, setState] = useState<State>({ ready: false, error: null });
  useEffect(() => {
    let alive = true;
    migrate(db, migrations).then(
        () => alive && setState({ ready: true, error: null }),
        (e: unknown) => alive && setState({ ready: false, error: e instanceof Error ? e : new Error(String(e)) }),
      );
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
