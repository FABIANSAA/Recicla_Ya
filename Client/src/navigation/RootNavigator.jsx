import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text } from 'react-native';

import { useAuth } from '../context/AuthContext';
import { WelcomeScreen, LoginScreen, RegisterScreen } from '../screens/auth/AuthScreens';
import {
  CitizenHomeScreen,
  CreatePickupWizard,
  MyPickupsScreen,
  PickupDetailScreen,
  PointDetailScreen,
  RecyclingPointsScreen,
} from '../screens/citizen/CitizenScreens';
import { ManagerConsoleScreen } from '../screens/manager/ManagerScreens';
import { AdminDashboardScreen } from '../screens/admin/AdminScreens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const ICONOS = { Inicio: '⌂', Panel: '⌂', Solicitudes: '☰', Puntos: '◎' };

const PANEL_POR_ROL = {
  gestor: ManagerConsoleScreen,
  administrador: AdminDashboardScreen,
};

function MainTabs() {
  const { user } = useAuth();
  const Panel = PANEL_POR_ROL[user?.rol];

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: '#1E7E48',
        tabBarInactiveTintColor: '#64748B',
        tabBarIcon: ({ color }) => (
          <Text style={{ color, fontSize: 16, fontWeight: '700' }}>{ICONOS[route.name]}</Text>
        ),
      })}
    >
      {Panel ? (
        <Tab.Screen name="Panel" component={Panel} />
      ) : (
        <Tab.Screen name="Inicio" component={CitizenHomeScreen} />
      )}
      <Tab.Screen name="Solicitudes" component={MyPickupsScreen} />
      <Tab.Screen name="Puntos" component={RecyclingPointsScreen} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const { user } = useAuth();

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="CreatePickup" component={CreatePickupWizard} />
            <Stack.Screen name="PointDetail" component={PointDetailScreen} />
            <Stack.Screen name="PickupDetail" component={PickupDetailScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
