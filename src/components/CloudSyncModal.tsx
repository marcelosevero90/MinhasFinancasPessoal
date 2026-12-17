import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  LogOut,
  RefreshCw,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import { CloudSyncStatus, CloudUserInfo } from '../hooks/useFinanceData';
import { parseBackupJSON } from '../services/storage';
import { AppData } from '../types/finance';
import { NativeDialog } from './NativeDialog';

interface CloudSyncModalProps {
  open: boolean;
  onClose: () => void;
  cloudConfigured: boolean;
  cloudUser: CloudUserInfo | null;
  cloudStatus: CloudSyncStatus;
  cloudError: string;
  onConfigureFirebase: (configText: string) => boolean;
  onClearFirebaseConfig: () => void;
  onSignIn: (email: string, password: string) => Promise<void>;
  onCreateAccount: (email: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onPushToCloud: (overrideData?: AppData) => Promise<void>;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  open,
  onClose,
  cloudConfigured,
  cloudUser,
  cloudStatus,
  cloudError,
  onConfigureFirebase,
  onClearFirebaseConfig,
  onSignIn,
  onCreateAccount,
  onSignOut,
  onPushToCloud,
}) => {
  const [configDraft, setConfigDraft] = useState('');
  const [configError, setConfigError] = useState('');

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const backupInputRef = useRef<HTMLInputElement>(null);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setConfigError('');
    const ok = onConfigureFirebase(configDraft);
    if (!ok) {
      setConfigError(
        'Não foi possível identificar apiKey, authDomain, projectId e appId. Cole o objeto firebaseConfig completo do Firebase Console.',
      );
      return;
    }
    setConfigDraft('');
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!email.trim() || password.length < 6) {
      setFormError('Informe um e-mail válido e senha com pelo menos 6 caracteres.');
      return;
    }
    setSubmitting(true);
    try {
      if (authMode === 'login') {
        await onSignIn(email, password);
      } else {
        await onCreateAccount(email, password);
      }
      setPassword('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportAndPush = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setSubmitting(true);
    try {
      const text = await file.text();
      const parsed = parseBackupJSON(text);
      await onPushToCloud(parsed);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Arquivo inválido ou erro ao enviar para a nuvem.',
      );
    } finally {
      e.target.value = '';
      setSubmitting(false);
    }
  };

  const handlePushCurrent = async () => {
    setFormError('');
    setSubmitting(true);
    try {
      await onPushToCloud();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao enviar dados para a nuvem.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusInfo = (() => {
    switch (cloudStatus) {
      case 'synced':
        return { label: 'Sincronizado em tempo real', color: 'var(--success)', icon: <CheckCircle2 size={16} /> };
      case 'connecting':
        return { label: 'Conectando ao Firestore...', color: 'var(--primary)', icon: <RefreshCw size={16} /> };
      case 'empty_cloud':
        return { label: 'Nuvem vazia (aguardando carga inicial)', color: 'var(--warning)', icon: <AlertTriangle size={16} /> };
      case 'error':
        return { label: 'Erro na sincronização', color: 'var(--danger)', icon: <CloudOff size={16} /> };
      case 'offline':
        return { label: 'Desconectado', color: 'var(--text-soft)', icon: <CloudOff size={16} /> };
      default:
        return { label: 'Firebase não configurado', color: 'var(--text-soft)', icon: <Settings size={16} /> };
    }
  })();

  return (
    <NativeDialog open={open} onClose={onClose} labelledBy="cloud-sync-title">
      <div className="dialog-head">
        <h2 id="cloud-sync-title" className="dialog-title">
          <Cloud size={19} className="text-primary" style={{ marginRight: '0.4rem', verticalAlign: 'text-bottom' }} />
          Sincronização na Nuvem (Firebase)
        </h2>
        <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Fechar janela">
          <X size={18} />
        </button>
      </div>

      <div className="dialog-body">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.6rem 0.8rem',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--surface-muted)',
            fontSize: '0.86rem',
            fontWeight: 700,
            color: statusInfo.color,
          }}
        >
          {statusInfo.icon}
          <span>{statusInfo.label}</span>
          {cloudUser?.email && (
            <span style={{ marginLeft: 'auto', color: 'var(--text-soft)', fontWeight: 500, fontSize: '0.8rem' }}>
              {cloudUser.email}
            </span>
          )}
        </div>

        {!cloudConfigured ? (
          <form onSubmit={handleSaveConfig} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Cole abaixo o bloco <code>firebaseConfig</code> gerado no Firebase Console (Configurações do Projeto → Seus apps → Web) para ativar a sincronização em tempo real entre os dois celulares.
            </p>
            <div className="form-field">
              <label htmlFor="firebase-config-input" className="form-label">
                Configuração Web do Firebase (JSON ou JS)
              </label>
              <textarea
                id="firebase-config-input"
                className="input"
                rows={6}
                autoFocus
                placeholder={'{\n  "apiKey": "...",\n  "authDomain": "...",\n  "projectId": "...",\n  "appId": "..."\n}'}
                value={configDraft}
                onChange={(e) => {
                  setConfigDraft(e.target.value);
                  if (configError) setConfigError('');
                }}
              />
            </div>
            {configError && (
              <div className="text-danger" role="alert" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                {configError}
              </div>
            )}
            <div className="dialog-foot" style={{ padding: 0, border: 0 }}>
              <button type="submit" className="btn btn-primary">
                Salvar configuração Firebase
              </button>
            </div>
          </form>
        ) : !cloudUser ? (
          <form onSubmit={(e) => void handleAuthSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Use o <strong>mesmo e-mail e senha da família</strong> nos dois celulares. Qualquer lançamento ou baixa feita em um aparelho aparecerá automaticamente no outro.
            </p>

            <div className="pills-row" role="group" aria-label="Modo de acesso">
              <button
                type="button"
                className="pill"
                aria-pressed={authMode === 'login'}
                onClick={() => {
                  setAuthMode('login');
                  setFormError('');
                }}
              >
                Entrar na conta
              </button>
              <button
                type="button"
                className="pill"
                aria-pressed={authMode === 'register'}
                onClick={() => {
                  setAuthMode('register');
                  setFormError('');
                }}
              >
                Criar conta da família
              </button>
            </div>

            <div className="form-field">
              <label htmlFor="cloud-email" className="form-label">E-mail</label>
              <input
                id="cloud-email"
                type="email"
                className="input"
                autoFocus
                placeholder="familia@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div className="form-field">
              <label htmlFor="cloud-password" className="form-label">Senha (mínimo 6 caracteres)</label>
              <input
                id="cloud-password"
                type="password"
                className="input"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
              />
            </div>

            {(formError || cloudError) && (
              <div className="text-danger" role="alert" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                {formError || cloudError}
              </div>
            )}

            <div className="dialog-foot" style={{ padding: 0, border: 0, justifyContent: 'space-between' }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onClearFirebaseConfig}
                title="Trocar projeto Firebase configurado manualmente"
              >
                Trocar config
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting
                  ? 'Conectando...'
                  : authMode === 'login'
                    ? 'Entrar e Sincronizar'
                    : 'Criar Conta e Conectar'}
              </button>
            </div>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {cloudStatus === 'empty_cloud' && (
              <div
                style={{
                  background: 'var(--warning-soft)',
                  padding: '0.85rem',
                  borderRadius: 'var(--radius-sm)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                }}
              >
                <strong className="text-warning" style={{ fontSize: '0.9rem' }}>
                  Sua nuvem ainda está vazia
                </strong>
                <p style={{ margin: 0, fontSize: '0.85rem' }}>
                  Para não perder nenhum dado atualizado, importe o arquivo <code>minhas-financas-backup-2026-12.json</code> da sua esposa como carga inicial oficial, ou envie os dados atuais deste aparelho.
                </p>
              </div>
            )}

            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              className="visually-hidden"
              onChange={(e) => void handleImportAndPush(e)}
            />

            <button
              type="button"
              className="btn btn-primary"
              disabled={submitting}
              onClick={() => backupInputRef.current?.click()}
            >
              <Upload size={17} />
              <span>
                {cloudStatus === 'empty_cloud'
                  ? 'Importar Backup (.json) e Enviar para Nuvem'
                  : 'Importar Backup (.json) e Atualizar Nuvem'}
              </span>
            </button>

            <button
              type="button"
              className="btn"
              disabled={submitting}
              onClick={() => void handlePushCurrent()}
            >
              <RefreshCw size={17} />
              <span>
                {cloudStatus === 'empty_cloud'
                  ? 'Enviar dados atuais deste aparelho para Nuvem'
                  : 'Forçar reenvio completo para Nuvem'}
              </span>
            </button>

            {(formError || cloudError) && (
              <div className="text-danger" role="alert" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                {formError || cloudError}
              </div>
            )}

            <div className="dialog-foot" style={{ padding: 0, border: 0, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-soft-danger btn-sm"
                disabled={submitting}
                onClick={() => void onSignOut()}
              >
                <LogOut size={15} />
                <span>Sair da conta</span>
              </button>
            </div>
          </div>
        )}

        <p
          style={{
            margin: '0.25rem 0 0',
            paddingTop: '0.65rem',
            borderTop: '1px solid var(--border)',
            fontSize: '0.76rem',
            color: 'var(--text-soft)',
          }}
        >
          Projeto Firebase: <strong>minhas-financas-severo</strong> • Conta vinculada:{' '}
          <strong>caic.cinema.app@gmail.com</strong>
        </p>
      </div>
    </NativeDialog>
  );
};
