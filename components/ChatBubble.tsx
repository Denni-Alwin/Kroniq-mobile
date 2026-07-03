import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '@/constants';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  streaming?: boolean;
}

interface ChatBubbleProps {
  message: ChatMessage;
}

export default function ChatBubble({ message }: ChatBubbleProps) {
  const [cursorVisible, setCursorVisible] = useState(true);

  useEffect(() => {
    if (!message.streaming) return;
    const t = setInterval(() => setCursorVisible(v => !v), 500);
    return () => clearInterval(t);
  }, [message.streaming]);

  if (message.role === 'user') {
    return (
      <View style={styles.userRow}>
        <View style={styles.userBubble}>
          <Text style={styles.userText}>{message.content}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.aiRow}>
      {/* K avatar — dark square with lime K */}
      <View style={styles.avatar}>
        <Text style={styles.avatarK}>K</Text>
      </View>
      <View style={styles.aiBubble}>
        <Text style={styles.aiText}>
          {message.content}
          {message.streaming ? (
            <Text style={{ opacity: cursorVisible ? 1 : 0 }}>{'▋'}</Text>
          ) : null}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // User bubble — right-aligned, purple
  userRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginVertical: 4,
    paddingHorizontal: 16,
  },
  userBubble: {
    backgroundColor: Colors.accent,
    borderRadius: 18,
    borderBottomRightRadius: 5,
    paddingHorizontal: 15,
    paddingVertical: 11,
    maxWidth: '84%',
    shadowColor: 'rgba(108,76,241,0.22)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 4,
  },
  userText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    lineHeight: 22,
    fontWeight: '500',
  },

  // AI bubble — left-aligned, white card with dark avatar
  aiRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 4,
    paddingHorizontal: 16,
    gap: 8,
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: Colors.surfaceDark,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
    marginTop: 2,
  },
  avatarK: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.lime,
  },
  aiBubble: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 5,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 11,
    maxWidth: '80%',
    flexShrink: 1,
  },
  aiText: {
    color: Colors.text,
    fontSize: 14.5,
    lineHeight: 22,
  },
});
