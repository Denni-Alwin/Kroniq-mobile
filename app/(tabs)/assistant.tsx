import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '@/components/AppIcon';
import { Colors } from '@/constants';
import { useAuth } from '@/context/AuthContext';
import { chatStream } from '@/lib/api';
import ChatBubble, { ChatMessage } from '@/components/ChatBubble';
import { playPopSound } from '@/lib/sound';

const WELCOME_MESSAGE: ChatMessage = {
  role: 'assistant',
  content: '',
  streaming: true,
};

const WELCOME_TEXT =
  "Hello! I'm Kroniq, your AI business memory assistant. How can I help you today?";

let msgIdCounter = 0;
function nextId() {
  return String(++msgIdCounter);
}

interface MessageWithId extends ChatMessage {
  id: string;
}

export default function AssistantScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList>(null);
  const isStreamingRef = useRef(false);
  const shouldFollowRef = useRef(true); // false when user scrolls up manually

  const [messages, setMessages] = useState<MessageWithId[]>([]);
  const [inputText, setInputText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState('');

  // Animate welcome message typewriter on mount
  useEffect(() => {
    const welcomeId = nextId();
    setMessages([{ ...WELCOME_MESSAGE, id: welcomeId }]);
    let i = 0;
    const interval = setInterval(() => {
      i++;
      const chunk = WELCOME_TEXT.slice(0, i);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === welcomeId
            ? { ...m, content: chunk, streaming: i < WELCOME_TEXT.length }
            : m
        )
      );
      if (i >= WELCOME_TEXT.length) clearInterval(interval);
    }, 18);
    return () => clearInterval(interval);
  }, []);

  // Called by FlatList onContentSizeChange — fires on every chunk render
  const onContentSizeChange = useCallback(() => {
    if (shouldFollowRef.current) {
      flatListRef.current?.scrollToEnd({ animated: false });
    }
  }, []);

  // Smooth scroll for explicit user actions (send button, initial load)
  const scrollToBottom = useCallback((animated = true) => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated });
    }, 60);
  }, []);

  async function sendMessage() {
    if (!inputText.trim() || isStreaming || !token) return;

    const userText = inputText.trim();
    setInputText('');
    setError('');
    setIsStreaming(true);
    isStreamingRef.current = true;
    shouldFollowRef.current = true; // always follow on new send

    const userId = nextId();
    const aiId = nextId();

    const history = messages
      .filter((m) => !m.streaming || m.content.length > 0)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [
      ...prev,
      { id: userId, role: 'user', content: userText },
      { id: aiId, role: 'assistant', content: '', streaming: true },
    ]);

    scrollToBottom(); // smooth scroll to reveal the new bubbles

    try {
      const stream = chatStream(userText, history);
      for await (const chunk of stream) {
        if (chunk.text && typeof chunk.text === 'string') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiId ? { ...m, content: m.content + (chunk.text as string) } : m
            )
          );
          // onContentSizeChange handles the scroll — no manual call needed here
        }
        if (chunk.card && typeof chunk.card === 'object') {
          const card = chunk.card as { title?: string; rows?: string[] };
          playPopSound();
          const note = `\n\n✓ ${card.title ?? 'Done'}${card.rows?.length ? ': ' + card.rows.join(', ') : ''}`;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === aiId ? { ...m, content: m.content + note } : m
            )
          );
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send message';
      setError(message);
      setMessages((prev) => prev.filter((m) => m.id !== aiId));
    } finally {
      setMessages((prev) =>
        prev.map((m) => (m.id === aiId ? { ...m, streaming: false } : m))
      );
      setIsStreaming(false);
      isStreamingRef.current = false;
      scrollToBottom();
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={0}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerAvatar}>
          <Text style={styles.headerAvatarText}>K</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Kroniq Assistant</Text>
          <View style={styles.headerStatusRow}>
            <View style={[styles.headerDot, isStreaming && styles.headerDotPulse]} />
            <Text style={styles.headerSubtitle}>{isStreaming ? 'Thinking…' : 'AI Business Memory'}</Text>
          </View>
        </View>
        {isStreaming && (
          <ActivityIndicator color={Colors.accent} size="small" />
        )}
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <ChatBubble message={item} />}
        contentContainerStyle={styles.messagesList}
        onContentSizeChange={onContentSizeChange}
        onLayout={() => scrollToBottom(false)}
        onScrollBeginDrag={() => { shouldFollowRef.current = false; }}
        onScrollEndDrag={(e) => {
          // Re-enable follow if user dragged to near the bottom
          const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
          const distanceFromBottom = contentSize.height - layoutMeasurement.height - contentOffset.y;
          if (distanceFromBottom < 80) shouldFollowRef.current = true;
        }}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
      />

      {/* Error */}
      {error !== '' && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => setError('')}>
            <AppIcon name="close" size={16} color={Colors.red} />
          </TouchableOpacity>
        </View>
      )}

      {/* Composer — paddingBottom includes the Ask button's -18 lift above tab bar */}
      <View style={[styles.composer, { paddingBottom: insets.bottom + 24 }]}>
        {/* Quick chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {['＋ Log work', '📦 Add stock', '🔎 What\'s pending?', '📋 Recent tasks'].map(chip => (
            <TouchableOpacity
              key={chip}
              style={styles.chip}
              onPress={() => setInputText(chip.replace(/^[^\s]+ /, ''))}
              activeOpacity={0.7}
            >
              <Text style={styles.chipText}>{chip}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        {/* Input row */}
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Tell Kroniq what happened…"
            placeholderTextColor={Colors.text3}
            multiline
            maxLength={2000}
            editable={!isStreaming}
            onSubmitEditing={sendMessage}
            returnKeyType="send"
            blurOnSubmit={false}
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!inputText.trim() || isStreaming) && styles.sendBtnDisabled]}
            onPress={sendMessage}
            disabled={!inputText.trim() || isStreaming}
            activeOpacity={0.8}
          >
            <AppIcon name="arrow-forward" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  headerAvatarText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  headerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  headerDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.green,
  },
  headerDotPulse: {
    backgroundColor: Colors.accent,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.text3,
  },
  messagesList: {
    paddingTop: 16,
    paddingBottom: 16,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.redBg,
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 8,
  },
  errorText: {
    color: Colors.red,
    fontSize: 13,
    flex: 1,
    marginRight: 8,
  },
  composer: {
    backgroundColor: Colors.bg,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 8,
    paddingHorizontal: 16,
  },
  chipsRow: {
    gap: 7,
    paddingBottom: 9,
  },
  chip: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong ?? Colors.border,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: Colors.text2,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong ?? Colors.border,
    borderRadius: 16,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 8,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 16,
    elevation: 3,
  },
  input: {
    flex: 1,
    color: Colors.text,
    fontSize: 14.5,
    maxHeight: 100,
    paddingVertical: 4,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
});
