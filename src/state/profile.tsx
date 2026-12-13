import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import { deleteAllData, loadProfile, saveProfile } from '@/db/repository';
import type { Profile } from '@/domain/profile';

type ProfileState = {
  loading: boolean;
  profile: Profile | null;
  save: (profile: Profile) => Promise<void>;
  eraseEverything: () => Promise<void>;
  /** Reads the profile again, e.g. after restoring a backup. */
  reload: () => Promise<void>;
};

const ProfileContext = createContext<ProfileState | null>(null);

export function ProfileProvider({ children }: PropsWithChildren) {
  const db = useSQLiteContext();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);

  useEffect(() => {
    let active = true;
    loadProfile(db)
      .then((p) => active && setProfile(p))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [db]);

  const save = useCallback(
    async (next: Profile) => {
      await saveProfile(db, next, new Date());
      setProfile(next);
    },
    [db],
  );

  const eraseEverything = useCallback(async () => {
    await deleteAllData(db);
    setProfile(null);
  }, [db]);

  const reload = useCallback(async () => setProfile(await loadProfile(db)), [db]);

  const value = useMemo(
    () => ({ loading, profile, save, eraseEverything, reload }),
    [loading, profile, save, eraseEverything, reload],
  );
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileState {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside ProfileProvider');
  return ctx;
}
