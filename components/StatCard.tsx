import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '@/constants';

interface StatCardProps {
  value: string | number;
  label: string;
  sub?: string;
  color: string;
}

export default function StatCard({ value, label, sub, color }: StatCardProps) {
  return (
    <View style={styles.card}>
      <Text style={[styles.value, { color }]}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
      {sub ? <Text style={styles.sub}>{sub}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 16,
    minHeight: 80,
    justifyContent: 'center',
  },
  value: {
    fontSize: 24,
    fontWeight: 'bold',
    fontVariant: ['tabular-nums'],
    marginBottom: 4,
  },
  label: {
    fontSize: 12,
    color: Colors.text2,
    fontWeight: '500',
  },
  sub: {
    fontSize: 11,
    color: Colors.text3,
    marginTop: 2,
  },
});
