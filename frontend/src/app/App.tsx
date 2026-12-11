import React, { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { StartupTransition } from '../components/layout/StartupTransition';
import { ToastProvider } from '../components/ui/Toast';
import { AssistantPage } from '../features/assistant/AssistantPage';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage
} from '../features/auth/AuthPages';
import { BudgetsPage } from '../features/budgets/BudgetsPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { ImportsPage } from '../features/imports/ImportsPage';
import { NotificationsPage } from '../features/notifications/NotificationsPage';
import { LandingPage } from '../features/public/LandingPage';
import { QrPage } from '../features/qr/QrPage';
import { ReceiptsPage } from '../features/receipts/ReceiptsPage';
import { ReportsPage } from '../features/reports/ReportsPage';
import {
  SettingsDataPage,
  SettingsPreferencesPage,
  SettingsProfilePage,
  SettingsSecurityPage
} from '../features/settings/SettingsPages';
import { AddTransactionModal } from '../features/transactions/AddTransactionModal';
import { TransactionDetailPage } from '../features/transactions/TransactionDetailPage';
import { TransactionsPage } from '../features/transactions/TransactionsPage';
import { WalletDetailPage, WalletsPage } from '../features/wallets/WalletsPage';
import { AuthProvider, useAuth } from '../providers/AuthProvider';
import { QueryProvider } from '../providers/QueryProvider';
import { ThemeProvider } from '../providers/ThemeProvider';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, bootstrapState } = useAuth();
  if (bootstrapState === 'loading') return null;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const AppRoutes: React.FC = () => {
  const [startupComplete, setStartupComplete] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addModalMode, setAddModalMode] = useState<'expense' | 'income' | 'transfer'>('expense');

  const openAddTransaction = (preset: 'expense' | 'income' | 'transfer' = 'expense') => {
    setAddModalMode(preset);
    setAddModalOpen(true);
  };

  return (
    <>
      <StartupTransition onComplete={() => setStartupComplete(true)} />
      <Routes>
        <Route path="/" element={<LandingPage startupComplete={startupComplete} />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <AppShell
                startupComplete={startupComplete}
                onOpenAddTransaction={openAddTransaction}
              />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/app/dashboard" replace />} />
          <Route
            path="dashboard"
            element={<DashboardPage onOpenAddTransaction={openAddTransaction} />}
          />
          <Route
            path="transactions"
            element={<TransactionsPage onOpenAddTransaction={openAddTransaction} />}
          />
          <Route path="transactions/:id" element={<TransactionDetailPage />} />
          <Route path="wallets" element={<WalletsPage />} />
          <Route
            path="wallets/:walletId"
            element={<WalletDetailPage onOpenAddTransaction={openAddTransaction} />}
          />
          <Route path="budgets" element={<BudgetsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="receipts" element={<ReceiptsPage />} />
          <Route path="imports" element={<ImportsPage />} />
          <Route path="qr" element={<QrPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="settings" element={<Navigate to="/app/settings/profile" replace />} />
          <Route path="settings/profile" element={<SettingsProfilePage />} />
          <Route path="settings/preferences" element={<SettingsPreferencesPage />} />
          <Route path="settings/security" element={<SettingsSecurityPage />} />
          <Route path="settings/data" element={<SettingsDataPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <AddTransactionModal
        open={addModalOpen}
        initialMode={addModalMode}
        onClose={() => setAddModalOpen(false)}
      />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <QueryProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </QueryProvider>
    </ThemeProvider>
  );
};

export default App;
