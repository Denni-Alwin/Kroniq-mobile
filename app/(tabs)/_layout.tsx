import { Tabs } from 'expo-router';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Easing } from 'react-native';
import { AppIcon } from '@/components/AppIcon';
import { useEffect, useRef, useState } from 'react';
import { Colors } from '@/constants';
import { Storage } from '@/lib/storage';
import { apiGet } from '@/lib/api';
import { requestNotificationPermission, scheduleReminders, type Reminder } from '@/lib/notifications';
import { playReminderSound } from '@/lib/sound';
import * as Notifications from 'expo-notifications';

// Ping Flask every 30s; null = first check still pending
function useServerOnline(): boolean | null {
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;

    async function check() {
      try {
        const url = await Storage.getServerUrl();
        const controller = new AbortController();
        const tid = setTimeout(() => controller.abort(), 4000);
        try {
          await fetch(`${url}/api/health`, { signal: controller.signal });
          if (mounted) setOnline(true);
        } catch {
          if (mounted) setOnline(false);
        } finally {
          clearTimeout(tid);
        }
      } catch {
        if (mounted) setOnline(false);
      }
    }

    check();
    const id = setInterval(check, 30000);
    return () => { mounted = false; clearInterval(id); };
  }, []);

  return online;
}

// LED indicator: lime blink when online, solid red when offline, dim grey when unknown
function StatusDot({ isOnline }: { isOnline: boolean | null }) {
  const brightness = useRef(new Animated.Value(1)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    loopRef.current?.stop();
    brightness.setValue(1);

    if (isOnline !== true) return;

    // LED heartbeat: full → dim → full → long pause, like a status LED
    loopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(brightness, {
          toValue: 0.15,
          duration: 350,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(brightness, {
          toValue: 1,
          duration: 350,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.delay(1600),
      ])
    );
    loopRef.current.start();
    return () => loopRef.current?.stop();
  }, [isOnline]);

  const color =
    isOnline === true  ? Colors.lime :
    isOnline === false ? Colors.red  :
    '#55585F';

  return (
    <Animated.View
      style={[styles.ledDot, { backgroundColor: color, opacity: brightness }]}
    />
  );
}

function AskTabButton({ onPress, accessibilityState }: {
  onPress?: () => void;
  accessibilityState?: { selected?: boolean };
}) {
  const active = accessibilityState?.selected ?? false;
  const isOnline = useServerOnline();

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.82} style={styles.askWrapper}>
      <View style={styles.askBtn}>
        <AppIcon name="chatbox-outline" size={28} color={Colors.lime} />
        <StatusDot isOnline={isOnline} />
      </View>
      <Text style={[styles.askLabel, active && styles.askLabelActive]}>Ask</Text>
    </TouchableOpacity>
  );
}

function useNotificationSetup() {
  useEffect(() => {
    let mounted = true;

    async function setup() {
      const granted = await requestNotificationPermission();
      if (!granted || !mounted) return;
      try {
        const reminders = await apiGet('/api/reminders') as Reminder[];
        if (mounted) await scheduleReminders(reminders);
      } catch {
        // silently ignore — notifications are best-effort
      }
    }

    setup();

    // Play reminder sound when a notification fires while app is foregrounded
    const sub = Notifications.addNotificationReceivedListener(() => {
      playReminderSound();
    });

    // Re-schedule every 15 min to pick up new reminders
    const id = setInterval(setup, 15 * 60 * 1000);
    return () => { mounted = false; clearInterval(id); sub.remove(); };
  }, []);
}

export default function TabsLayout() {
  useNotificationSetup();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.lime,
        tabBarInactiveTintColor: Colors.text2,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Today',
          tabBarIcon: ({ focused }) => (
            <AppIcon name={focused ? 'home' : 'home-outline'} size={22} color={focused ? Colors.lime : Colors.text2} />
          ),
        }}
      />

      <Tabs.Screen
        name="tasks"
        options={{
          title: 'Tasks',
          tabBarIcon: ({ focused }) => (
            <AppIcon name={focused ? 'list' : 'list-outline'} size={22} color={focused ? Colors.lime : Colors.text2} />
          ),
        }}
      />

      {/* CENTER — Ask / Assistant */}
      <Tabs.Screen
        name="assistant"
        options={{
          title: 'Ask',
          tabBarButton: (props) => (
            <AskTabButton
              onPress={props.onPress as () => void}
              accessibilityState={props.accessibilityState}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="inventory"
        options={{
          title: 'Stock',
          tabBarIcon: ({ focused }) => (
            <AppIcon name={focused ? 'cube' : 'cube-outline'} size={22} color={focused ? Colors.lime : Colors.text2} />
          ),
        }}
      />

      <Tabs.Screen
        name="finance"
        options={{
          title: 'Finance',
          tabBarIcon: ({ focused }) => (
            <AppIcon name="banknotes-outline" size={22} color={focused ? Colors.lime : Colors.text2} />
          ),
        }}
      />

      <Tabs.Screen name="memory" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.surface,
    borderTopColor: Colors.border,
    borderTopWidth: 1,
    // Tall enough to give the lifted button room without overlapping content
    height: 80,
    paddingBottom: 14,
    paddingTop: 10,
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '600',
  },

  askWrapper: {
    width: 68,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    paddingBottom: 4,
  },

  askBtn: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: Colors.surfaceDark,
    justifyContent: 'center',
    alignItems: 'center',
    // Reduced lift so button doesn't overlap composer above tab bar
    marginTop: -18,
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.36,
    shadowRadius: 20,
    elevation: 14,
  },

  askLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.text3,
  },
  askLabelActive: {
    color: Colors.lime,
  },

  // LED dot — top-right corner, animates opacity only (blink, no scale)
  ledDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.surfaceDark,
  },
});
