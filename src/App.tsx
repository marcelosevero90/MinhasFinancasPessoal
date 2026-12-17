import { useMemo, useState } from 'react';
import { AiChatView } from './components/AiChatView';
import { BackupModal } from './components/BackupModal';
import { CloudSyncModal } from './components/CloudSyncModal';
import { CreditCardsView } from './components/CreditCardsView';
import { DashboardView } from './components/DashboardView';
import { EntriesView } from './components/EntriesView';
import { EntryModal } from './components/EntryModal';
import { Header } from './components/Header';
import { Navigation, TabKey } from './components/Navigation';
import { PaymentModal } from './components/PaymentModal';
import { ReplicateModal } from './components/ReplicateModal';
import { ReportView } from './components/ReportView';
import { SimulatorView } from './components/SimulatorView';
import { SuggestionsView } from './components/SuggestionsView';
import { useFinanceData } from './hooks/useFinanceData';
import { EntryType, MonthEntry } from './types/finance';
import { getEffectivePaidAmount } from './utils/calculations';
import { SimulatedPlanItem } from './utils/simulation';

export function App() {
  const {
    data,
    selectedMonth,
    currentMonthData,
    summary,
    suggestions,
    toastMessage,
    notify,
    changeMonth,
    updateEntryAmount,
    toggleEntryStatus,
    registerEntryPayment,
    removeEntryPayment,
    saveEntry,
    deleteEntry,
    copyPreviousMonth,
    replicatePeriod,
    restoreDefaults,
    reloadSeedPlanilha,
    resetMonthValues,
    importAppData,
    addDailyCardPurchase,
    removeDailyCardPurchase,
    setCardBillBase,
    creditCards,
    saveCard,
    removeCard,
    cloudConfigured,
    cloudUser,
    cloudStatus,
    cloudError,
    configureFirebase,
    clearFirebaseConfig,
    signInFamily,
    createFamilyAccount,
    signOutFamily,
    pushDataToCloud,
    setTheme,
  } = useFinanceData();

  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MonthEntry | null>(null);
  const [newEntryDefaultType, setNewEntryDefaultType] = useState<EntryType>('expense');
  const [paymentModalEntryId, setPaymentModalEntryId] = useState<string | null>(null);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [replicateModalOpen, setReplicateModalOpen] = useState(false);
  const [replicateDefaultScope, setReplicateDefaultScope] = useState<'all' | 'expense' | 'income'>('all');
  const [simulatedPlans, setSimulatedPlans] = useState<SimulatedPlanItem[]>([]);

  const paymentModalEntry = useMemo(
    () => currentMonthData.entries.find((e) => e.id === paymentModalEntryId) ?? null,
    [currentMonthData.entries, paymentModalEntryId],
  );

  const pendingExpensesCount = useMemo(
    () =>
      currentMonthData.entries.filter(
        (e) => e.type === 'expense' && e.amount > 0 && getEffectivePaidAmount(e) < e.amount,
      ).length,
    [currentMonthData.entries],
  );

  const alertsCount = useMemo(
    () => suggestions.filter((s) => s.severity === 'danger' || s.severity === 'warning').length,
    [suggestions],
  );

  const openNewModal = (preferredType?: EntryType) => {
    setEditingEntry(null);
    setNewEntryDefaultType(preferredType ?? (activeTab === 'incomes' ? 'income' : 'expense'));
    setEntryModalOpen(true);
  };

  const openEditModal = (entry: MonthEntry) => {
    setEditingEntry(entry);
    setNewEntryDefaultType(entry.type);
    setEntryModalOpen(true);
  };

  const handleToggleTheme = () => {
    const next = data.theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
  };

  return (
    <div className="app-shell">
      <Header
        selectedMonth={selectedMonth}
        onChangeMonth={changeMonth}
        theme={data.theme}
        onToggleTheme={handleToggleTheme}
        onOpenBackup={() => setBackupModalOpen(true)}
        onOpenCloudSync={() => setCloudModalOpen(true)}
        cloudStatus={cloudStatus}
        onOpenNewEntry={() => openNewModal()}
      />

      <Navigation
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        pendingExpensesCount={pendingExpensesCount}
        alertsCount={alertsCount}
      />

      <main className="app-main">
        {activeTab === 'dashboard' && (
          <DashboardView
            summary={summary}
            suggestions={suggestions}
            currentMonth={currentMonthData}
            appData={data}
            onNavigate={setActiveTab}
            onOpenNewEntry={() => openNewModal('expense')}
          />
        )}

        {activeTab === 'expenses' && (
          <EntriesView
            type="expense"
            monthData={currentMonthData}
            summary={summary}
            creditCards={creditCards}
            onUpdateAmount={updateEntryAmount}
            onQuickTogglePaid={toggleEntryStatus}
            onOpenPaymentModal={(entry) => setPaymentModalEntryId(entry.id)}
            onOpenEditModal={openEditModal}
            onOpenNewModal={() => openNewModal('expense')}
            onOpenReplicateModal={() => {
              setReplicateDefaultScope('expense');
              setReplicateModalOpen(true);
            }}
            onOpenCardsTab={() => setActiveTab('cards')}
          />
        )}

        {activeTab === 'cards' && (
          <CreditCardsView
            monthData={currentMonthData}
            creditCards={creditCards}
            onAddPurchase={addDailyCardPurchase}
            onDeletePurchase={removeDailyCardPurchase}
            onSetBillBase={setCardBillBase}
            onSaveCard={saveCard}
            onDeleteCard={removeCard}
            onQuickTogglePaid={toggleEntryStatus}
            onOpenPaymentModal={(entry) => setPaymentModalEntryId(entry.id)}
          />
        )}

        {activeTab === 'incomes' && (
          <EntriesView
            type="income"
            monthData={currentMonthData}
            summary={summary}
            onUpdateAmount={updateEntryAmount}
            onQuickTogglePaid={toggleEntryStatus}
            onOpenPaymentModal={(entry) => setPaymentModalEntryId(entry.id)}
            onOpenEditModal={openEditModal}
            onOpenNewModal={() => openNewModal('income')}
            onOpenReplicateModal={() => {
              setReplicateDefaultScope('income');
              setReplicateModalOpen(true);
            }}
          />
        )}

        {activeTab === 'report' && (
          <ReportView
            appData={data}
            currentMonth={currentMonthData}
            summary={summary}
            creditCards={creditCards}
            onSelectMonth={(mKey) => changeMonth(mKey)}
            onNotify={notify}
          />
        )}

        {activeTab === 'simulator' && (
          <SimulatorView
            appData={data}
            selectedMonth={selectedMonth}
            plans={simulatedPlans}
            onAddPlan={(plan) => setSimulatedPlans((prev) => [...prev, plan])}
            onRemovePlan={(id) => setSimulatedPlans((prev) => prev.filter((p) => p.id !== id))}
            onClearPlans={() => setSimulatedPlans([])}
          />
        )}

        {activeTab === 'suggestions' && (
          <SuggestionsView summary={summary} suggestions={suggestions} />
        )}

        {activeTab === 'ai' && (
          <AiChatView
            appData={data}
            selectedMonth={selectedMonth}
            summary={summary}
            creditCards={creditCards}
            simulatedPlans={simulatedPlans}
            onNotify={notify}
          />
        )}
      </main>

      <EntryModal
        open={entryModalOpen}
        entry={editingEntry}
        defaultType={newEntryDefaultType}
        creditCards={creditCards}
        onClose={() => {
          setEntryModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={saveEntry}
        onDelete={deleteEntry}
      />

      <PaymentModal
        entry={paymentModalEntry}
        creditCards={creditCards}
        onClose={() => setPaymentModalEntryId(null)}
        onRegisterPayment={registerEntryPayment}
        onRemovePayment={removeEntryPayment}
      />

      <BackupModal
        open={backupModalOpen}
        onClose={() => setBackupModalOpen(false)}
        appData={data}
        currentMonth={currentMonthData}
        onImport={importAppData}
        onCopyPreviousMonth={copyPreviousMonth}
        onOpenReplicateModal={() => {
          setReplicateDefaultScope('all');
          setReplicateModalOpen(true);
        }}
        onRestoreDefaults={restoreDefaults}
        onReloadSeedPlanilha={reloadSeedPlanilha}
        onResetMonth={resetMonthValues}
        onNotify={notify}
      />

      <ReplicateModal
        open={replicateModalOpen}
        onClose={() => setReplicateModalOpen(false)}
        selectedMonth={selectedMonth}
        appData={data}
        defaultScope={replicateDefaultScope}
        onReplicate={replicatePeriod}
      />

      <CloudSyncModal
        open={cloudModalOpen}
        onClose={() => setCloudModalOpen(false)}
        cloudConfigured={cloudConfigured}
        cloudUser={cloudUser}
        cloudStatus={cloudStatus}
        cloudError={cloudError}
        onConfigureFirebase={configureFirebase}
        onClearFirebaseConfig={clearFirebaseConfig}
        onSignIn={signInFamily}
        onCreateAccount={createFamilyAccount}
        onSignOut={signOutFamily}
        onPushToCloud={pushDataToCloud}
      />

      {toastMessage && (
        <div className="toast-status" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default App;
