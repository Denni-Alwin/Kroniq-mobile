import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Modal,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  ScrollView,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '@/components/AppIcon';
import { Colors } from '@/constants';
import { apiGet, apiPost } from '@/lib/api';

// ─── Types ────────────────────────────────────────────────────────────────────

interface LineItem {
  description?: string;
  qty?: number;
  unit_price?: number;
  amount?: number;
}

interface Invoice {
  id: string;
  invoice_number?: string;
  client: string;
  line_items?: LineItem[];
  total: number;
  outstanding_amount: number;
  paid_amount: number;
  due_date: string;
  issue_date?: string;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'partially_paid';
  notes?: string;
  created_at: string;
}

interface Expense {
  id: string;
  title: string;
  amount: number;
  due_date: string;
  status: 'upcoming' | 'paid';
  category?: string;
  created_at: string;
}

interface CashFlowSummary {
  today_sales: number;
  clients_owe_you: number;
  bills_to_pay: number;
  gross_profit_mtd: number;
  overdue_count: number;
  overdue_amount: number;
}

interface NeedsAttentionItem {
  id: string;
  type: 'overdue_invoice' | 'due_soon_invoice' | 'upcoming_expense';
  client?: string;
  title?: string;
  amount: number;
  days_overdue?: number;
  days_until_due?: number;
  action: string;
}

interface CashFlow {
  summary: CashFlowSummary;
  needs_attention: NeedsAttentionItem[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(amount: number) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

function fmtDate(dateStr: string) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

const STATUS_COLORS: Record<string, string> = {
  draft: Colors.text3,
  sent: Colors.blue,
  paid: Colors.green,
  overdue: Colors.red,
  upcoming: Colors.yellow,
};

function StatusBadge({ status }: { status: string }) {
  return (
    <View style={[s.badge, { backgroundColor: (STATUS_COLORS[status] ?? Colors.text3) + '28' }]}>
      <Text style={[s.badgeText, { color: STATUS_COLORS[status] ?? Colors.text3 }]}>
        {status.toUpperCase()}
      </Text>
    </View>
  );
}

function StatChip({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={s.statChip}>
      <Text style={[s.statValue, color ? { color } : {}]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

// ─── Invoice sheets (isolated so typing doesn't re-render the list) ───────────

type InvoiceFilter = 'all' | 'sent' | 'overdue' | 'paid' | 'draft';
const INVOICE_FILTERS: InvoiceFilter[] = ['all', 'sent', 'overdue', 'paid', 'draft'];
const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank', 'Cheque'];
const DUE_PRESETS = [7, 15, 30, 60];

function InvoiceDetailSheet({
  invoice,
  visible,
  onClose,
  onSuccess,
}: {
  invoice: Invoice | null;
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Cash');
  const [payRef, setPayRef] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!invoice || !payAmount) return;
    setLoading(true);
    try {
      await apiPost(`/api/invoices/${invoice.id}/payments`, {
        amount: parseFloat(payAmount),
        method: payMethod,
        reference: payRef || undefined,
      });
      setPayAmount(''); setPayRef(''); setPayMethod('Cash');
      onClose();
      onSuccess();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.sheetHeader}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={s.sheetTitle} numberOfLines={1}>{invoice?.client}</Text>
              {!!invoice?.invoice_number && (
                <Text style={s.sheetMeta}>Invoice #{invoice.invoice_number}</Text>
              )}
            </View>
            <TouchableOpacity onPress={onClose}>
              <AppIcon name="close" size={22} color={Colors.text2} />
            </TouchableOpacity>
          </View>
          {invoice && (
            <>
              {(invoice.line_items ?? []).map((li, i) =>
                !!li.description && (
                  <Text key={i} style={s.sheetDesc} numberOfLines={2}>{li.description}</Text>
                )
              )}
              {!!invoice.notes && <Text style={s.sheetDesc}>{invoice.notes}</Text>}
              <View style={[s.row, { marginBottom: 4 }]}>
                <Text style={s.sheetAmount}>{fmt(invoice.total)}</Text>
                <StatusBadge status={invoice.status} />
              </View>
              {invoice.outstanding_amount > 0 && invoice.status !== 'paid' && (
                <Text style={[s.sheetMeta, { color: Colors.red, marginBottom: 2 }]}>
                  Outstanding: ₹{Number(invoice.outstanding_amount).toLocaleString('en-IN')}
                </Text>
              )}
              {invoice.paid_amount > 0 && (
                <Text style={[s.sheetMeta, { color: Colors.green, marginBottom: 2 }]}>
                  Paid: ₹{Number(invoice.paid_amount).toLocaleString('en-IN')}
                </Text>
              )}
              <Text style={s.sheetMeta}>Due: {fmtDate(invoice.due_date)}</Text>

              {invoice.status !== 'paid' && (
                <>
                  <Text style={[s.sectionLabel, { marginTop: 20 }]}>Record Payment</Text>
                  <TextInput
                    style={s.input}
                    placeholder="Amount"
                    placeholderTextColor={Colors.text3}
                    keyboardType="decimal-pad"
                    value={payAmount}
                    onChangeText={setPayAmount}
                  />
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {PAYMENT_METHODS.map(m => (
                        <TouchableOpacity key={m} onPress={() => setPayMethod(m)} style={[s.chip, payMethod === m && s.chipActive]}>
                          <Text style={[s.chipText, payMethod === m && s.chipTextActive]}>{m}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </ScrollView>
                  <TextInput
                    style={s.input}
                    placeholder="Reference (optional)"
                    placeholderTextColor={Colors.text3}
                    value={payRef}
                    onChangeText={setPayRef}
                  />
                  <TouchableOpacity
                    style={[s.btn, (!payAmount || loading) && s.btnDisabled]}
                    onPress={submit}
                    disabled={!payAmount || loading}
                  >
                    {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Record Payment</Text>}
                  </TouchableOpacity>
                </>
              )}
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function CreateInvoiceSheet({
  visible,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [client, setClient] = useState('');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDays, setDueDays] = useState(30);
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!client || !amount) return;
    setLoading(true);
    try {
      await apiPost('/api/invoices', {
        client,
        line_items: [{
          description: desc || `Invoice for ${client}`,
          qty: 1,
          unit_price: parseFloat(amount),
        }],
        due_date: addDays(dueDays),
      });
      setClient(''); setDesc(''); setAmount(''); setDueDays(30);
      onClose();
      onSuccess();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.sheetHeader}>
            <Text style={s.sheetTitle}>New Invoice</Text>
            <TouchableOpacity onPress={onClose}>
              <AppIcon name="close" size={22} color={Colors.text2} />
            </TouchableOpacity>
          </View>
          <TextInput
            style={s.input}
            placeholder="Client name *"
            placeholderTextColor={Colors.text3}
            value={client}
            onChangeText={setClient}
            autoCorrect={false}
          />
          <TextInput
            style={s.input}
            placeholder="Description"
            placeholderTextColor={Colors.text3}
            value={desc}
            onChangeText={setDesc}
          />
          <TextInput
            style={s.input}
            placeholder="Amount *"
            placeholderTextColor={Colors.text3}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />
          <Text style={s.sectionLabel}>Due in</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
            {DUE_PRESETS.map(d => (
              <TouchableOpacity key={d} onPress={() => setDueDays(d)} style={[s.chip, dueDays === d && s.chipActive]}>
                <Text style={[s.chipText, dueDays === d && s.chipTextActive]}>{d}d</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[s.btn, (!client || !amount || loading) && s.btnDisabled]}
            onPress={submit}
            disabled={!client || !amount || loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Create Invoice</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Invoices Panel ───────────────────────────────────────────────────────────

function InvoicesPanel() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<InvoiceFilter>('all');
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    try {
      const data = await apiGet('/api/invoices') as any;
      setInvoices(Array.isArray(data) ? data : (data?.invoices ?? []));
    } finally {
      if (pull) setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visible = filter === 'all' ? invoices : invoices.filter(i => i.status === filter);
  const totalCount = invoices.length;
  const outstanding = invoices.filter(i => i.status === 'sent').length;
  const overdueCount = invoices.filter(i => i.status === 'overdue').length;
  const collected = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + (i.total || 0), 0);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.stripScroll} contentContainerStyle={s.stripRow}>
        <StatChip label="Total" value={String(totalCount)} />
        <StatChip label="Outstanding" value={String(outstanding)} color={Colors.blue} />
        <StatChip label="Overdue" value={String(overdueCount)} color={Colors.red} />
        <StatChip label="Collected" value={fmt(collected)} color={Colors.green} />
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterScroll} contentContainerStyle={s.filterRow}>
        {INVOICE_FILTERS.map(f => (
          <TouchableOpacity key={f} onPress={() => setFilter(f)} style={[s.chip, filter === f && s.chipActive]}>
            <Text style={[s.chipText, filter === f && s.chipTextActive]}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={visible}
        keyExtractor={i => i.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={Colors.accent} />}
        contentContainerStyle={visible.length === 0 ? s.emptyContainer : s.listPad}
        ListEmptyComponent={<Text style={s.emptyText}>No invoices</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity style={s.card} onPress={() => { setSelected(item); setShowDetail(true); }}>
            <View style={s.row}>
              <Text style={s.cardTitle} numberOfLines={1}>{item.client}</Text>
              <StatusBadge status={item.status} />
            </View>
            {!!item.invoice_number && (
              <Text style={s.cardSub} numberOfLines={1}>#{item.invoice_number}</Text>
            )}
            <View style={s.row}>
              <View>
                <Text style={s.cardAmount}>{fmt(item.total)}</Text>
                {item.outstanding_amount > 0 && item.status !== 'paid' && (
                  <Text style={[s.cardMeta, { color: Colors.red }]}>
                    ₹{Number(item.outstanding_amount).toLocaleString('en-IN')} outstanding
                  </Text>
                )}
              </View>
              <Text style={s.cardMeta}>Due {fmtDate(item.due_date)}</Text>
            </View>
          </TouchableOpacity>
        )}
      />

      <TouchableOpacity style={s.fab} onPress={() => setShowCreate(true)}>
        <AppIcon name="add" size={24} color="#fff" />
      </TouchableOpacity>

      <InvoiceDetailSheet
        invoice={selected}
        visible={showDetail}
        onClose={() => setShowDetail(false)}
        onSuccess={load}
      />
      <CreateInvoiceSheet
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onSuccess={load}
      />
    </View>
  );
}

// ─── Expense sheet (isolated so typing doesn't re-render the list) ────────────

type ExpenseTab = 'upcoming' | 'paid';

function CreateExpenseSheet({
  visible,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDays, setDueDays] = useState(30);
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (!title || !amount) return;
    setLoading(true);
    try {
      await apiPost('/api/expenses', {
        title,
        amount: parseFloat(amount),
        due_date: addDays(dueDays),
        category: category || undefined,
      });
      setTitle(''); setAmount(''); setDueDays(30); setCategory('');
      onClose();
      onSuccess();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.handle} />
          <View style={s.sheetHeader}>
            <Text style={s.sheetTitle}>New Expense</Text>
            <TouchableOpacity onPress={onClose}>
              <AppIcon name="close" size={22} color={Colors.text2} />
            </TouchableOpacity>
          </View>
          <TextInput
            style={s.input}
            placeholder="Title *"
            placeholderTextColor={Colors.text3}
            value={title}
            onChangeText={setTitle}
          />
          <TextInput
            style={s.input}
            placeholder="Amount *"
            placeholderTextColor={Colors.text3}
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
          />
          <TextInput
            style={s.input}
            placeholder="Category (optional)"
            placeholderTextColor={Colors.text3}
            value={category}
            onChangeText={setCategory}
          />
          <Text style={s.sectionLabel}>Due in</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
            {DUE_PRESETS.map(d => (
              <TouchableOpacity key={d} onPress={() => setDueDays(d)} style={[s.chip, dueDays === d && s.chipActive]}>
                <Text style={[s.chipText, dueDays === d && s.chipTextActive]}>{d}d</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[s.btn, (!title || !amount || loading) && s.btnDisabled]}
            onPress={submit}
            disabled={!title || !amount || loading}
          >
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Add Expense</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Expenses Panel ───────────────────────────────────────────────────────────

function ExpensesPanel() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<ExpenseTab>('upcoming');
  const [showCreate, setShowCreate] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    try {
      const data = await apiGet('/api/expenses') as any;
      setExpenses(Array.isArray(data) ? data : (data?.expenses ?? []));
    } finally {
      if (pull) setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visible = expenses.filter(e => e.status === tab);
  const upcomingCount = expenses.filter(e => e.status === 'upcoming').length;
  const totalDue = expenses.filter(e => e.status === 'upcoming').reduce((s, e) => s + (e.amount || 0), 0);

  async function markPaid(id: string) {
    setMarkingId(id);
    try {
      await apiPost(`/api/expenses/${id}/mark-paid`, {});
      load();
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.stripScroll} contentContainerStyle={s.stripRow}>
        <StatChip label="Upcoming" value={String(upcomingCount)} color={Colors.yellow} />
        <StatChip label="Total Due" value={fmt(totalDue)} color={Colors.red} />
      </ScrollView>

      <View style={s.toggle}>
        {(['upcoming', 'paid'] as ExpenseTab[]).map(t => (
          <TouchableOpacity key={t} style={[s.toggleBtn, tab === t && s.toggleBtnActive]} onPress={() => setTab(t)}>
            <Text style={[s.toggleText, tab === t && s.toggleTextActive]}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={visible}
        keyExtractor={e => e.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={Colors.accent} />}
        contentContainerStyle={visible.length === 0 ? s.emptyContainer : s.listPad}
        ListEmptyComponent={<Text style={s.emptyText}>No {tab} expenses</Text>}
        renderItem={({ item }) => (
          <View style={s.card}>
            <View style={s.row}>
              <Text style={s.cardTitle} numberOfLines={1}>{item.title}</Text>
              {!!item.category && <Text style={s.categoryTag}>{item.category}</Text>}
            </View>
            <View style={s.row}>
              <Text style={s.cardAmount}>{fmt(item.amount)}</Text>
              {tab === 'upcoming' ? (
                <TouchableOpacity style={s.markPaidBtn} onPress={() => markPaid(item.id)} disabled={markingId === item.id}>
                  {markingId === item.id
                    ? <ActivityIndicator size="small" color={Colors.green} />
                    : <Text style={s.markPaidText}>Mark Paid</Text>}
                </TouchableOpacity>
              ) : (
                <AppIcon name="checkmark-circle" size={18} color={Colors.green} />
              )}
            </View>
            <Text style={s.cardMeta}>Due {fmtDate(item.due_date)}</Text>
          </View>
        )}
      />

      <TouchableOpacity style={s.fab} onPress={() => setShowCreate(true)}>
        <AppIcon name="add" size={24} color="#fff" />
      </TouchableOpacity>

      <CreateExpenseSheet
        visible={showCreate}
        onClose={() => setShowCreate(false)}
        onSuccess={load}
      />
    </View>
  );
}

// ─── Cash Flow Panel ──────────────────────────────────────────────────────────

function CashFlowPanel() {
  const [data, setData] = useState<CashFlow | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    try {
      const res = await apiGet('/api/cashflow') as CashFlow;
      setData(res);
    } finally {
      if (pull) setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const sm = data?.summary;
  const kpis = sm ? [
    { label: "Today's Sales", value: fmt(sm.today_sales), icon: 'trending-up-outline' as const, color: Colors.green },
    { label: 'Clients Owe You', value: fmt(sm.clients_owe_you), icon: 'users-outline' as const, color: Colors.blue },
    { label: 'Bills to Pay', value: fmt(sm.bills_to_pay), icon: 'credit-card-outline' as const, color: Colors.red },
    { label: 'Profit MTD', value: fmt(sm.gross_profit_mtd), icon: 'chart-bar-outline' as const, color: Colors.accent },
  ] : [];

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={s.cfContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={Colors.accent} />}
    >
      {!data ? (
        <ActivityIndicator color={Colors.accent} style={{ marginTop: 40 }} />
      ) : (
        <>
          <View style={s.kpiGrid}>
            {kpis.map((k, i) => (
              <View key={i} style={s.kpiCard}>
                <AppIcon name={k.icon} size={20} color={k.color} />
                <Text style={[s.kpiValue, { color: k.color }]}>{k.value}</Text>
                <Text style={s.kpiLabel}>{k.label}</Text>
              </View>
            ))}
          </View>

          {(sm?.overdue_count ?? 0) > 0 && (
            <View style={s.alertCard}>
              <View style={s.alertHeader}>
                <AppIcon name="warning-outline" size={18} color={Colors.red} />
                <Text style={s.alertTitle}>
                  {sm!.overdue_count} Overdue Invoice{sm!.overdue_count > 1 ? 's' : ''} · {fmt(sm!.overdue_amount)}
                </Text>
              </View>
            </View>
          )}

          {(data.needs_attention?.length ?? 0) > 0 && (
            <>
              <Text style={s.sectionLabel}>Needs Attention</Text>
              {data.needs_attention.map((item, i) => (
                <View key={`${item.id}-${i}`} style={s.attentionRow}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={s.attentionLabel} numberOfLines={1}>
                      {item.client ?? item.title ?? item.id}
                    </Text>
                    <Text style={s.attentionType}>
                      {item.type === 'overdue_invoice' ? `${item.days_overdue ?? 0}d overdue` :
                       item.type === 'due_soon_invoice' ? `Due in ${item.days_until_due ?? 0}d` :
                       `Due in ${item.days_until_due ?? 0}d`}
                    </Text>
                  </View>
                  <Text style={s.attentionAmount}>{fmt(item.amount)}</Text>
                </View>
              ))}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

// ─── Finance Screen ───────────────────────────────────────────────────────────

type SubTab = 'invoices' | 'expenses' | 'cashflow';
const SUB_TABS: { key: SubTab; label: string }[] = [
  { key: 'invoices', label: 'Invoices' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'cashflow', label: 'Cash Flow' },
];

export default function FinanceScreen() {
  const insets = useSafeAreaInsets();
  const [sub, setSub] = useState<SubTab>('invoices');

  return (
    <View style={[s.root, { paddingTop: insets.top }]}>
      <View style={s.header}>
        <Text style={s.screenTitle}>Finance</Text>
      </View>

      <View style={s.subTabBar}>
        {SUB_TABS.map(t => (
          <TouchableOpacity key={t.key} style={s.subTab} onPress={() => setSub(t.key)}>
            <Text style={[s.subTabText, sub === t.key && s.subTabTextActive]}>{t.label}</Text>
            {sub === t.key && <View style={s.subTabLine} />}
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ flex: 1 }}>
        {sub === 'invoices' && <InvoicesPanel />}
        {sub === 'expenses' && <ExpensesPanel />}
        {sub === 'cashflow' && <CashFlowPanel />}
      </View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  header: { paddingHorizontal: 20, paddingVertical: 12 },
  screenTitle: { fontSize: 22, fontWeight: '700', color: Colors.text },

  // Sub-tab bar
  subTabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: Colors.surface2,
    paddingHorizontal: 20,
  },
  subTab: {
    marginRight: 24,
    paddingBottom: 10,
    position: 'relative',
    alignItems: 'center',
  },
  subTabText: { fontSize: 14, fontWeight: '500', color: Colors.text3 },
  subTabTextActive: { color: Colors.lime, fontWeight: '600' },
  subTabLine: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: Colors.lime,
    borderRadius: 1,
  },

  // Stats strip
  stripScroll: { flexGrow: 0 },
  stripRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 10 },
  statChip: {
    backgroundColor: Colors.surface,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
    minWidth: 80,
  },
  statValue: { fontSize: 16, fontWeight: '700', color: Colors.text },
  statLabel: { fontSize: 11, color: Colors.text3, marginTop: 2 },

  // Filter chips
  filterScroll: { flexGrow: 0 },
  filterRow: { flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.surface2,
    backgroundColor: Colors.surface,
  },
  chipActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  chipText: { fontSize: 13, color: Colors.text2, fontWeight: '500' },
  chipTextActive: { color: '#fff', fontWeight: '600' },

  // List
  listPad: { paddingHorizontal: 16, paddingBottom: 100 },
  emptyContainer: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: Colors.text3, fontSize: 14, marginTop: 40 },

  // Cards
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: Colors.text, flex: 1, marginRight: 8 },
  cardSub: { fontSize: 13, color: Colors.text3, marginBottom: 6 },
  cardAmount: { fontSize: 15, fontWeight: '700', color: Colors.lime },
  cardMeta: { fontSize: 12, color: Colors.text3 },
  categoryTag: {
    fontSize: 12,
    color: Colors.accent,
    backgroundColor: Colors.accent + '22',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },

  // FAB
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.accent,
    shadowOpacity: 0.5,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },

  // Modal sheet
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.surface2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, flex: 1, marginRight: 8 },
  sheetDesc: { fontSize: 14, color: Colors.text2, marginBottom: 8 },
  sheetAmount: { fontSize: 22, fontWeight: '800', color: Colors.lime },
  sheetMeta: { fontSize: 13, color: Colors.text3, marginBottom: 4 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text3,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  input: {
    backgroundColor: Colors.surface2,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
    fontSize: 15,
    marginBottom: 10,
  },
  btn: {
    backgroundColor: Colors.accent,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  btnDisabled: { opacity: 0.45 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  // Expense toggle
  toggle: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: Colors.surface,
    borderRadius: 10,
    padding: 4,
  },
  toggleBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  toggleBtnActive: { backgroundColor: Colors.accent },
  toggleText: { fontSize: 14, fontWeight: '500', color: Colors.text3 },
  toggleTextActive: { color: '#fff', fontWeight: '600' },

  // Mark paid
  markPaidBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.green,
  },
  markPaidText: { fontSize: 12, color: Colors.green, fontWeight: '600' },

  // Cash flow
  cfContent: { paddingHorizontal: 16, paddingBottom: 40, paddingTop: 8 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  kpiCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 16,
    width: '47%',
    gap: 6,
  },
  kpiValue: { fontSize: 18, fontWeight: '800' },
  kpiLabel: { fontSize: 12, color: Colors.text2 },
  alertCard: {
    backgroundColor: Colors.red + '15',
    borderRadius: 12,
    padding: 14,
    marginBottom: 20,
    borderLeftWidth: 3,
    borderLeftColor: Colors.red,
  },
  alertHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  alertTitle: { fontSize: 14, fontWeight: '700', color: Colors.red },
  alertRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  alertClient: { fontSize: 13, color: Colors.text2, flex: 1, marginRight: 8 },
  alertAmount: { fontSize: 13, fontWeight: '600', color: Colors.red },
  attentionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
  },
  attentionLabel: { fontSize: 14, color: Colors.text2 },
  attentionType: { fontSize: 11, color: Colors.text3, marginTop: 2 },
  attentionAmount: { fontSize: 14, fontWeight: '600', color: Colors.text },
});
