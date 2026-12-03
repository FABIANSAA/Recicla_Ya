import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NativeWindStyleSheet } from 'nativewind';
import { AuthProvider } from './context/AuthContext';
import RootNavigator from './navigation/RootNavigator';

// Sin esto, la versión web ignora las clases de Tailwind
NativeWindStyleSheet.setOutput({ default: 'native' });

export default function App() {
  return (
    <AuthProvider>
      <StatusBar style="auto" />
      <RootNavigator />
    </AuthProvider>
  );
}
