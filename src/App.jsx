import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { AppShell, Forbidden, NoAccess } from './components/layout/AppShell';
import { LoadingBlock } from './components/ui';
import { P } from './auth/permissions';
import { S, firstAllowedPath, NO_ACCESS_PATH } from './auth/sections';

import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { UsersPage, PendingUsersPage } from './pages/UsersPage';
import { UserDetailPage } from './pages/UserDetailPage';
import { OnlineCallersPage } from './pages/OnlineCallersPage';
import { ListenersPage, ActiveListenersPage } from './pages/ListenersPage';
import { ListenerDetailPage } from './pages/ListenerDetailPage';
import { ListenerCallingTimePage } from './pages/ListenerCallingTimePage';
import { CallerCallingTimeDailyPage } from './pages/CallerCallingTimeDailyPage';
import { CallerCallingTimeWeeklyPage } from './pages/CallerCallingTimeWeeklyPage';
import { ListenerShiftsPage } from './pages/ListenerShiftsPage';
import { MissedCallAutoOfflinePage } from './pages/MissedCallAutoOfflinePage';
import { ListenerGroupsPage } from './pages/ListenerGroupsPage';
import { ListenerCallerNotesPage } from './pages/ListenerCallerNotesPage';
import { FakeListenersPage } from './pages/FakeListenersPage';
import { LanguagesPage } from './pages/LanguagesPage';
import { AvatarsPage } from './pages/AvatarsPage';
import { DisplayNamesPage } from './pages/DisplayNamesPage';
import { OtpPage } from './pages/OtpPage';
import { IpBlocksPage } from './pages/IpBlocksPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { PaymentDetailPage } from './pages/PaymentDetailPage';
import { PaymentErrorsPage } from './pages/PaymentErrorsPage';
import { PaymentGatewaysPage } from './pages/PaymentGatewaysPage';
import { AdminRazorpayQrPage } from './pages/AdminRazorpayQrPage';
import { PackagesPage, PACKAGE_MENUS } from './pages/PackagesPage';
import { WalletsPage } from './pages/WalletsPage';
import { EarningsPage } from './pages/EarningsPage';
import { TopEarnersPage } from './pages/TopEarnersPage';
import { PayoutsPage } from './pages/PayoutsPage';
import { CallsPage } from './pages/CallsPage';
import { CallDetailPage } from './pages/CallDetailPage';
import { CallRatingsPage } from './pages/CallRatingsPage';
import { CardGuessPage } from './pages/CardGuessPage';
import { SnakeLadderPage } from './pages/SnakeLadderPage';
import { AppCrashesPage } from './pages/AppCrashesPage';
import { ModerationPage } from './pages/ModerationPage';
import { ModerationDetailPage } from './pages/ModerationDetailPage';
import { ChatThreadsPage } from './pages/ChatThreadsPage';
import { ListenerBlocksPage } from './pages/ListenerBlocksPage';
import { AccountDeletionPage } from './pages/AccountDeletionPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { BonusesPage } from './pages/BonusesPage';
import { DailyHourBonusPage } from './pages/DailyHourBonusPage';
import { CouponsPage } from './pages/CouponsPage';
import { ReferralsPage } from './pages/ReferralsPage';
import { ReferralBonusPage } from './pages/ReferralBonusPage';
import { ReferralReportsPage } from './pages/ReferralReportsPage';
import {
  IncentivesPage,
  WeeklyIncentivesPage,
  IncentiveReportsPage,
} from './pages/IncentivesPages';
import { BulkTopupPage } from './pages/BulkTopupPage';
import { DailySpendersPage } from './pages/DailySpendersPage';
import { ReengagementPage } from './pages/ReengagementPages';
import { ManualWeeklyPayoutsPage } from './pages/ManualWeeklyPayoutsPage';
import { DailyPayoutsPage } from './pages/DailyPayoutsPage';
import { RbacPage } from './pages/RbacPage';
import { ConfigPage } from './pages/ConfigPage';
import { LegalPage } from './pages/LegalPage';
import { BannersPage } from './pages/BannersPage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { ReportsPage } from './pages/ReportsPage';
import { AuditPage } from './pages/AuditPage';
import { NotFoundPage } from './pages/NotFoundPage';

/** Requires a session; remembers where the admin was headed. */
function RequireAuth({ children }) {
  const { isAuthenticated, status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center">
        <LoadingBlock label="Checking your session…" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return children;
}

/**
 * Route-level section + permission gate. Unauthorized pages never render —
 * including on direct URL entry or programmatic navigation.
 */
function RequireAccess({ section, permission, children }) {
  const { can, canSection } = useAuth();

  if (!canSection(section)) {
    const home = firstAllowedPath({ can, canSection });
    if (home === NO_ACCESS_PATH) return <NoAccess />;
    return <Navigate to={home} replace />;
  }

  if (!can(permission)) return <Forbidden />;
  return children;
}

const guard = (section, permission, element) => (
  <RequireAccess section={section} permission={permission}>
    {element}
  </RequireAccess>
);

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={guard(S.OVERVIEW, P.DASHBOARD_READ, <DashboardPage />)} />

        <Route path="users" element={guard(S.PEOPLE, P.USERS_READ, <UsersPage />)} />
        <Route path="users/:id" element={guard(S.PEOPLE, P.USERS_READ, <UserDetailPage />)} />
        <Route
          path="pending-users"
          element={guard(S.PEOPLE, P.USERS_READ, <PendingUsersPage />)}
        />
        <Route
          path="online-callers"
          element={guard(S.PEOPLE, P.USERS_READ, <OnlineCallersPage />)}
        />

        <Route path="listeners" element={guard(S.PEOPLE, P.LISTENERS_READ, <ListenersPage />)} />
        <Route
          path="active-listeners"
          element={guard(S.PEOPLE, P.LISTENERS_READ, <ActiveListenersPage />)}
        />
        <Route
          path="fake-listeners"
          element={guard(S.PEOPLE, P.LISTENERS_READ, <FakeListenersPage />)}
        />
        <Route
          path="listeners/:id"
          element={guard(S.PEOPLE, P.LISTENERS_READ, <ListenerDetailPage />)}
        />
        <Route
          path="listener-calling-time"
          element={guard(S.PEOPLE, P.LISTENERS_READ, <ListenerCallingTimePage />)}
        />
        <Route
          path="caller-calling-time-daily"
          element={guard(S.PEOPLE, P.USERS_READ, <CallerCallingTimeDailyPage />)}
        />
        <Route
          path="caller-calling-time-weekly"
          element={guard(S.PEOPLE, P.USERS_READ, <CallerCallingTimeWeeklyPage />)}
        />
        <Route
          path="listener-shifts"
          element={guard(S.PEOPLE, P.LISTENERS_READ, <ListenerShiftsPage />)}
        />
        <Route
          path="missed-call-auto-offline"
          element={guard(S.PEOPLE, P.LISTENERS_READ, <MissedCallAutoOfflinePage />)}
        />
        <Route
          path="listener-groups"
          element={guard(S.PEOPLE, P.LISTENERS_READ, <ListenerGroupsPage />)}
        />
        <Route
          path="listener-caller-notes"
          element={guard(S.PEOPLE, P.LISTENERS_READ, <ListenerCallerNotesPage />)}
        />
        <Route
          path="listener-online-time"
          element={<Navigate to="/listener-calling-time" replace />}
        />

        <Route path="languages" element={guard(S.PEOPLE, P.LANGUAGES_READ, <LanguagesPage />)} />
        <Route path="avatars" element={guard(S.PEOPLE, P.AVATARS_READ, <AvatarsPage />)} />
        <Route
          path="display-names"
          element={guard(S.PEOPLE, P.DISPLAY_NAMES_READ, <DisplayNamesPage />)}
        />
        <Route path="otp" element={guard(S.PEOPLE, P.OTP_READ, <OtpPage />)} />

        <Route path="payments" element={guard(S.MONEY, P.PAYMENTS_READ, <PaymentsPage />)} />
        <Route
          path="payment-errors"
          element={guard(S.MONEY, P.PAYMENTS_READ, <PaymentErrorsPage />)}
        />
        <Route path="payments/:id" element={guard(S.MONEY, P.PAYMENTS_READ, <PaymentDetailPage />)} />
        <Route
          path="razorpay-qr"
          element={guard(S.MONEY, P.PAYMENTS_READ, <AdminRazorpayQrPage />)}
        />
        <Route
          path="payment-gateways"
          element={guard(S.MONEY, P.PAYMENTS_READ, <PaymentGatewaysPage />)}
        />
        <Route
          path="packages"
          element={<Navigate to="/packages/android-india" replace />}
        />
        {/* Legacy iOS India/International menus → single iOS catalog */}
        <Route
          path="packages/ios-india"
          element={<Navigate to="/packages/ios" replace />}
        />
        <Route
          path="packages/ios-international"
          element={<Navigate to="/packages/ios" replace />}
        />
        {PACKAGE_MENUS.map((menu) => (
          <Route
            key={menu.path}
            path={`packages/${menu.path}`}
            element={guard(
              S.MONEY,
              P.PACKAGES_WRITE,
              <PackagesPage
                platform={menu.platform}
                market={menu.market}
                title={menu.title}
                description={menu.description}
              />,
            )}
          />
        ))}
        <Route path="wallets" element={guard(S.MONEY, P.WALLET_READ, <WalletsPage />)} />
        <Route path="wallets/:userId" element={guard(S.MONEY, P.WALLET_READ, <WalletsPage />)} />
        <Route path="earnings" element={guard(S.MONEY, P.EARNINGS_READ, <EarningsPage />)} />
        <Route path="top-earners" element={guard(S.MONEY, P.EARNINGS_READ, <TopEarnersPage />)} />
        <Route path="payouts" element={guard(S.MONEY, P.PAYOUTS_READ, <PayoutsPage />)} />
        <Route
          path="weekly-bank-payouts"
          element={guard(S.MONEY, P.PAYOUTS_READ, <ManualWeeklyPayoutsPage />)}
        />
        <Route
          path="daily-payouts"
          element={guard(S.MONEY, P.PAYOUTS_READ, <DailyPayoutsPage />)}
        />
        <Route path="bonuses" element={guard(S.MONEY, P.BONUSES_READ, <BonusesPage />)} />
        <Route
          path="daily-hour-bonus"
          element={guard(S.MONEY, P.BONUSES_READ, <DailyHourBonusPage />)}
        />
        <Route path="coupons" element={guard(S.MONEY, P.COUPONS_READ, <CouponsPage />)} />
        <Route path="referrals" element={guard(S.MONEY, P.REFERRALS_READ, <ReferralsPage />)} />
        <Route
          path="referral-bonus"
          element={guard(S.MONEY, P.REFERRALS_READ, <ReferralBonusPage />)}
        />
        <Route
          path="referral-reports"
          element={guard(S.MONEY, P.REFERRALS_READ, <ReferralReportsPage />)}
        />
        <Route path="incentives" element={guard(S.MONEY, P.REFERRALS_READ, <IncentivesPage />)} />
        <Route
          path="incentives/weekly"
          element={guard(S.MONEY, P.REFERRALS_READ, <WeeklyIncentivesPage />)}
        />
        <Route
          path="incentives/reports"
          element={guard(S.MONEY, P.REFERRALS_READ, <IncentiveReportsPage />)}
        />
        <Route
          path="bulk-topup"
          element={guard(S.MONEY, [P.BONUSES_READ, P.WALLET_READ], <BulkTopupPage />)}
        />
        <Route
          path="daily-spenders"
          element={guard(S.MONEY, [P.BONUSES_READ, P.WALLET_READ], <DailySpendersPage />)}
        />

        <Route path="calls" element={guard(S.ACTIVITY, P.CALLS_READ, <CallsPage />)} />
        <Route path="calls/:id" element={guard(S.ACTIVITY, P.CALLS_READ, <CallDetailPage />)} />
        <Route
          path="call-ratings"
          element={guard(S.ACTIVITY, P.CALLS_READ, <CallRatingsPage />)}
        />
        <Route path="games" element={<Navigate to="/games/card-guess" replace />} />
        <Route
          path="games/card-guess"
          element={guard(S.ACTIVITY, P.CARD_GUESS_READ, <CardGuessPage />)}
        />
        <Route
          path="games/snake-ladder"
          element={guard(S.ACTIVITY, P.SNAKE_LADDER_READ, <SnakeLadderPage />)}
        />
        {/* Legacy redirects */}
        <Route path="card-guess" element={<Navigate to="/games/card-guess" replace />} />
        <Route path="snake-ladder" element={<Navigate to="/games/snake-ladder" replace />} />
        <Route path="crashes" element={guard(S.ACTIVITY, P.CRASHES_READ, <AppCrashesPage />)} />

        <Route path="moderation" element={guard(S.ACTIVITY, P.MODERATION_READ, <ModerationPage />)} />
        <Route
          path="moderation/:id"
          element={guard(S.ACTIVITY, P.MODERATION_READ, <ModerationDetailPage />)}
        />
        <Route path="chats" element={guard(S.ACTIVITY, P.CHATS_READ, <ChatThreadsPage />)} />
        <Route
          path="listener-blocks"
          element={guard(S.ACTIVITY, P.BLOCKS_READ, <ListenerBlocksPage />)}
        />
        <Route
          path="account-deletion"
          element={guard(S.ACTIVITY, P.ACCOUNT_DELETION_READ, <AccountDeletionPage />)}
        />

        <Route
          path="notifications"
          element={guard(S.ACTIVITY, P.NOTIFICATIONS_READ, <NotificationsPage />)}
        />

        <Route path="config" element={guard(S.SYSTEM, P.CONFIG_READ, <ConfigPage />)} />
        <Route path="ip-blocks" element={guard(S.SYSTEM, P.SECURITY_READ, <IpBlocksPage />)} />
        <Route path="legal" element={guard(S.SYSTEM, P.LEGAL_READ, <LegalPage />)} />
        <Route path="banners" element={guard(S.SYSTEM, P.BANNERS_READ, <BannersPage />)} />
        <Route
          path="announcements"
          element={guard(S.SYSTEM, P.ANNOUNCEMENTS_READ, <AnnouncementsPage />)}
        />
        <Route path="rbac" element={guard(S.SYSTEM, P.ADMINS_READ, <RbacPage />)} />
        <Route path="audit" element={guard(S.SYSTEM, P.AUDIT_READ, <AuditPage />)} />
        <Route path="reports" element={guard(S.OVERVIEW, P.REPORTS_GENERATE, <ReportsPage />)} />

        <Route
          path="reengagement"
          element={guard(
            S.REENGAGEMENT,
            [P.NOTIFICATIONS_READ, P.BONUSES_READ, P.WALLET_READ],
            <ReengagementPage />,
          )}
        />
        <Route path="reengagement/phone-intl-last-call" element={<Navigate to="/reengagement" replace />} />
        <Route path="reengagement/phone-india-last-call" element={<Navigate to="/reengagement" replace />} />
        <Route path="reengagement/paid-balance-idle" element={<Navigate to="/reengagement" replace />} />
        <Route path="reengagement/phone-intl-never-called" element={<Navigate to="/reengagement" replace />} />

        <Route path="no-access" element={<NoAccess />} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
