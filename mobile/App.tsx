import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';

const STORAGE_KEY = 'fittrack_server_url';
const ENV_DEFAULT_URL = String(Constants.expoConfig?.extra?.defaultAppUrl || '').trim();

function normalizeUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export default function App() {
  const webViewRef = useRef<any>(null);
  const [serverUrl, setServerUrl] = useState<string>('');
  const [draftUrl, setDraftUrl] = useState<string>('');
  const [booting, setBooting] = useState(true);
  const [showSetup, setShowSetup] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>('');
  const [inputError, setInputError] = useState<string>('');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        const resolved = saved || ENV_DEFAULT_URL;
        if (resolved) {
          setServerUrl(resolved);
          setDraftUrl(resolved);
          setShowSetup(false);
        } else {
          setShowSetup(true);
        }
      })
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack && !showSetup) {
        webViewRef.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack, showSetup]);

  const handleSaveUrl = async () => {
    const clean = normalizeUrl(draftUrl);
    if (!clean || !/^https?:\/\/[^/\s]+/i.test(clean)) {
      setInputError('Enter a valid URL (e.g. https://fittrack.up.railway.app)');
      return;
    }
    setInputError('');
    await AsyncStorage.setItem(STORAGE_KEY, clean);
    setLoadError('');
    setLoading(true);
    setServerUrl(clean);
    setShowSetup(false);
  };

  if (booting) {
    return (
      <View style={styles.centerScreen}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color="#22c55e" />
      </View>
    );
  }

  if (showSetup || !serverUrl) {
    return (
      <SafeAreaView style={styles.setupScreen}>
        <StatusBar style="light" />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.setupInner}
        >
          <View style={styles.logoBox}>
            <Text style={styles.logoMark}>FT</Text>
          </View>
          <Text style={styles.brandTitle}>
            FIT<Text style={styles.brandAccent}>TRACK</Text>
          </Text>
          <Text style={styles.brandSubtitle}>
            Gym Management & Fitness Tracking Mobile App
          </Text>

          <View style={styles.card}>
            <Text style={styles.label}>DEPLOYED SERVER URL</Text>
            <TextInput
              style={styles.input}
              placeholder="https://your-fittrack-app.up.railway.app"
              placeholderTextColor="#64748b"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              value={draftUrl}
              onChangeText={(t) => {
                setDraftUrl(t);
                setInputError('');
              }}
            />
            {inputError ? <Text style={styles.errorText}>{inputError}</Text> : null}

            <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveUrl} activeOpacity={0.85}>
              <Text style={styles.primaryBtnText}>Connect & Open FitTrack</Text>
            </TouchableOpacity>

            <Text style={styles.hint}>
              Tip: Deploy the FitTrack GitHub repo to Railway or Render and paste the HTTPS URL here.
              For same-Wi-Fi testing, use http://YOUR-PC-IP:4000.
            </Text>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.webContainer}>
      <StatusBar style="light" />

      {loadError ? (
        <View style={styles.errorScreen}>
          <Text style={styles.errorTitle}>Unable to Reach FitTrack</Text>
          <Text style={styles.errorBody}>{serverUrl}</Text>
          <Text style={styles.errorHint}>{loadError}</Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => {
              setLoadError('');
              setLoading(true);
              webViewRef.current?.reload();
            }}
          >
            <Text style={styles.primaryBtnText}>Retry Connection</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => setShowSetup(true)}>
            <Text style={styles.secondaryBtnText}>Change Server URL</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <WebView
          ref={webViewRef}
          source={{ uri: serverUrl }}
          style={styles.webView}
          javaScriptEnabled
          domStorageEnabled
          pullToRefreshEnabled
          startInLoadingState
          onNavigationStateChange={(nav: { canGoBack: boolean }) => setCanGoBack(nav.canGoBack)}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onError={(e: { nativeEvent?: { description?: string } }) => {
            setLoading(false);
            setLoadError(e.nativeEvent?.description || 'Check your internet connection or server URL.');
          }}
          renderLoading={() => (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color="#22c55e" />
              <Text style={styles.loadingLabel}>Loading FitTrack...</Text>
            </View>
          )}
        />
      )}

      {loading && !loadError ? (
        <View style={styles.topLoaderBar} pointerEvents="none" />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centerScreen: {
    flex: 1,
    backgroundColor: '#060809',
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupScreen: {
    flex: 1,
    backgroundColor: '#060809',
  },
  setupInner: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logoBox: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#22c55e',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 16,
  },
  logoMark: {
    fontSize: 28,
    fontWeight: '900',
    color: '#060809',
  },
  brandTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  brandAccent: {
    color: '#4ade80',
  },
  brandSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 28,
  },
  card: {
    backgroundColor: '#0f1419',
    borderWidth: 1,
    borderColor: '#222c37',
    borderRadius: 20,
    padding: 20,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#94a3b8',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#0a0d10',
    borderWidth: 1,
    borderColor: '#222c37',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#f8fafc',
    marginBottom: 12,
  },
  primaryBtn: {
    backgroundColor: '#22c55e',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#060809',
    fontWeight: '800',
    fontSize: 15,
  },
  secondaryBtn: {
    backgroundColor: '#141a21',
    borderWidth: 1,
    borderColor: '#222c37',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginTop: 12,
  },
  secondaryBtnText: {
    color: '#e2e8f0',
    fontWeight: '700',
    fontSize: 14,
  },
  hint: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
    marginTop: 14,
    textAlign: 'center',
  },
  errorText: {
    color: '#fb7185',
    fontSize: 12,
    marginBottom: 8,
  },
  webContainer: {
    flex: 1,
    backgroundColor: '#060809',
  },
  webView: {
    flex: 1,
    backgroundColor: '#060809',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#060809',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingLabel: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
  },
  topLoaderBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#22c55e',
  },
  errorScreen: {
    flex: 1,
    backgroundColor: '#060809',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 8,
  },
  errorBody: {
    fontSize: 13,
    color: '#4ade80',
    textAlign: 'center',
    marginBottom: 8,
  },
  errorHint: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 24,
  },
});
