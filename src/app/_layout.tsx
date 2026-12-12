import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Body, Title } from '@/components/ui';
import { DATABASE_NAME, initializeDatabase } from '@/db/schema';
import { AppLockProvider } from '@/state/app-lock';
import { ProfileProvider, useProfile } from '@/state/profile';
import { space, usePalette } from '@/theme';

export default function RootLayout() {
  const [dbError, setDbError] = useState<Error | null>(null);
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      {dbError ? (
        <DatabaseError />
      ) : (
        <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase} onError={setDbError}>
          <AppLockProvider>
            <ProfileProvider>
              <Routes />
            </ProfileProvider>
          </AppLockProvider>
        </SQLiteProvider>
      )}
    </SafeAreaProvider>
  );
}

function Routes() {
  const { loading, profile } = useProfile();
  const c = usePalette();
  if (loading) return null;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: c.background },
        headerTintColor: c.text,
        contentStyle: { backgroundColor: c.background },
        headerShadowVisible: false,
      }}>
      <Stack.Protected guard={profile !== null}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="registro" options={{ title: 'Registro' }} />
        <Stack.Screen name="plano" options={{ title: 'Meu plano' }} />
        <Stack.Screen name="lapso" options={{ title: '', headerBackVisible: false, gestureEnabled: false }} />
        <Stack.Screen name="configuracoes" options={{ title: 'Configurações' }} />
      </Stack.Protected>
      <Stack.Protected guard={profile === null}>
        <Stack.Screen name="boas-vindas" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

function DatabaseError() {
  const c = usePalette();
  return (
    <View style={[styles.error, { backgroundColor: c.background }]}>
      <Title>Não foi possível abrir seus dados</Title>
      <Body>Feche e abra o app de novo. Se continuar, reinstale o PASSO.</Body>
      <Body secondary>Se precisar conversar agora, o CVV atende pelo 188, a qualquer hora.</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, justifyContent: 'center', padding: space.lg, gap: space.md },
});
