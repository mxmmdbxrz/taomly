import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { colors, fonts, space } from '../../../ui/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];
const icon = (name: IconName) =>
  function TabIcon({ focused, size }: { focused: boolean; size: number }) {
    return <Ionicons name={name} size={size} color={focused ? colors.primary : colors.textMuted} />;
  };

/** Cook dashboard. The ✕ in the header goes back to the buyer side of the app. */
export default function CookTabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 12, fontFamily: fonts.medium },
        tabBarStyle: { backgroundColor: colors.surface, borderTopWidth: 0, elevation: 12, shadowOpacity: 0.06, shadowRadius: 12 },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.semibold },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.bg },
        headerLeft: () => (
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            hitSlop={12}
            style={{ paddingHorizontal: space.lg }}
          >
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t('inbox.title'), tabBarLabel: t('cook_tabs.inbox'), tabBarIcon: icon('receipt-outline') }}
      />
      <Tabs.Screen
        name="menu"
        options={{ title: t('menu.title'), tabBarLabel: t('cook_tabs.menu'), tabBarIcon: icon('restaurant-outline') }}
      />
      <Tabs.Screen
        name="schedule"
        options={{ title: t('schedule.title'), tabBarLabel: t('cook_tabs.schedule'), tabBarIcon: icon('calendar-outline') }}
      />
      <Tabs.Screen
        name="earnings"
        options={{ title: t('earnings.title'), tabBarLabel: t('cook_tabs.earnings'), tabBarIcon: icon('wallet-outline') }}
      />
      <Tabs.Screen
        name="shop"
        options={{ title: t('shop.title'), tabBarLabel: t('cook_tabs.shop'), tabBarIcon: icon('storefront-outline') }}
      />
    </Tabs>
  );
}
