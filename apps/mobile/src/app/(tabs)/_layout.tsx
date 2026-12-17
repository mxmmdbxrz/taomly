import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';

import { colors, fonts } from '../../ui/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
/** Outline icon normally, filled when the tab is open. */
const icon = (name: IconName, active: IconName) =>
  function TabIcon({ focused, size }: { focused: boolean; size: number }) {
    return <Ionicons name={focused ? active : name} size={size} color={focused ? colors.primary : colors.textMuted} />;
  };

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors.surface, borderTopWidth: 0, elevation: 12, shadowOpacity: 0.06, shadowRadius: 12 },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.semibold },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ headerShown: false, tabBarLabel: t('tabs.home'), tabBarIcon: icon('home-outline', 'home') }}
      />
      <Tabs.Screen
        name="map"
        options={{ title: t('tabs.map'), tabBarLabel: t('tabs.map'), tabBarIcon: icon('map-outline', 'map') }}
      />
      <Tabs.Screen
        name="orders"
        options={{ title: t('orders.title'), tabBarLabel: t('tabs.orders'), tabBarIcon: icon('receipt-outline', 'receipt') }}
      />
      <Tabs.Screen
        name="favorites"
        options={{ title: t('favorites.title'), tabBarLabel: t('tabs.favorites'), tabBarIcon: icon('heart-outline', 'heart') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: t('profile.title'), tabBarLabel: t('tabs.profile'), tabBarIcon: icon('person-outline', 'person') }}
      />
    </Tabs>
  );
}
