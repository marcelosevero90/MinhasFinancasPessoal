import React, { useRef, useState } from 'react';
import { CalendarRange, CloudUpload, Copy, Download, FileSpreadsheet, Link2, RotateCcw, Trash, Upload, X } from 'lucide-react';
import {
  APPS_SCRIPT_TEMPLATE,
  loadGoogleSheetsConfig,
  saveGoogleSheetsConfig,
  syncToGoogleSheets,
} from '../services/googleSheetsSync';
import { exportBackupJSON, exportMonthCSV, parseBackupJSON } from '../services/storage';
import { AppData, MonthData } from '../types/finance';
import { formatMonthLabel } from '../utils/currency';
import { NativeDialog } from './NativeDialog';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  appData: AppData;
  currentMonth: MonthData;
  onImport: (data: AppData) => void;
  onCopyPreviousMonth: () => void;
  onOpenReplicateModal: () => void;
  onRestoreDefaults: () => void;
  onReloadSeedPlanilha: () => void;
  onResetMonth: () => void;
  onNotify: (msg: string) => void;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const BackupModal: React.FC<BackupModalProps> = ({
  open,
  onClose,
  appData,
  currentMonth,
  onImport,
  onCopyPreviousMonth,
  onOpenReplicateModal,
  onRestoreDefaults,
  onReloadSeedPlanilha,
  onResetMonth,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmReloadSeed, setConfirmReloadSeed] = useState(false);

  const [sheetsConfig, setSheetsConfig] = useState(() => loadGoogleSheetsConfig());
  const [showSheetsConfig, setShowSheetsConfig] = useState(() => !loadGoogleSheetsConfig().webAppUrl);
  const [syncingSheets, setSyncingSheets] = useState(false);
  const [sheetsError, setSheetsError] = useState('');

  const handleSaveSheetsConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveGoogleSheetsConfig(sheetsConfig);
    setSheetsError('');
    if (sheetsConfig.webAppUrl.trim()) {
      setShowSheetsConfig(false);
      onNotify('Conexão com Google Sheets salva!');
    } else {
      onNotify('URL do Google Sheets removida.');
    }
  };

  const handleSyncSheets = async () => {
    setSheetsError('');
    setSyncingSheets(true);
    try {
      const res = await syncToGoogleSheets(sheetsConfig, appData);
      onNotify(`Planilha atualizada! ${res.monthsCount} meses (${res.rowsCount} linhas) replicados.`);
    } catch (err) {
      setSheetsError(err instanceof Error ? err.message : 'Erro ao replicar para a planilha.');
    } finally {
      setSyncingSheets(false);
    }
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
      onNotify('Código do Apps Script copiado! Cole em Extensões > Apps Script na planilha.');
    } catch {
      setSheetsError('Não foi possível copiar automaticamente. Verifique as permissões do navegador.');
    }
  };

  const handleExportJSON = () => {
    const content = exportBackupJSON(appData);
    triggerDownload(`minhas-financas-backup-${currentMonth.monthKey}.json`, content, 'application/json');
    onNotify('Backup JSON baixado!');
  };

  const handleExportCSV = () => {
    const content = exportMonthCSV(currentMonth);
    triggerDownload(`minhas-financas-${currentMonth.monthKey}.csv`, content, 'text/csv;charset=utf-8');
    onNotify('Planilha CSV exportada!');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const text = await file.text();
      const parsed = parseBackupJSON(text);
      onImport(parsed);
      onClose();
    } catch {
      setError('Arquivo inválido. Selecione um backup .json gerado por este sistema.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <NativeDialog open={open} onClose={onClose} labelledBy="backup-modal-title">
      <div className="dialog-head">
        <h2 id="backup-modal-title" className="dialog-title">
          Backup, Exportação e Mês ({formatMonthLabel(currentMonth.monthKey)})
        </h2>
        <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Fechar janela">
          <X size={18} />
        </button>
      </div>

      <div className="dialog-body">
        <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          Seus lançamentos são salvos automaticamente neste navegador. Use o backup JSON para transferir seus dados entre o computador e o celular.
        </p>

        <div className="form-grid-2">
          <button type="button" className="btn btn-soft-primary" onClick={handleExportJSON}>
            <Download size={17} />
            <span>Exportar Backup (JSON)</span>
          </button>

          <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
            <Upload size={17} />
            <span>Importar Backup (JSON)</span>
          </button>

          <button type="button" className="btn" onClick={handleExportCSV}>
            <FileSpreadsheet size={17} />
            <span>Exportar Mês (Excel CSV)</span>
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => {
              onClose();
              onOpenReplicateModal();
            }}
          >
            <CalendarRange size={17} />
            <span>Replicar por Período</span>
          </button>

          <button
            type="button"
            className="btn"
            onClick={() => {
              onCopyPreviousMonth();
              onClose();
            }}
          >
            <Copy size={17} />
            <span>Copiar Mês Anterior</span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          onChange={handleFileChange}
        />

        {error && (
          <div className="text-danger" role="alert" style={{ fontSize: '0.88rem', fontWeight: 600 }}>
            {error}
          </div>
        )}

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', width: '100%', margin: '0.25rem 0' }} />

        {/* Sincronização com Google Sheets */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <CloudUpload size={17} className="text-primary" />
              <span>Google Sheets (Todo o Período)</span>
            </strong>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowSheetsConfig((v) => !v)}
            >
              <Link2 size={14} />
              <span>{showSheetsConfig ? 'Ocultar parâmetros' : 'Parâmetros de conexão'}</span>
            </button>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            disabled={syncingSheets || !sheetsConfig.webAppUrl.trim()}
            onClick={() => void handleSyncSheets()}
          >
            <CloudUpload size={17} />
            <span>{syncingSheets ? 'Replicando para Planilha...' : 'Replicar Todo o Período para Planilha'}</span>
          </button>

          {showSheetsConfig && (
            <form
              onSubmit={handleSaveSheetsConfig}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
                padding: '0.75rem',
                background: 'var(--surface-muted)',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <div className="form-field">
                <label htmlFor="gsheets-url" className="form-label">URL do Web App (Apps Script)</label>
                <input
                  id="gsheets-url"
                  type="url"
                  className="input"
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={sheetsConfig.webAppUrl}
                  onChange={(e) => setSheetsConfig((prev) => ({ ...prev, webAppUrl: e.target.value }))}
                />
              </div>

              <div className="form-field">
                <label htmlFor="gsheets-token" className="form-label">Token secreto (opcional)</label>
                <input
                  id="gsheets-token"
                  type="password"
                  className="input"
                  placeholder="Igual ao SECRET_TOKEN do script"
                  value={sheetsConfig.token}
                  onChange={(e) => setSheetsConfig((prev) => ({ ...prev, token: e.target.value }))}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-sm btn-primary">
                  Salvar conexão
                </button>
                <button type="button" className="btn btn-sm" onClick={() => void handleCopyAppsScript()}>
                  <Copy size={13} />
                  <span>Copiar código Apps Script</span>
                </button>
              </div>
            </form>
          )}

          {sheetsError && (
            <div className="text-danger" role="alert" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
              {sheetsError}
            </div>
          )}
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', width: '100%', margin: '0.25rem 0' }} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <button
            type="button"
            className="btn"
            onClick={() => {
              onRestoreDefaults();
              onClose();
            }}
          >
            <RotateCcw size={17} />
            <span>Restaurar itens padrão da planilha</span>
          </button>

          {!confirmReloadSeed ? (
            <button type="button" className="btn" onClick={() => setConfirmReloadSeed(true)}>
              <RotateCcw size={17} />
              <span>Recarregar valores iniciais da planilha (2026–2027)</span>
            </button>
          ) : (
            <div
              style={{
                background: 'var(--warning-soft)',
                padding: '0.8rem',
                borderRadius: 'var(--radius-sm)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <span className="text-warning" style={{ fontWeight: 700, fontSize: '0.86rem' }}>
                Substituir lançamentos atuais pelos valores originais da planilha?
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-sm" onClick={() => setConfirmReloadSeed(false)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => {
                    onReloadSeedPlanilha();
                    setConfirmReloadSeed(false);
                    onClose();
                  }}
                >
                  Recarregar
                </button>
              </div>
            </div>
          )}

          {!confirmReset ? (
            <button type="button" className="btn btn-soft-danger" onClick={() => setConfirmReset(true)}>
              <Trash size={17} />
              <span>Zerar valores de {formatMonthLabel(currentMonth.monthKey)}</span>
            </button>
          ) : (
            <div
              style={{
                background: 'var(--danger-soft)',
                padding: '0.8rem',
                borderRadius: 'var(--radius-sm)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.5rem',
              }}
            >
              <span className="text-danger" style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                Zerar todos os valores e baixas deste mês?
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-sm" onClick={() => setConfirmReset(false)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    onResetMonth();
                    setConfirmReset(false);
                    onClose();
                  }}
                >
                  Confirmar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </NativeDialog>
  );
};
