import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '@/constants';

export interface Activity {
  id: string;
  activity_name: string;
  client_name?: string;
  date?: string;
  hours?: number;
  activity_type?: string;
}

interface ActivityRowProps {
  activity: Activity;
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

export default function ActivityRow({ activity }: ActivityRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <View style={styles.dot} />
        <View style={styles.textGroup}>
          <Text style={styles.name} numberOfLines={1}>
            {activity.activity_name}
          </Text>
          {activity.client_name ? (
            <Text style={styles.client} numberOfLines={1}>
              {activity.client_name}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.right}>
        <Text style={styles.date}>{formatDate(activity.date)}</Text>
        {activity.hours != null ? (
          <Text style={styles.hours}>{activity.hours}h</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.green,
    marginRight: 12,
    flexShrink: 0,
  },
  textGroup: {
    flex: 1,
  },
  name: {
    fontSize: 14,
    color: Colors.text,
    fontWeight: '500',
  },
  client: {
    fontSize: 12,
    color: Colors.text3,
    marginTop: 2,
  },
  right: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  date: {
    fontSize: 12,
    color: Colors.text3,
  },
  hours: {
    fontSize: 11,
    color: Colors.text2,
    marginTop: 2,
  },
});
