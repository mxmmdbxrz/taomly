import Ionicons from '@expo/vector-icons/Ionicons';
import { formatTashkentClock } from '@qo/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '../../../features/auth/AuthProvider';
import { markRead, type Message, useBlockUser, useMessages, useReportMessage, useSendMessage } from '../../../features/chat/api';
import { useOrder } from '../../../features/orders/api';
import { handleError, tKey } from '../../../lib/errors';
import { EmptyState, ErrorState, LoadingState } from '../../../ui/StateViews';
import { colors, font, fonts, radius, space, touch } from '../../../ui/theme';

/** Chat between the buyer and the cook of one order. Live; text only. */
export default function OrderChatScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const order = useOrder(id);
  const messages = useMessages(id, userId);
  const send = useSendMessage(id, userId);
  const block = useBlockUser(userId);
  const report = useReportMessage(userId);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const list = useRef<FlatList<Message>>(null);
  const insets = useSafeAreaInsets();

  // Opening the chat (and every new message while it's open) marks messages read.
  const count = messages.data?.length ?? 0;
  useEffect(() => {
    if (count > 0) void markRead(id).catch(() => {});
  }, [id, count]);

  const o = order.data;
  const otherId = o ? (o.buyer_id === userId ? o.cook_id : o.buyer_id) : null;

  const onSend = async () => {
    const body = text.trim();
    if (!body) return;
    setError(null);
    try {
      await send.mutateAsync(body);
      setText('');
    } catch (e) {
      setError(handleError(e, 'chat_send'));
    }
  };

  const onBlock = () => {
    if (!otherId) return;
    Alert.alert(t('chat.block'), t('chat.block_confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('chat.block'),
        style: 'destructive',
        onPress: () =>
          block.mutate(otherId, {
            onSuccess: () => {
              Alert.alert('', t('chat.blocked'));
              router.back();
            },
            onError: (e) => Alert.alert('', tKey(t, handleError(e, 'chat_block'))),
          }),
      },
    ]);
  };

  const onReport = (m: Message) =>
    Alert.alert(t('chat.report'), t('chat.report_confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('chat.report'),
        style: 'destructive',
        onPress: () =>
          report.mutate(m.id, {
            onSuccess: () => Alert.alert('', t('chat.reported')),
            onError: (e) => Alert.alert('', tKey(t, handleError(e, 'chat_report'))),
          }),
      },
    ]);

  if (messages.isPending || order.isPending) return <LoadingState />;
  if (messages.isError) return <ErrorState error={messages.error} onRetry={() => void messages.refetch()} />;

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: o ? `${t('chat.title')} · #${o.code}` : t('chat.title'),
          headerRight: () =>
            otherId ? (
              <Pressable onPress={onBlock} accessibilityRole="button" accessibilityLabel={t('chat.block')} hitSlop={10}>
                <Ionicons name="ban-outline" size={22} color={colors.danger} />
              </Pressable>
            ) : null,
        }}
      />
      {/* Android draws edge-to-edge (the window doesn't shrink for the keyboard), so both
          platforms need 'padding'; the offset is the status bar + header above this view. */}
      <KeyboardAvoidingView
        style={styles.root}
        behavior="padding"
        keyboardVerticalOffset={insets.top + (Platform.OS === 'ios' ? 44 : 56)}
      >
        <FlatList
          ref={list}
          data={messages.data}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={<EmptyState title={t('chat.empty')} />}
          renderItem={({ item: m }) => {
            const mine = m.sender_id === userId;
            return (
              <Pressable
                onLongPress={mine ? undefined : () => onReport(m)}
                style={[styles.bubble, mine ? styles.mine : styles.theirs]}
                accessibilityHint={mine ? undefined : t('chat.report')}
                accessibilityActions={mine ? undefined : [{ name: 'report', label: t('chat.report') }]}
                onAccessibilityAction={mine ? undefined : () => onReport(m)}
              >
                <Text style={[styles.body, mine && styles.bodyMine]}>{m.body}</Text>
                <Text style={[styles.time, mine && styles.timeMine]}>
                  {formatTashkentClock(new Date(m.created_at))}
                  {mine && m.read_at ? '  ✓✓' : mine ? '  ✓' : ''}
                </Text>
              </Pressable>
            );
          }}
        />
        {error ? <Text style={styles.error}>{tKey(t, error)}</Text> : null}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder={t('chat.placeholder')}
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={1000}
            accessibilityLabel={t('chat.placeholder')}
          />
          <Pressable
            onPress={() => void onSend()}
            disabled={!text.trim() || send.isPending}
            style={[styles.send, (!text.trim() || send.isPending) && styles.sendDisabled]}
            accessibilityRole="button"
            accessibilityLabel={t('chat.send')}
          >
            <Ionicons name="send" size={20} color={colors.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  list: { padding: space.lg, gap: space.sm, flexGrow: 1 },
  bubble: { maxWidth: '80%', borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm, gap: 2 },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.surface, borderBottomLeftRadius: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  body: { fontFamily: fonts.regular, fontSize: font.md, color: colors.text, lineHeight: 21 },
  bodyMine: { color: colors.white },
  time: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted, alignSelf: 'flex-end' },
  timeMine: { color: colors.primarySoft },
  error: { fontFamily: fonts.regular, color: colors.danger, fontSize: font.sm, paddingHorizontal: space.lg },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    padding: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    fontFamily: fonts.regular, flex: 1,
    minHeight: touch.min,
    maxHeight: 120,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: font.md,
    color: colors.text,
  },
  send: { width: touch.min, height: touch.min, borderRadius: touch.min / 2, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.4 },
});
