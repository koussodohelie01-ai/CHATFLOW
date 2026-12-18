import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { CallProvider } from '@/components/calls';
import { AuthProvider } from '@/context/auth';

export default function RootLayout() {
  return (
    <AuthProvider>
      <CallProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: '#080B18' },
          }}
        />
      </CallProvider>
    </AuthProvider>
  );
}
