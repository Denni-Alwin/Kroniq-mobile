import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  SectionList,
  RefreshControl,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants';
import { useAuth } from '@/context/AuthContext';
import { apiGet } from '@/lib/api';

interface Activity {
  id: string;
  description?: string;
  client?: string;
  date?: string;
  type?: string;
  created_at?: string;
}

function groupByDate(items: Activity[]): { title: string; data: Activity[] }[] {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const toKey = (d: Date) => d.toISOString().slice(0, 10);
  const todayKey = toKey(today);
  const yestKey = toKey(yesterday);

  const groups: Record<string, Activity[]> = {};
  for (const item of items) {
    const raw = item.date || item.created_at || '';
    let key = 'Older';
    try {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) {
        const dk = toKey(d);
        if (dk === todayKey) key = 'Today';
        else if (dk === yestKey) key = 'Yesterday';
        else key = d.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
      }
    } catch { /* skip */ }
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
  }

  const order = ['Today', 'Yesterday'];
  const keys = Object.keys(groups).sort((a, b) => {
    const ai = order.indexOf(a), bi = order.indexOf(b);
    if (ai !== -1 && bi !== -1) return ai - bi;
    if (ai !== -1) return -1;
    if (bi !== -1) return 1;
    if (a === 'Older') return 1;
    if (b === 'Older') return -1;
    return 0;
  });

  return keys.map(k => ({ title: k, data: groups[k] }));
}

function formatTime(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch { return ''; }
}

interface TimelineItemProps {
  item: Activity;
  isLast: boolean;
}

function TimelineItem({ item, isLast }: TimelineItemProps) {
  const time = formatTime(item.date || item.created_at);
  return (
    <View style={styles.timelineRow}>
      {/* Left: time + dot + connector */}
      <View style={styles.timelineLeft}>
        <Text style={styles.timelineTime}>{time}</Text>
        <View style={styles.timelineDot} />
        {!isLast && <View style={styles.timelineLine} />}
      </View>
      {/* Right: card */}
      <View style={[styles.timelineCard, isLast && { marginBottom: 0 }]}>
        <Text style={styles.cardTitle} numberOfLines={3}>{item.description ?? 'Activity logged'}</Text>
        <View style={styles.cardMeta}>
          {item.client ? (
            <View style={styles.clientBadge}>
              <Ionicons name="business-outline" size={10} color={Colors.text3} />
              <Text style={styles.clientText} numberOfLines={1}>{item.client}</Text>
            </View>
          ) : null}
          <View style={styles.sourceBadge}>
            <View style={styles.sourceDot} />
            <Text style={styles.sourceText}>Captured via Assistant</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

export default function MemoryScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();

  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setError('');
    try {
      const res = await apiGet('/api/activities') as { activities?: Activity[]; data?: Activity[] } | Activity[];
      const list = Array.isArray(res)
        ? res
        : (res as { activities?: Activity[] }).activities ?? (res as { data?: Activity[] }).data ?? [];
      setActivities(list);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const filtered = search.trim()
    ? activities.filter(a =>
        a.description?.toLowerCase().includes(search.toLowerCase()) ||
        a.client?.toLowerCase().includes(search.toLowerCase())
      )
    : activities;

  const sections = groupByDate(filtered);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Business Memory</Text>
          <Text style={styles.headerSub}>Everything, remembered</Text>
        </View>
      </View>

      {/* Search bar */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={17} color={Colors.lime} />
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Ask your business memory…"
          placeholderTextColor={Colors.text3}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={16} color={Colors.text3} />
          </TouchableOpacity>
        )}
      </View>

      {error !== '' && (
        <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View>
      )}

      {loading && !refreshing ? (
        <View style={styles.center}><ActivityIndicator color={Colors.accent} size="large" /></View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={item => item.id}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Colors.accent} />
          }
          renderSectionHeader={({ section: { title, data } }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>{title}</Text>
              <View style={styles.sectionLine} />
              <Text style={styles.sectionCount}>{data.length}</Text>
            </View>
          )}
          renderItem={({ item, index, section }) => (
            <TimelineItem item={item} isLast={index === section.data.length - 1} />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="time-outline" size={44} color={Colors.text3} />
              <Text style={styles.emptyTitle}>
                {search ? 'No results found' : 'No memories yet'}
              </Text>
              <Text style={styles.emptySub}>
                {search
                  ? 'Try a different search term.'
                  : 'Activities you log through the assistant will appear here as a timeline.'}
              </Text>
            </View>
          }
          contentContainerStyle={styles.listContent}
          stickySectionHeadersEnabled={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingBottom: 32 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 13,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, letterSpacing: -0.3 },
  headerSub: { fontSize: 12, color: Colors.text3, marginTop: 2 },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderStrong ?? Colors.border,
    borderRadius: 13,
    margin: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: Colors.text,
  },

  errorBox: {
    backgroundColor: Colors.redBg,
    borderRadius: 8,
    padding: 10,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  errorText: { color: Colors.red, fontSize: 13 },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.text3,
    letterSpacing: 0.2,
  },
  sectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  sectionCount: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.text3,
  },

  // Timeline row
  timelineRow: {
    flexDirection: 'row',
    paddingLeft: 16,
    paddingRight: 16,
    gap: 13,
    marginBottom: 0,
  },
  timelineLeft: {
    width: 42,
    alignItems: 'center',
    flexShrink: 0,
  },
  timelineTime: {
    fontSize: 10,
    color: Colors.textMono ?? Colors.text3,
    letterSpacing: 0.3,
    marginBottom: 6,
    textAlign: 'center',
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.surface,
    borderWidth: 3,
    borderColor: Colors.accent,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: Colors.border,
    marginTop: 4,
    minHeight: 24,
  },

  // Timeline card
  timelineCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    padding: 13,
    marginBottom: 12,
    marginTop: -2,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    lineHeight: 20,
    marginBottom: 8,
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  clientBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.bg,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  clientText: { fontSize: 11.5, color: Colors.text3, maxWidth: 140 },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.purpleBg,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  sourceDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.accent,
  },
  sourceText: { fontSize: 11, fontWeight: '600', color: Colors.accent },

  // Empty state
  empty: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: Colors.text2, marginTop: 12 },
  emptySub: { fontSize: 13, color: Colors.text3, textAlign: 'center', marginTop: 6, lineHeight: 19 },
});
