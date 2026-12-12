import * as LocalAuthentication from 'expo-local-authentication';
import { useSQLiteContext } from 'expo-sqlite';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { Body, Button, Title } from '@/components/ui';
import { getSetting, setSetting } from '@/db/repository';
import { space, usePalette } from '@/theme';

const PROMPT = 'Desbloquear o PASSO';

type AppLockState = {
  enabled: boolean;
  /** Turns the lock on after confirming the person can unlock with the phone's own PIN, pattern or biometrics. */
  enable: () => Promise<{ ok: true } | { ok: false; reason: string }>;
  disable: () => Promise<void>;
};

const AppLockContext = createContext<AppLockState | null>(null);

export async function deviceCanLock(): Promise<boolean> {
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  return level !== LocalAuthentication.SecurityLevel.NONE;
}

async function authenticate(): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({ promptMessage: PROMPT, cancelLabel: 'Cancelar' });
  return result.success;
}

/** Hides the app behind the phone's own unlock when the patient turns the lock on. */
export function AppLockProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const [ready, setReady] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [locked, setLocked] = useState(false);
  const appState = useRef(AppState.currentState);

  const unlock = useCallback(async () => {
    if (await authenticate()) setLocked(false);
  }, []);

  useEffect(() => {
    getSetting(db, 'app_lock').then((value) => {
      const on = value === '1';
      setEnabled(on);
      setLocked(on);
      setReady(true);
      if (on) void unlock();
    });
  }, [db, unlock]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const wasAway = appState.current === 'background';
      appState.current = next;
      if (next === 'background' && enabled) setLocked(true);
      if (next === 'active' && wasAway && enabled) void unlock();
    });
    return () => sub.remove();
  }, [enabled, unlock]);

  const enable = useCallback(async (): Promise<{ ok: true } | { ok: false; reason: string }> => {
    if (!(await deviceCanLock())) {
      return { ok: false, reason: 'Crie uma senha, padrão ou digital no seu celular primeiro.' };
    }
    if (!(await authenticate())) return { ok: false, reason: 'O desbloqueio não foi confirmado.' };
    await setSetting(db, 'app_lock', '1');
    setEnabled(true);
    return { ok: true };
  }, [db]);

  const disable = useCallback(async () => {
    await setSetting(db, 'app_lock', '0');
    setEnabled(false);
  }, [db]);

  const value = useMemo(() => ({ enabled, enable, disable }), [enabled, enable, disable]);

  if (!ready) return null;
  return (
    <AppLockContext.Provider value={value}>
      {locked ? <LockScreen onUnlock={unlock} /> : children}
    </AppLockContext.Provider>
  );
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const c = usePalette();
  return (
    <View style={[styles.lock, { backgroundColor: c.background }]}>
      <Title>PASSO</Title>
      <Body secondary>O app está protegido.</Body>
      <Button label="Desbloquear" onPress={onUnlock} />
    </View>
  );
}

export function useAppLock(): AppLockState {
  const ctx = useContext(AppLockContext);
  if (!ctx) throw new Error('useAppLock must be used inside AppLockProvider');
  return ctx;
}

const styles = StyleSheet.create({
  lock: { flex: 1, justifyContent: 'center', padding: space.lg, gap: space.md },
});
