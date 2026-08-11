import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Modal,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { AppIcon } from '@/components/AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants';
import { useAuth } from '@/context/AuthContext';
import { apiGet, apiPost, apiPatch, apiDelete } from '@/lib/api';

export interface Task {
  id: string;
  title: string;
  client_name?: string;
  priority?: string;
  due_date?: string;
  status?: string;
  completed?: boolean;
  assigned_to?: string;
  captured_via_assistant?: boolean;
}

type SegTab = 'todo' | 'doing' | 'done';

const SEG_TABS: { key: SegTab; label: string }[] = [
  { key: 'todo', label: 'To do' },
  { key: 'doing', label: 'In progress' },
  { key: 'done', label: 'Done' },
];

// Map Flask status → seg tab key
function toSegKey(task: Task): SegTab {
  const s = task.status ?? '';
  if (task.completed || s === 'done' || s === 'completed') return 'done';
  if (s === 'in_progress' || s === 'doing') return 'doing';
  return 'todo';
}

// Status chip colors: [text, bg, label]
const STATUS_STYLE: Record<SegTab, [string, string, string]> = {
  todo:  [Colors.yellow, Colors.yellowBg, 'To do'],
  doing: [Colors.accent, Colors.purpleBg, 'In progress'],
  done:  [Colors.green, Colors.greenBg, 'Completed'],
};

// Project/client tag colors cycle
const TAG_COLORS: [string, string][] = [
  [Colors.green, Colors.greenBg],
  [Colors.yellow, Colors.yellowBg],
  [Colors.purple, Colors.purpleBg],
  [Colors.red, Colors.redBg],
];

function getTagColor(idx: number): [string, string] {
  return TAG_COLORS[idx % TAG_COLORS.length];
}

// Avatar color from initials
const AVATAR_COLORS = ['#1F9D6B', '#E5A23B', '#6C4CF1', '#E5484D', '#4D8FE8'];
function avatarColor(name?: string): string {
  if (!name) return AVATAR_COLORS[0];
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
}

function getInitials(name?: string): string {
  if (!name) return '??';
  const p = name.trim().split(' ');
  if (p.length >= 2) return `${p[0][0]}${p[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function formatDue(d?: string): string {
  if (!d) return '';
  try {
    const date = new Date(d);
    const today = new Date();
    const diff = Math.round((date.getTime() - today.getTime()) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch { return d; }
}

interface TaskCardProps {
  task: Task;
  idx: number;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

function TaskCard({ task, idx, onToggle, onDelete }: TaskCardProps) {
  const segKey = toSegKey(task);
  const [stText, stBg, stLabel] = STATUS_STYLE[segKey];
  const [tagText, tagBg] = getTagColor(idx);
  const client = task.client_name || '';
  const ac = avatarColor(task.assigned_to);
  const initials = getInitials(task.assigned_to || task.client_name);
  const dueStr = formatDue(task.due_date);

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.75}
      onLongPress={() => onDelete(task.id)}
    >
      {/* Row 1: project tag + status + due */}
      <View style={styles.cardRow1}>
        {client ? (
          <View style={[styles.tag, { backgroundColor: tagBg }]}>
            <Text style={[styles.tagText, { color: tagText }]} numberOfLines={1}>{client}</Text>
          </View>
        ) : null}
        <View style={[styles.statusChip, { backgroundColor: stBg }]}>
          <Text style={[styles.statusChipText, { color: stText }]}>{stLabel}</Text>
        </View>
        {dueStr ? <Text style={styles.dueDate}>{dueStr}</Text> : null}
      </View>

      {/* Row 2: title */}
      <Text style={styles.cardTitle} numberOfLines={3}>{task.title}</Text>

      {/* Row 3: avatar + owner + "via Assistant" */}
      <View style={styles.cardRow3}>
        <View style={[styles.avatar, { backgroundColor: ac }]}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.ownerText}>
          {task.assigned_to || task.client_name || 'Unassigned'}
        </Text>
        {task.captured_via_assistant && (
          <View style={styles.viaBadge}>
            <View style={styles.viaDot} />
            <Text style={styles.viaText}>via Assistant</Text>
          </View>
        )}
        {/* Complete toggle */}
        <TouchableOpacity
          style={styles.toggleBtn}
          onPress={() => onToggle(task.id)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <AppIcon
            name={segKey === 'done' ? 'checkmark-circle' : 'ellipse-outline'}
            size={20}
            color={segKey === 'done' ? Colors.green : Colors.text3}
          />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const PRIORITIES = ['Low', 'Medium', 'High'] as const;
type Priority = (typeof PRIORITIES)[number];

interface TasksApiResponse {
  tasks?: Task[];
  data?: Task[];
}

export default function TasksScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [segTab, setSegTab] = useState<SegTab>('todo');
  const [error, setError] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newClient, setNewClient] = useState('');
  const [newPriority, setNewPriority] = useState<Priority>('Medium');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const loadTasks = useCallback(async () => {
    if (!token) return;
    setError('');
    try {
      const res = (await apiGet('/api/tasks')) as TasksApiResponse;
      const list: Task[] = res.tasks ?? res.data ?? (Array.isArray(res) ? res as unknown as Task[] : []);
      setTasks(list);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load tasks');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => { loadTasks(); }, [loadTasks]);

  const counts: Record<SegTab, number> = { todo: 0, doing: 0, done: 0 };
  tasks.forEach(t => { counts[toSegKey(t)]++; });
  const visible = tasks.filter(t => toSegKey(t) === segTab);

  async function handleToggle(id: string) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    const wasCompleted = toSegKey(task) === 'done';
    const newStatus = wasCompleted ? 'pending' : 'done';
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status: newStatus, completed: !wasCompleted } : t));
    try {
      await apiPatch(`/api/tasks/${id}`, { status: newStatus, completed: !wasCompleted });
    } catch {
      loadTasks();
    }
  }

  async function handleDelete(id: string) {
    setTasks(prev => prev.filter(t => t.id !== id));
    try { await apiDelete(`/api/tasks/${id}`); } catch { loadTasks(); }
  }

  async function handleCreate() {
    if (!newTitle.trim()) { setCreateError('Please enter a task title.'); return; }
    setCreateError('');
    setCreating(true);
    try {
      const created = await apiPost('/api/tasks', {
        title: newTitle.trim(),
        client_name: newClient.trim() || undefined,
        priority: newPriority.toLowerCase(),
        status: 'pending',
      }) as Task;
      setTasks(prev => [created, ...prev]);
      setModalVisible(false);
      setNewTitle(''); setNewClient(''); setNewPriority('Medium');
    } catch (e: unknown) {
      setCreateError(e instanceof Error ? e.message : 'Failed to create task');
    } finally {
      setCreating(false);
    }
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerTitle}>Tasks</Text>
          <Text style={styles.headerSub}>Plan &amp; track daily work</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => { setModalVisible(true); setCreateError(''); }} activeOpacity={0.8}>
          <AppIcon name="add" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Segmented control */}
      <View style={styles.segContainer}>
        <View style={styles.seg}>
          {SEG_TABS.map(t => (
            <TouchableOpacity
              key={t.key}
              style={[styles.segBtn, segTab === t.key && styles.segBtnActive]}
              onPress={() => setSegTab(t.key)}
              activeOpacity={0.7}
            >
              <Text style={[styles.segLabel, segTab === t.key && styles.segLabelActive]}>
                {t.label}{' '}
                <Text style={styles.segCount}>{counts[t.key]}</Text>
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {error !== '' && (
        <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View>
      )}

      {loading && !refreshing ? (
        <View style={styles.center}><ActivityIndicator color={Colors.accent} size="large" /></View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={t => t.id}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadTasks(); }} tintColor={Colors.accent} />
          }
          renderItem={({ item, index }) => (
            <TaskCard task={item} idx={index} onToggle={handleToggle} onDelete={handleDelete} />
          )}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.empty}>
              <AppIcon name="checkmark-circle-outline" size={44} color={Colors.text3} />
              <Text style={styles.emptyTitle}>No {SEG_TABS.find(t => t.key === segTab)?.label.toLowerCase()} tasks</Text>
              <Text style={styles.emptySub}>Tap + to add a task, or tell the assistant about your work.</Text>
            </View>
          }
        />
      )}

      {/* Create task modal */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.overlay}>
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>New Task</Text>

            {createError !== '' && (
              <View style={styles.errorBox}><Text style={styles.errorText}>{createError}</Text></View>
            )}

            <Text style={styles.fieldLabel}>Title *</Text>
            <TextInput
              style={styles.fieldInput}
              value={newTitle}
              onChangeText={setNewTitle}
              placeholder="e.g. Purchase Order: 5kg Dark Chocolate"
              placeholderTextColor={Colors.text3}
              autoFocus
            />

            <Text style={styles.fieldLabel}>Client / Project</Text>
            <TextInput
              style={styles.fieldInput}
              value={newClient}
              onChangeText={setNewClient}
              placeholder="Client name (optional)"
              placeholderTextColor={Colors.text3}
            />

            <Text style={styles.fieldLabel}>Priority</Text>
            <View style={styles.priorityRow}>
              {PRIORITIES.map(p => (
                <TouchableOpacity
                  key={p}
                  style={[styles.priorityBtn, newPriority === p && styles.priorityBtnActive]}
                  onPress={() => setNewPriority(p)}
                >
                  <Text style={[styles.priorityText, newPriority === p && styles.priorityTextActive]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.sheetActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.createBtn} onPress={handleCreate} disabled={creating}>
                {creating ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.createText}>Create Task</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 13,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerLeft: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, letterSpacing: -0.3 },
  headerSub: { fontSize: 12, color: Colors.text3, marginTop: 2 },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Segmented control
  segContainer: { paddingHorizontal: 16, paddingVertical: 12 },
  seg: {
    flexDirection: 'row',
    backgroundColor: Colors.surface2,
    borderRadius: 13,
    padding: 4,
    gap: 3,
  },
  segBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: Colors.surfaceDark,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 3,
    elevation: 2,
  },
  segLabel: { fontSize: 13, fontWeight: '600', color: Colors.text3, textAlign: 'center' },
  segLabelActive: { color: Colors.text },
  segCount: { fontSize: 11, fontWeight: '500', opacity: 0.7 },

  errorBox: { backgroundColor: Colors.redBg, borderRadius: 8, padding: 10, marginHorizontal: 16, marginBottom: 8 },
  errorText: { color: Colors.red, fontSize: 13 },
  listContent: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 32, gap: 11 },

  // Task card (matches design exactly)
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 16,
    padding: 15,
    shadowColor: Colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 2,
    elevation: 1,
  },
  cardRow1: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 11,
    flexWrap: 'wrap',
  },
  tag: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 7,
  },
  tagText: { fontSize: 11, fontWeight: '600' },
  statusChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 7,
  },
  statusChipText: { fontSize: 11, fontWeight: '600' },
  dueDate: { fontSize: 11.5, color: Colors.text3, fontWeight: '500', marginLeft: 'auto' },

  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.text,
    lineHeight: 21,
    marginBottom: 13,
  },

  cardRow3: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  ownerText: { fontSize: 12.5, color: Colors.text3, flex: 1 },
  viaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  viaDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.accent },
  viaText: { fontSize: 11, fontWeight: '600', color: Colors.accent },
  toggleBtn: { marginLeft: 4 },

  // Empty
  empty: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: Colors.text2, marginTop: 12 },
  emptySub: { fontSize: 13, color: Colors.text3, textAlign: 'center', marginTop: 6, lineHeight: 19 },

  // Modal
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  sheetHandle: { width: 36, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: 'center', marginBottom: 16 },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, marginBottom: 16 },
  fieldLabel: { fontSize: 12, color: Colors.text2, fontWeight: '500', marginBottom: 5 },
  fieldInput: {
    backgroundColor: Colors.bg,
    borderWidth: 1,
    borderColor: Colors.borderStrong ?? Colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: Colors.text,
    fontSize: 15,
    marginBottom: 14,
  },
  priorityRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  priorityBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  priorityBtnActive: { borderColor: Colors.accent, backgroundColor: Colors.accentDim },
  priorityText: { fontSize: 13, fontWeight: '600', color: Colors.text3 },
  priorityTextActive: { color: Colors.accent },
  sheetActions: { flexDirection: 'row', gap: 10 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  cancelText: { fontSize: 15, fontWeight: '600', color: Colors.text2 },
  createBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: Colors.accent,
    alignItems: 'center',
  },
  createText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
});
