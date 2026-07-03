import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants';
import { useAuth } from '@/context/AuthContext';
import { apiGet, apiPatch, setApiServerUrl, getServerUrl } from '@/lib/api';
import { Storage } from '@/lib/storage';

function getInitials(user: { name?: string; first_name?: string; last_name?: string; email?: string } | null): string {
  if (!user) return 'U';
  if (user.first_name && user.last_name) {
    return `${user.first_name[0]}${user.last_name[0]}`.toUpperCase();
  }
  if (user.name) {
    const parts = user.name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0][0]?.toUpperCase() ?? 'U';
  }
  if (user.email) return user.email[0].toUpperCase();
  return 'U';
}

function getDisplayName(user: { name?: string; first_name?: string; last_name?: string } | null): string {
  if (!user) return '';
  if (user.first_name && user.last_name) return `${user.first_name} ${user.last_name}`;
  return user.name ?? '';
}

interface UserLike {
  name?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

interface TenantLike {
  business_name?: string;
  name?: string;
  industry?: string;
  location?: string;
}

export default function SettingsScreen() {
  const { user, tenant, logout } = useAuth();
  const insets = useSafeAreaInsets();

  const typedUser = user as UserLike | null;
  const typedTenant = tenant as TenantLike | null;

  // Profile state
  const [profileName, setProfileName] = useState(getDisplayName(typedUser));
  const [profileEmail] = useState(typedUser?.email ?? '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  // Server state
  const [serverUrl, setServerUrl] = useState(getServerUrl());
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionMsg, setConnectionMsg] = useState('');
  const [connectionOk, setConnectionOk] = useState<boolean | null>(null);

  // Password state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwOk, setPwOk] = useState<boolean | null>(null);

  useEffect(() => {
    Storage.getServerUrl().then(setServerUrl);
  }, []);

  async function saveProfile() {
    if (!profileName.trim()) {
      setProfileMsg('Name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    setProfileMsg('');
    try {
      await apiPatch('/api/auth/profile', { name: profileName.trim() });
      setProfileMsg('Profile updated successfully.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update profile';
      setProfileMsg(message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function testConnection() {
    setTestingConnection(true);
    setConnectionMsg('');
    setConnectionOk(null);
    try {
      setApiServerUrl(serverUrl.trim());
      await apiGet('/api/health');
      setConnectionOk(true);
      setConnectionMsg('Connected successfully!');
    } catch {
      setConnectionOk(false);
      setConnectionMsg('Connection failed. Check the server URL.');
    } finally {
      setTestingConnection(false);
    }
  }

  async function saveServerUrl() {
    setApiServerUrl(serverUrl.trim());
    await Storage.setServerUrl(serverUrl.trim());
    setConnectionMsg('Server URL saved.');
    setConnectionOk(true);
  }

  async function changePassword() {
    if (!currentPw || !newPw || !confirmPw) {
      setPwMsg('Please fill in all password fields.');
      setPwOk(false);
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg('New passwords do not match.');
      setPwOk(false);
      return;
    }
    if (newPw.length < 6) {
      setPwMsg('New password must be at least 6 characters.');
      setPwOk(false);
      return;
    }
    setSavingPw(true);
    setPwMsg('');
    setPwOk(null);
    try {
      await apiPatch('/api/auth/change-password', {
        current_password: currentPw,
        new_password: newPw,
      });
      setPwMsg('Password updated successfully.');
      setPwOk(true);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to update password';
      setPwMsg(message);
      setPwOk(false);
    } finally {
      setSavingPw(false);
    }
  }

  const businessName = typedTenant?.business_name ?? typedTenant?.name ?? '';

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Settings</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* User Card */}
        <View style={styles.userCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(typedUser)}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={styles.userName}>{getDisplayName(typedUser)}</Text>
            <Text style={styles.userEmail}>{typedUser?.email}</Text>
            {businessName ? (
              <Text style={styles.userBusiness}>{businessName}</Text>
            ) : null}
          </View>
        </View>

        {/* Profile Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Profile</Text>
          <View style={styles.card}>
            <Text style={styles.fieldLabel}>Display Name</Text>
            <TextInput
              style={styles.input}
              value={profileName}
              onChangeText={setProfileName}
              placeholder="Your name"
              placeholderTextColor={Colors.text3}
            />
            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput
              style={[styles.input, styles.inputDisabled]}
              value={profileEmail}
              editable={false}
              placeholderTextColor={Colors.text3}
            />
            {profileMsg !== '' && (
              <Text style={[styles.msgText, { color: profileMsg.includes('success') ? Colors.green : Colors.red }]}>
                {profileMsg}
              </Text>
            )}
            <TouchableOpacity
              style={[styles.btn, savingProfile && styles.btnDisabled]}
              onPress={saveProfile}
              disabled={savingProfile}
            >
              {savingProfile ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.btnText}>Save Profile</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Server Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Server</Text>
          <View style={styles.card}>
            <Text style={styles.fieldLabel}>Server URL</Text>
            <TextInput
              style={styles.input}
              value={serverUrl}
              onChangeText={setServerUrl}
              placeholder="http://192.168.1.x:5000"
              placeholderTextColor={Colors.text3}
              autoCapitalize="none"
              keyboardType="url"
              autoCorrect={false}
            />
            {connectionMsg !== '' && (
              <View style={styles.connectionMsgRow}>
                <Ionicons
                  name={connectionOk ? 'checkmark-circle' : 'alert-circle'}
                  size={16}
                  color={connectionOk ? Colors.green : Colors.red}
                />
                <Text
                  style={[
                    styles.msgText,
                    { color: connectionOk ? Colors.green : Colors.red, marginLeft: 6 },
                  ]}
                >
                  {connectionMsg}
                </Text>
              </View>
            )}
            <View style={styles.rowBtns}>
              <TouchableOpacity
                style={[styles.btn, styles.btnOutline, styles.btnFlex, testingConnection && styles.btnDisabled]}
                onPress={testConnection}
                disabled={testingConnection}
              >
                {testingConnection ? (
                  <ActivityIndicator color={Colors.accent} size="small" />
                ) : (
                  <Text style={styles.btnOutlineText}>Test</Text>
                )}
              </TouchableOpacity>
              <View style={{ width: 10 }} />
              <TouchableOpacity
                style={[styles.btn, styles.btnFlex]}
                onPress={saveServerUrl}
              >
                <Text style={styles.btnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Business Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Business</Text>
          <View style={styles.card}>
            <View style={styles.readOnlyRow}>
              <Text style={styles.readOnlyLabel}>Business Name</Text>
              <Text style={styles.readOnlyValue}>{businessName || '—'}</Text>
            </View>
            <View style={styles.readOnlyRow}>
              <Text style={styles.readOnlyLabel}>Industry</Text>
              <Text style={styles.readOnlyValue}>{typedTenant?.industry || '—'}</Text>
            </View>
            <View style={[styles.readOnlyRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.readOnlyLabel}>Location</Text>
              <Text style={styles.readOnlyValue}>{typedTenant?.location || '—'}</Text>
            </View>
            <Text style={styles.readOnlyHint}>
              Business settings can be managed in the web app.
            </Text>
          </View>
        </View>

        {/* Security Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Security</Text>
          <View style={styles.card}>
            <Text style={styles.fieldLabel}>Current Password</Text>
            <TextInput
              style={styles.input}
              value={currentPw}
              onChangeText={setCurrentPw}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor={Colors.text3}
            />
            <Text style={styles.fieldLabel}>New Password</Text>
            <TextInput
              style={styles.input}
              value={newPw}
              onChangeText={setNewPw}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor={Colors.text3}
            />
            <Text style={styles.fieldLabel}>Confirm New Password</Text>
            <TextInput
              style={styles.input}
              value={confirmPw}
              onChangeText={setConfirmPw}
              secureTextEntry
              placeholder="••••••••"
              placeholderTextColor={Colors.text3}
            />
            {pwMsg !== '' && (
              <Text style={[styles.msgText, { color: pwOk ? Colors.green : Colors.red }]}>
                {pwMsg}
              </Text>
            )}
            <TouchableOpacity
              style={[styles.btn, savingPw && styles.btnDisabled]}
              onPress={changePassword}
              disabled={savingPw}
            >
              {savingPw ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.btnText}>Update Password</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Sign Out */}
        <TouchableOpacity style={styles.signOutBtn} onPress={logout} activeOpacity={0.8}>
          <Ionicons name="log-out-outline" size={18} color={Colors.red} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colors.text,
  },
  scrollContent: {
    padding: 20,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 24,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.text,
  },
  userEmail: {
    fontSize: 13,
    color: Colors.text3,
    marginTop: 2,
  },
  userBusiness: {
    fontSize: 12,
    color: Colors.accent,
    marginTop: 3,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text3,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
  },
  fieldLabel: {
    fontSize: 12,
    color: Colors.text3,
    marginBottom: 5,
    fontWeight: '500',
  },
  input: {
    backgroundColor: Colors.surface2,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: Colors.text,
    fontSize: 14,
    marginBottom: 14,
  },
  inputDisabled: {
    opacity: 0.6,
  },
  btn: {
    backgroundColor: Colors.accent,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnFlex: {
    flex: 1,
  },
  btnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.accent,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  btnOutlineText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.accent,
  },
  rowBtns: {
    flexDirection: 'row',
    marginTop: 4,
  },
  msgText: {
    fontSize: 13,
    marginBottom: 10,
  },
  connectionMsgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  readOnlyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  readOnlyLabel: {
    fontSize: 14,
    color: Colors.text2,
  },
  readOnlyValue: {
    fontSize: 14,
    color: Colors.text,
    fontWeight: '500',
  },
  readOnlyHint: {
    fontSize: 12,
    color: Colors.text3,
    marginTop: 10,
    lineHeight: 16,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.red,
    paddingVertical: 14,
    gap: 8,
    marginTop: 8,
    backgroundColor: 'rgba(255,91,91,0.06)',
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.red,
  },
});
