import { formatUzPhone } from '@qo/shared';
import { type Href, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useCookApplications, useOpenDisputes, useOpenReports } from '../../features/admin/api';
import { useAuth } from '../../features/auth/AuthProvider';
import { useAmIAdmin, useMyCook } from '../../features/cook/api';
import { env } from '../../lib/env';
import { currentLocale } from '../../lib/i18n';
import { publicImageUrl } from '../../lib/images';
import { Avatar } from '../../ui/Avatar';
import { Button } from '../../ui/Button';
import { ListItem } from '../../ui/ListItem';
import { colors, font, fonts, space } from '../../ui/theme';

/** "Admin panel" with how many things are waiting (applications + reports + problems). Admins only. */
function AdminRow() {
  const { t } = useTranslation();
  const waiting =
    (useCookApplications('pending').data?.length ?? 0) +
    (useOpenReports().data?.length ?? 0) +
    (useOpenDisputes().data?.length ?? 0);
  return (
    <ListItem
      icon="shield-outline"
      title={t('cook_entry.admin_panel')}
      badge={waiting > 0 ? String(waiting) : undefined}
      onPress={() => router.push('/admin' as Href)}
    />
  );
}

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { isSignedIn, userId, profile, phone, signOut } = useAuth();
  const myCook = useMyCook(userId);
  const isAdmin = useAmIAdmin(userId).data === true;

  const openLegal = (page: 'privacy' | 'terms') => {
    if (env.legalBaseUrl) void Linking.openURL(`${env.legalBaseUrl}/${page}?lang=${currentLocale()}`);
  };

  const confirmSignOut = () =>
    Alert.alert(t('profile.sign_out'), t('profile.sign_out_confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('profile.sign_out'), style: 'destructive', onPress: () => void signOut() },
    ]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {isSignedIn ? (
        <View style={styles.header}>
          <Avatar uri={publicImageUrl('avatars', profile?.avatar_path)} name={profile?.full_name ?? null} />
          <View style={styles.headerText}>
            <Text style={styles.name} accessibilityRole="header">
              {profile?.full_name}
            </Text>
            {phone ? <Text style={styles.phone}>{formatUzPhone(phone)}</Text> : null}
          </View>
        </View>
      ) : (
        <View style={styles.guest}>
          <Text style={styles.name} accessibilityRole="header">
            {t('auth.login_required_title')}
          </Text>
          <Text style={styles.phone}>{t('auth.login_required_body')}</Text>
          <Button title={t('auth.login')} onPress={() => router.push('/auth/phone')} />
        </View>
      )}

      {isSignedIn ? (
        <View style={styles.group}>
          {myCook.data ? (
            <ListItem
              icon="restaurant-outline"
              title={t('cook_entry.cook_panel')}
              subtitle={myCook.data.display_name}
              onPress={() => router.push('/cook' as Href)}
            />
          ) : (
            <ListItem
              icon="restaurant-outline"
              title={t('cook_entry.become_cook')}
              subtitle={t('cook_entry.become_cook_hint')}
              onPress={() => router.push('/cook' as Href)}
            />
          )}
          {isAdmin ? <AdminRow /> : null}
        </View>
      ) : null}

      <View style={styles.group}>
        {isSignedIn ? (
          <>
            <ListItem icon="create-outline" title={t('profile.edit')} onPress={() => router.push('/profile/edit')} />
            <ListItem icon="location-outline" title={t('profile.addresses')} onPress={() => router.push('/addresses')} />
          </>
        ) : null}
        <ListItem
          icon="language-outline"
          title={t('profile.language')}
          value={t(`language.${currentLocale()}`)}
          onPress={() => router.push('/settings/language')}
        />
      </View>

      {env.legalBaseUrl ? (
        <View style={styles.group}>
          <ListItem icon="shield-checkmark-outline" title={t('profile.privacy')} onPress={() => openLegal('privacy')} />
          <ListItem icon="document-text-outline" title={t('profile.terms')} onPress={() => openLegal('terms')} />
        </View>
      ) : null}

      {isSignedIn ? (
        <View style={styles.group}>
          <ListItem icon="log-out-outline" title={t('profile.sign_out')} onPress={confirmSignOut} />
          <ListItem
            icon="trash-outline"
            title={t('profile.delete_account')}
            destructive
            onPress={() => router.push('/settings/delete-account')}
          />
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingVertical: space.lg, gap: space.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.lg },
  headerText: { flex: 1, gap: space.xs },
  name: { fontSize: font.xl, fontFamily: fonts.bold, color: colors.text },
  phone: { fontFamily: fonts.regular, fontSize: font.md, color: colors.textMuted },
  guest: { paddingHorizontal: space.lg, gap: space.md },
  group: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
