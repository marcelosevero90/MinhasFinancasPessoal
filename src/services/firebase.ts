import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';

const FIREBASE_CONFIG_STORAGE_KEY = 'minhas_financas_firebase_config';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

const DEFAULT_FIREBASE_CONFIG: FirebaseWebConfig = {
  apiKey: 'AIzaSyAEZ9LWO2UyCh3-8ry3MH1wAjDCh6asZzg',
  authDomain: 'minhas-financas-severo.firebaseapp.com',
  projectId: 'minhas-financas-severo',
  storageBucket: 'minhas-financas-severo.firebasestorage.app',
  messagingSenderId: '1028571301837',
  appId: '1:1028571301837:web:1626d41d5e3c6551546684',
};

function getEnvFirebaseConfig(): FirebaseWebConfig | null {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  const apiKey = env?.VITE_FIREBASE_API_KEY?.trim();
  const authDomain = env?.VITE_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = env?.VITE_FIREBASE_PROJECT_ID?.trim();
  const appId = env?.VITE_FIREBASE_APP_ID?.trim();

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: env?.VITE_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
    messagingSenderId: env?.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
    appId,
  };
}

export function getStoredFirebaseConfig(): FirebaseWebConfig | null {
  const fromEnv = getEnvFirebaseConfig();
  if (fromEnv) return fromEnv;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FirebaseWebConfig>;
        if (parsed.apiKey && parsed.authDomain && parsed.projectId && parsed.appId) {
          return {
            apiKey: String(parsed.apiKey).trim(),
            authDomain: String(parsed.authDomain).trim(),
            projectId: String(parsed.projectId).trim(),
            storageBucket: parsed.storageBucket ? String(parsed.storageBucket).trim() : undefined,
            messagingSenderId: parsed.messagingSenderId ? String(parsed.messagingSenderId).trim() : undefined,
            appId: String(parsed.appId).trim(),
          };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_FIREBASE_CONFIG;
}

export function saveFirebaseConfig(config: FirebaseWebConfig | null): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (!config) {
        window.localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY);
      } else {
        window.localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify(config));
      }
    }
  } catch {
    // ignore
  }
}

export function parseFirebaseConfigText(raw: string): FirebaseWebConfig | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;

  // Tenta JSON direto primeiro
  try {
    const direct = JSON.parse(trimmed) as Partial<FirebaseWebConfig>;
    if (direct.apiKey && direct.authDomain && direct.projectId && direct.appId) {
      return {
        apiKey: String(direct.apiKey).trim(),
        authDomain: String(direct.authDomain).trim(),
        projectId: String(direct.projectId).trim(),
        storageBucket: direct.storageBucket ? String(direct.storageBucket).trim() : undefined,
        messagingSenderId: direct.messagingSenderId ? String(direct.messagingSenderId).trim() : undefined,
        appId: String(direct.appId).trim(),
      };
    }
  } catch {
    // Continua para parse de snippet JS do Firebase Console
  }

  const extractField = (key: string): string => {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    return trimmed.match(regex)?.[1]?.trim() ?? '';
  };

  const apiKey = extractField('apiKey');
  const authDomain = extractField('authDomain');
  const projectId = extractField('projectId');
  const appId = extractField('appId');

  if (!apiKey || !authDomain || !projectId || !appId) {
    return null;
  }

  const storageBucket = extractField('storageBucket');
  const messagingSenderId = extractField('messagingSenderId');

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: storageBucket || undefined,
    messagingSenderId: messagingSenderId || undefined,
    appId,
  };
}

export function isFirebaseConfigured(): boolean {
  return Boolean(getStoredFirebaseConfig());
}

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

export function getFirebaseServices(): FirebaseServices | null {
  const config = getStoredFirebaseConfig();
  if (!config) return null;

  const existing = getApps()[0];
  const app = existing ?? initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  return { app, auth, db };
}
