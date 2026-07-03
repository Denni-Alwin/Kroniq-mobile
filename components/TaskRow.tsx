import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Colors } from '@/constants';

export interface Task {
  id: string;
  title: string;
  client_name?: string;
  priority?: string;
  due_date?: string;
  status?: string;
  completed?: boolean;
}

interface TaskRowProps {
  task: Task;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

function getPriorityColor(priority?: string): string {
  switch (priority?.toLowerCase()) {
    case 'high':
      return Colors.red;
    case 'medium':
      return Colors.yellow;
    case 'low':
      return Colors.green;
    default:
      return Colors.text3;
  }
}

function formatDueDate(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function TaskRow({ task, onToggle, onDelete }: TaskRowProps) {
  const completed = task.completed || task.status === 'done' || task.status === 'completed';
  const priorityColor = getPriorityColor(task.priority);

  return (
    <TouchableOpacity
      style={styles.row}
      onLongPress={() => onDelete(task.id)}
      activeOpacity={0.7}
    >
      {/* Checkbox */}
      <TouchableOpacity
        style={[styles.checkbox, completed && styles.checkboxChecked]}
        onPress={() => onToggle(task.id)}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      >
        {completed && (
          <View style={styles.checkInner} />
        )}
      </TouchableOpacity>

      {/* Content */}
      <View style={styles.content}>
        <Text
          style={[styles.title, completed && styles.titleDone]}
          numberOfLines={2}
        >
          {task.title}
        </Text>
        <View style={styles.meta}>
          {task.client_name ? (
            <Text style={styles.client}>{task.client_name}</Text>
          ) : null}
          {task.priority ? (
            <View style={[styles.badge, { borderColor: priorityColor }]}>
              <Text style={[styles.badgeText, { color: priorityColor }]}>
                {task.priority}
              </Text>
            </View>
          ) : null}
          {task.due_date ? (
            <Text style={styles.dueDate}>{formatDueDate(task.due_date)}</Text>
          ) : null}
        </View>
      </View>

      {/* Delete hint */}
      <Text style={styles.deleteHint}>Hold</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 1,
    flexShrink: 0,
  },
  checkboxChecked: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accent,
  },
  checkInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 15,
    color: Colors.text,
    fontWeight: '500',
    marginBottom: 4,
  },
  titleDone: {
    textDecorationLine: 'line-through',
    color: Colors.text3,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  client: {
    fontSize: 12,
    color: Colors.text3,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  dueDate: {
    fontSize: 12,
    color: Colors.text3,
  },
  deleteHint: {
    fontSize: 10,
    color: Colors.text3,
    marginLeft: 8,
    alignSelf: 'center',
    opacity: 0.5,
  },
});
