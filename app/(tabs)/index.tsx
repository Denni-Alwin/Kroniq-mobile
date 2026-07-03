import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants';
import { useAuth } from '@/context/AuthContext';
import { apiGet } from '@/lib/api';

interface Stats {
  total_activities: number;
  pending_tasks: number;
  total_inventory: number;
  pending_reminders: number;
  low_stock?: number;
}

interface Activity {
  id: string;
  description?: string;
  client?: string;
  date?: string;
  type?: string;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getFirstName(user: Record<string, unknown> | null): string {
  if (!user) return '';
  const n = (user.first_name as string) || (user.name as string) || '';
  return n.split(' ')[0] || '';
}

function getInitials(user: Record<string, unknown> | null): string {
  if (!user) return 'K';
  const fn = user.first_name as string | undefined;
  const ln = user.last_name as string | undefined;
  const name = user.name as string | undefined;
  if (fn && ln) return `${fn[0]}${ln[0]}`.toUpperCase();
  if (name) {
    const p = name.trim().split(' ');
    return p.length >= 2 ? `${p[0][0]}${p[1][0]}`.toUpperCase() : p[0][0]?.toUpperCase() ?? 'K';
  }
  return 'K';
}

function formatDate(d?: string): string {
  if (!d) return '';
  try { return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  catch { return ''; }
}

export default function HomeScreen() {
  const { user, token } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [activities, setActivities] = useState<Activity[]>([]);
  const [stats, setStats] = useState<Stats>({ total_activities: 0, pending_tasks: 0, total_inventory: 0, pending_reminders: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!token) return;
    setError('');
    try {
      const [actRaw, statsRaw] = await Promise.all([
        apiGet('/api/activities?limit=8'),
        apiGet('/api/stats'),
      ]);
      const actRes = actRaw as { activities?: Activity[]; data?: Activity[] } | Activity[];
      const acts = Array.isArray(actRes)
        ? actRes
        : (actRes as { activities?: Activity[] }).activities ?? (actRes as { data?: Activity[] }).data ?? [];
      setActivities(acts.slice(0, 8));
      const s = statsRaw as Record<string, number>;
      setStats({
        total_activities: s.total_activities ?? acts.length,
        pending_tasks: s.pending_tasks ?? 0,
        total_inventory: s.total_inventory ?? 0,
        pending_reminders: s.pending_reminders ?? 0,
        low_stock: s.low_stock ?? 0,
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const firstName = getFirstName(user as Record<string, unknown> | null);
  const initials = getInitials(user as Record<string, unknown> | null);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {loading && !refreshing ? (
        <View style={styles.center}><ActivityIndicator color={Colors.accent} size="large" /></View>
      ) : (
        <FlatList
          data={activities}
          keyExtractor={a => a.id}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Colors.accent} />
          }
          ListHeaderComponent={
            <>
              {/* ── App header ── */}
              <View style={styles.appHeader}>
                <View style={styles.logoMark}>
                  <Text style={styles.logoK}>K</Text>
                </View>
                <View style={styles.appHeaderCenter}>
                  <Text style={styles.appTitle}>Kroniq</Text>
                  <Text style={styles.appSubtitle} numberOfLines={1}>
                    {new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.avatarBtn}
                  onPress={() => router.push('/(tabs)/settings')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.avatarText}>{initials}</Text>
                </TouchableOpacity>
              </View>

              {error !== '' && (
                <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View>
              )}

              {/* ── Hero Ask card (dark) ── */}
              <View style={styles.hero}>
                {/* decorative lime glow blob */}
                <View style={styles.heroBlob} />
                {/* live dot + status */}
                <View style={styles.heroStatusRow}>
                  <View style={styles.heroLiveDot} />
                  <Text style={styles.heroStatus}>BUSINESS MEMORY · SYNCED</Text>
                </View>
                <Text style={styles.heroGreeting}>
                  {getGreeting()}{firstName ? `, ${firstName}.` : '.'}
                </Text>
                <Text style={styles.heroSub}>
                  {stats.total_activities} activities remembered.
                </Text>
                {/* CTA input row */}
                <TouchableOpacity
                  style={styles.heroCta}
                  onPress={() => router.push('/(tabs)/assistant')}
                  activeOpacity={0.85}
                >
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color={Colors.lime} />
                  <Text style={styles.heroCtaText}>Tell Kroniq what happened today…</Text>
                  <View style={styles.heroCtaArrow}>
                    <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                  </View>
                </TouchableOpacity>
              </View>

              {/* ── KPI stats (3 columns) ── */}
              <View style={styles.kpiRow}>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiValue}>{stats.pending_tasks}</Text>
                  <Text style={styles.kpiLabel}>Tasks today</Text>
                </View>
                <View style={styles.kpiCard}>
                  <Text style={[styles.kpiValue, stats.low_stock && stats.low_stock > 0 ? { color: Colors.yellow } : null]}>
                    {stats.low_stock ?? 0}
                  </Text>
                  <Text style={styles.kpiLabel}>Low stock</Text>
                </View>
                <View style={styles.kpiCard}>
                  <Text style={[styles.kpiValue, { color: Colors.accentDark ?? Colors.accent }]}>
                    {stats.total_activities}
                  </Text>
                  <Text style={styles.kpiLabel}>Logged</Text>
                </View>
              </View>

              {/* ── Today's Activity ── */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Today's Activity</Text>
                <TouchableOpacity onPress={() => router.push('/(tabs)/memory')} activeOpacity={0.7}>
                  <Text style={styles.viewAll}>View all</Text>
                </TouchableOpacity>
              </View>
            </>
          }
          renderItem={({ item, index }) => (
            <View style={[styles.actCard, index === activities.length - 1 && { marginBottom: 0 }]}>
              <View style={styles.actIconBox}>
                <Ionicons name="flash-outline" size={16} color={Colors.lime} />
              </View>
              <View style={styles.actBody}>
                <Text style={styles.actTitle} numberOfLines={2}>{item.description ?? 'Activity logged'}</Text>
                <View style={styles.actMeta}>
                  {item.client ? (
                    <View style={styles.actClientBadge}>
                      <Ionicons name="business-outline" size={10} color={Colors.text3} />
                      <Text style={styles.actClient} numberOfLines={1}>{item.client}</Text>
                    </View>
                  ) : null}
                  {item.date ? <Text style={styles.actDate}>{formatDate(item.date)}</Text> : null}
                </View>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="flash-outline" size={40} color={Colors.text3} />
              <Text style={styles.emptyTitle}>No activities yet</Text>
              <Text style={styles.emptySub}>Tell the assistant about your work to start building your business memory.</Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={() => router.push('/(tabs)/assistant')} activeOpacity={0.8}>
                <Text style={styles.emptyBtnText}>Open Assistant</Text>
              </TouchableOpacity>
            </View>
          }
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { paddingBottom: 32 },

  // App header
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 13,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 10,
  },
  logoMark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.surfaceDark,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoK: { fontSize: 17, fontWeight: '700', color: Colors.lime, letterSpacing: -0.5 },
  appHeaderCenter: { flex: 1 },
  appTitle: { fontSize: 16, fontWeight: '700', color: Colors.text, letterSpacing: -0.3 },
  appSubtitle: { fontSize: 11.5, color: Colors.text3, marginTop: 1 },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },

  errorBox: { backgroundColor: Colors.redBg, borderRadius: 8, padding: 10, marginHorizontal: 16, marginTop: 10 },
  errorText: { color: Colors.red, fontSize: 13 },

  // Hero dark card
  hero: {
    margin: 16,
    borderRadius: 20,
    backgroundColor: Colors.surfaceDark,
    padding: 20,
    overflow: 'hidden',
  },
  heroBlob: {
    position: 'absolute',
    right: -26,
    top: -26,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: Colors.limeDim,
  },
  heroStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  heroLiveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.lime },
  heroStatus: { fontSize: 10, fontWeight: '600', color: '#8A8D97', letterSpacing: 1.4 },
  heroGreeting: { fontSize: 20, fontWeight: '600', color: Colors.text, marginBottom: 4 },
  heroSub: { fontSize: 14, fontWeight: '500', color: '#9A9DA4', marginBottom: 16 },
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 13,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  heroCtaText: { flex: 1, fontSize: 14, color: '#9A9DA4' },
  heroCtaArrow: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // KPI row
  kpiRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 24,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    padding: 12,
    alignItems: 'flex-start',
  },
  kpiValue: { fontSize: 22, fontWeight: '700', color: Colors.text, letterSpacing: -0.5 },
  kpiLabel: { fontSize: 11, color: Colors.text3, marginTop: 5 },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: Colors.text, letterSpacing: -0.2 },
  viewAll: { fontSize: 12.5, fontWeight: '600', color: Colors.accent },

  // Activity cards
  actCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 14,
    padding: 13,
    marginHorizontal: 16,
    marginBottom: 8,
    gap: 12,
  },
  actIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.surface2,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  actBody: { flex: 1 },
  actTitle: { fontSize: 13.5, fontWeight: '600', color: Colors.text, lineHeight: 19 },
  actMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 8 },
  actClientBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.bg,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  actClient: { fontSize: 11.5, color: Colors.text3, maxWidth: 140 },
  actDate: { fontSize: 10.5, color: Colors.textMono ?? Colors.text3, letterSpacing: 0.1 },

  // Empty state
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: Colors.text2, marginTop: 14 },
  emptySub: { fontSize: 13, color: Colors.text3, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  emptyBtn: {
    marginTop: 20,
    backgroundColor: Colors.accent,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  emptyBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});
