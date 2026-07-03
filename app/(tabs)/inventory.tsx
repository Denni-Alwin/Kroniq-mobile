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
  ScrollView,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants';
import { useAuth } from '@/context/AuthContext';
import { apiGet, apiPost, apiPatch } from '@/lib/api';

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  stock: number;
  unit: string;
  status: 'in_stock' | 'low_stock' | 'out_of_stock' | string;
  min_stock: number;
  price: number;
  location: string;
  movement?: number;
}

type FilterTab = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';

const FILTERS: { key: FilterTab; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'in_stock', label: 'In Stock' },
  { key: 'low_stock', label: 'Low' },
  { key: 'out_of_stock', label: 'Out' },
];

function statusColor(status: string): string {
  if (status === 'in_stock') return Colors.green;
  if (status === 'low_stock') return Colors.yellow;
  return Colors.red;
}

function statusLabel(status: string): string {
  if (status === 'in_stock') return 'In Stock';
  if (status === 'low_stock') return 'Low';
  return 'Out';
}

function InventoryCard({
  item,
  onAdjust,
}: {
  item: InventoryItem;
  onAdjust: (item: InventoryItem) => void;
}) {
  const sc = statusColor(item.status);
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.75} onPress={() => onAdjust(item)}>
      <View style={styles.cardLeft}>
        <View style={[styles.categoryDot, { backgroundColor: sc + '55' }]}>
          <Ionicons name="cube-outline" size={18} color="#FFFFFF" />
        </View>
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.cardSku}>SKU: {item.sku} · {item.category}</Text>
        {item.location ? (
          <Text style={styles.cardLocation} numberOfLines={1}>
            <Ionicons name="location-outline" size={11} /> {item.location}
          </Text>
        ) : null}
      </View>
      <View style={styles.cardRight}>
        <Text style={[styles.stockQty, { color: sc }]}>
          {item.stock}
        </Text>
        <Text style={styles.stockUnit}>{item.unit}</Text>
        <View style={[styles.statusBadge, { backgroundColor: sc + '22', borderColor: sc + '55' }]}>
          <Text style={[styles.statusText, { color: sc }]}>{statusLabel(item.status)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default function InventoryScreen() {
  const { token } = useAuth();
  const insets = useSafeAreaInsets();

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [error, setError] = useState('');

  // Add item modal
  const [addVisible, setAddVisible] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSku, setNewSku] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newStock, setNewStock] = useState('');
  const [newUnit, setNewUnit] = useState('pcs');
  const [newLocation, setNewLocation] = useState('');
  const [newMinStock, setNewMinStock] = useState('5');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Adjust stock modal
  const [adjustItem, setAdjustItem] = useState<InventoryItem | null>(null);
  const [adjustQty, setAdjustQty] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setError('');
    try {
      const res = await apiGet('/api/inventory') as InventoryItem[];
      setItems(Array.isArray(res) ? res : []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load inventory');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const filtered = filter === 'all' ? items : items.filter(i => i.status === filter);

  // Counts for filter badges
  const counts: Record<string, number> = {
    all: items.length,
    in_stock: items.filter(i => i.status === 'in_stock').length,
    low_stock: items.filter(i => i.status === 'low_stock').length,
    out_of_stock: items.filter(i => i.status === 'out_of_stock').length,
  };

  async function handleAdd() {
    if (!newName.trim()) { setSaveError('Name is required'); return; }
    setSaving(true);
    setSaveError('');
    try {
      await apiPost('/api/inventory', {
        name: newName.trim(),
        sku: newSku.trim() || undefined,
        category: newCategory.trim() || 'General',
        stock: parseInt(newStock) || 0,
        unit: newUnit.trim() || 'pcs',
        location: newLocation.trim(),
        min_stock: parseInt(newMinStock) || 5,
      });
      setAddVisible(false);
      setNewName(''); setNewSku(''); setNewCategory('');
      setNewStock(''); setNewUnit('pcs'); setNewLocation(''); setNewMinStock('5');
      load();
    } catch (e: unknown) {
      setSaveError(e instanceof Error ? e.message : 'Failed to add item');
    } finally {
      setSaving(false);
    }
  }

  async function handleAdjust() {
    if (!adjustItem) return;
    const qty = parseInt(adjustQty);
    if (isNaN(qty)) return;
    setAdjusting(true);
    try {
      await apiPatch(`/api/inventory/${adjustItem.id}`, { stock: qty });
      setAdjustItem(null);
      setAdjustQty('');
      load();
    } catch {
      // ignore — close anyway
      setAdjustItem(null);
    } finally {
      setAdjusting(false);
    }
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Inventory</Text>
          <Text style={styles.headerSub}>{items.length} items tracked</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setAddVisible(true)} activeOpacity={0.8}>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Filter segmented control */}
      <View style={styles.segContainer}>
        <View style={styles.seg}>
          {FILTERS.map(f => (
            <TouchableOpacity
              key={f.key}
              style={[styles.segBtn, filter === f.key && styles.segBtnActive]}
              onPress={() => setFilter(f.key)}
              activeOpacity={0.7}
            >
              <Text style={[styles.segLabel, filter === f.key && styles.segLabelActive]}>
                {f.label}
              </Text>
              <Text style={[styles.segCount, filter === f.key && styles.segCountActive]}>
                {counts[f.key]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Stats row */}
      <View style={styles.statsRow}>
        {[
          { label: 'Total SKUs', value: items.length, color: Colors.text },
          { label: 'Low stock', value: counts.low_stock, color: Colors.yellow },
          { label: 'Out of stock', value: counts.out_of_stock, color: Colors.red },
        ].map(s => (
          <View key={s.label} style={styles.statPill}>
            <Text style={[{ fontSize: 22, fontWeight: '700', letterSpacing: -0.5 }, { color: s.color }]}>
              {s.value}
            </Text>
            <Text style={styles.statText}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Error */}
      {error !== '' && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* List */}
      {loading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.accent} size="large" />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={i => i.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={Colors.accent} />
          }
          renderItem={({ item }) => <InventoryCard item={item} onAdjust={(it) => { setAdjustItem(it); setAdjustQty(String(it.stock)); }} />}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="cube-outline" size={44} color={Colors.text3} />
              <Text style={styles.emptyTitle}>No items found</Text>
              <Text style={styles.emptySub}>Tap Add or tell the AI assistant to add inventory.</Text>
            </View>
          }
        />
      )}

      {/* Adjust stock modal */}
      <Modal visible={adjustItem !== null} transparent animationType="fade" onRequestClose={() => setAdjustItem(null)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setAdjustItem(null)}>
          <TouchableOpacity activeOpacity={1}>
            <View style={styles.adjustSheet}>
              <Text style={styles.sheetTitle}>Adjust Stock</Text>
              <Text style={styles.sheetItemName}>{adjustItem?.name}</Text>
              <Text style={styles.sheetLabel}>New quantity ({adjustItem?.unit})</Text>
              <TextInput
                style={styles.sheetInput}
                value={adjustQty}
                onChangeText={setAdjustQty}
                keyboardType="number-pad"
                autoFocus
                selectTextOnFocus
                placeholderTextColor={Colors.text3}
              />
              <View style={styles.sheetActions}>
                <TouchableOpacity style={styles.sheetCancel} onPress={() => setAdjustItem(null)}>
                  <Text style={styles.sheetCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.sheetSave} onPress={handleAdjust} disabled={adjusting}>
                  {adjusting ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.sheetSaveText}>Update</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Add item modal */}
      <Modal visible={addVisible} transparent animationType="slide" onRequestClose={() => setAddVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.overlay}>
          <View style={[styles.addSheet, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Add Inventory Item</Text>

            {saveError !== '' && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{saveError}</Text>
              </View>
            )}

            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                { label: 'Item Name *', value: newName, set: setNewName, placeholder: 'e.g. CCTV Camera' },
                { label: 'SKU', value: newSku, set: setNewSku, placeholder: 'Auto-generated if blank' },
                { label: 'Category', value: newCategory, set: setNewCategory, placeholder: 'e.g. Security, Network' },
                { label: 'Initial Stock', value: newStock, set: setNewStock, placeholder: '0', keyboard: 'number-pad' as const },
                { label: 'Unit', value: newUnit, set: setNewUnit, placeholder: 'pcs, kg, rolls…' },
                { label: 'Min Stock Alert', value: newMinStock, set: setNewMinStock, placeholder: '5', keyboard: 'number-pad' as const },
                { label: 'Location', value: newLocation, set: setNewLocation, placeholder: 'Warehouse, Shelf A1…' },
              ].map(f => (
                <View key={f.label} style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>{f.label}</Text>
                  <TextInput
                    style={styles.fieldInput}
                    value={f.value}
                    onChangeText={f.set}
                    placeholder={f.placeholder}
                    placeholderTextColor={Colors.text3}
                    keyboardType={f.keyboard ?? 'default'}
                  />
                </View>
              ))}
            </ScrollView>

            <View style={styles.sheetActions}>
              <TouchableOpacity style={styles.sheetCancel} onPress={() => { setAddVisible(false); setSaveError(''); }}>
                <Text style={styles.sheetCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.sheetSave} onPress={handleAdd} disabled={saving}>
                {saving ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Text style={styles.sheetSaveText}>Add Item</Text>}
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.accent,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 4,
  },
  addBtnText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },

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
    paddingVertical: 8,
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
  segLabel: { fontSize: 12, fontWeight: '600', color: Colors.text3 },
  segLabelActive: { color: Colors.text },
  segCount: { fontSize: 11, fontWeight: '500', color: Colors.text3, marginTop: 1 },
  segCountActive: { color: Colors.accent },

  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 10,
  },
  statPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  statDot: { width: 7, height: 7, borderRadius: 4, marginBottom: 4 },
  statText: { fontSize: 11, color: Colors.text3, marginTop: 2 },

  listContent: { paddingHorizontal: 16, paddingBottom: 24 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 10,
    padding: 14,
    gap: 12,
  },
  cardLeft: { justifyContent: 'center', alignItems: 'center' },
  categoryDot: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBody: { flex: 1 },
  cardName: { fontSize: 15, fontWeight: '600', color: Colors.text, marginBottom: 3 },
  cardSku: { fontSize: 12, color: Colors.text3 },
  cardLocation: { fontSize: 11, color: Colors.text3, marginTop: 2 },
  cardRight: { alignItems: 'flex-end', gap: 4 },
  stockQty: { fontSize: 22, fontWeight: 'bold', lineHeight: 26 },
  stockUnit: { fontSize: 11, color: Colors.text3, marginTop: -4 },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 2,
  },
  statusText: { fontSize: 11, fontWeight: '600' },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: Colors.text2, marginTop: 12 },
  emptySub: { fontSize: 13, color: Colors.text3, textAlign: 'center', marginTop: 6, maxWidth: 260, lineHeight: 18 },

  errorBox: { backgroundColor: 'rgba(255,91,91,0.1)', borderRadius: 8, padding: 10, marginHorizontal: 20, marginBottom: 8 },
  errorText: { color: Colors.red, fontSize: 13 },

  // Modals
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  adjustSheet: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    margin: 20,
    padding: 20,
    gap: 12,
  },
  addSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '92%',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: { fontSize: 18, fontWeight: 'bold', color: Colors.text, marginBottom: 4 },
  sheetItemName: { fontSize: 14, color: Colors.text2, marginBottom: 8 },
  sheetLabel: { fontSize: 13, color: Colors.text2, marginBottom: 6 },
  sheetInput: {
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
    fontSize: 20,
    textAlign: 'center',
  },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  sheetCancel: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  sheetCancelText: { color: Colors.text2, fontWeight: '600', fontSize: 15 },
  sheetSave: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: Colors.accent,
    alignItems: 'center',
  },
  sheetSaveText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },

  fieldGroup: { marginBottom: 14 },
  fieldLabel: { fontSize: 12, color: Colors.text2, marginBottom: 5, fontWeight: '500' },
  fieldInput: {
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: Colors.text,
    fontSize: 15,
  },
});
