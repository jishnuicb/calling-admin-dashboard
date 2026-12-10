import { P } from './permissions';

/**
 * Dashboard sections — keys match backend `AdminDashboardSection` /
 * `GET /admin/sections`. Labels here are fallbacks; the create/edit form
 * prefers the catalogue from the API.
 */
export const S = {
  OVERVIEW: 'OVERVIEW',
  PEOPLE: 'PEOPLE',
  MONEY: 'MONEY',
  ACTIVITY: 'ACTIVITY',
  SYSTEM: 'SYSTEM',
  REENGAGEMENT: 'REENGAGEMENT',
};

/** First matching path an admin may land on after login / unauthorized redirect. */
export const SECTION_HOME_CANDIDATES = [
  { path: '/', section: S.OVERVIEW, permission: P.DASHBOARD_READ },
  { path: '/reports', section: S.OVERVIEW, permission: P.REPORTS_GENERATE },
  { path: '/users', section: S.PEOPLE, permission: P.USERS_READ },
  { path: '/pending-users', section: S.PEOPLE, permission: P.USERS_READ },
  { path: '/online-callers', section: S.PEOPLE, permission: P.USERS_READ },
  { path: '/listeners', section: S.PEOPLE, permission: P.LISTENERS_READ },
  { path: '/active-listeners', section: S.PEOPLE, permission: P.LISTENERS_READ },
  { path: '/fake-listeners', section: S.PEOPLE, permission: P.LISTENERS_READ },
  { path: '/listener-calling-time', section: S.PEOPLE, permission: P.LISTENERS_READ },
  { path: '/caller-calling-time-daily', section: S.PEOPLE, permission: P.USERS_READ },
  { path: '/caller-calling-time-weekly', section: S.PEOPLE, permission: P.USERS_READ },
  { path: '/listener-shifts', section: S.PEOPLE, permission: P.LISTENERS_READ },
  { path: '/missed-call-auto-offline', section: S.PEOPLE, permission: P.LISTENERS_READ },
  { path: '/listener-groups', section: S.PEOPLE, permission: P.LISTENERS_READ },
  { path: '/listener-caller-notes', section: S.PEOPLE, permission: P.LISTENERS_READ },
  { path: '/languages', section: S.PEOPLE, permission: P.LANGUAGES_READ },
  { path: '/avatars', section: S.PEOPLE, permission: P.AVATARS_READ },
  { path: '/display-names', section: S.PEOPLE, permission: P.DISPLAY_NAMES_READ },
  { path: '/otp', section: S.PEOPLE, permission: P.OTP_READ },
  { path: '/ip-blocks', section: S.SYSTEM, permission: P.SECURITY_READ },
  { path: '/payments', section: S.MONEY, permission: P.PAYMENTS_READ },
  { path: '/payment-errors', section: S.MONEY, permission: P.PAYMENTS_READ },
  { path: '/razorpay-qr', section: S.MONEY, permission: P.PAYMENTS_READ },
  { path: '/payment-gateways', section: S.MONEY, permission: P.PAYMENTS_READ },
  { path: '/packages/android-india', section: S.MONEY, permission: P.PACKAGES_WRITE },
  { path: '/packages/android-international', section: S.MONEY, permission: P.PACKAGES_WRITE },
  { path: '/packages/ios', section: S.MONEY, permission: P.PACKAGES_WRITE },
  { path: '/packages/ios-india', section: S.MONEY, permission: P.PACKAGES_WRITE },
  { path: '/packages/ios-international', section: S.MONEY, permission: P.PACKAGES_WRITE },
  { path: '/wallets', section: S.MONEY, permission: P.WALLET_READ },
  { path: '/earnings', section: S.MONEY, permission: P.EARNINGS_READ },
  { path: '/top-earners', section: S.MONEY, permission: P.EARNINGS_READ },
  { path: '/payouts', section: S.MONEY, permission: P.PAYOUTS_READ },
  { path: '/weekly-bank-payouts', section: S.MONEY, permission: P.PAYOUTS_READ },
  { path: '/daily-payouts', section: S.MONEY, permission: P.PAYOUTS_READ },
  { path: '/bonuses', section: S.MONEY, permission: P.BONUSES_READ },
  { path: '/daily-hour-bonus', section: S.MONEY, permission: P.BONUSES_READ },
  { path: '/coupons', section: S.MONEY, permission: P.COUPONS_READ },
  { path: '/referrals', section: S.MONEY, permission: P.REFERRALS_READ },
  { path: '/referral-bonus', section: S.MONEY, permission: P.REFERRALS_READ },
  { path: '/referral-reports', section: S.MONEY, permission: P.REFERRALS_READ },
  { path: '/incentives', section: S.MONEY, permission: P.REFERRALS_READ },
  { path: '/incentives/weekly', section: S.MONEY, permission: P.REFERRALS_READ },
  { path: '/incentives/reports', section: S.MONEY, permission: P.REFERRALS_READ },
  { path: '/calls', section: S.ACTIVITY, permission: P.CALLS_READ },
  { path: '/call-ratings', section: S.ACTIVITY, permission: P.CALLS_READ },
  { path: '/games/card-guess', section: S.ACTIVITY, permission: P.CARD_GUESS_READ },
  { path: '/games/snake-ladder', section: S.ACTIVITY, permission: P.SNAKE_LADDER_READ },
  // Legacy paths (redirected in App.jsx).
  { path: '/card-guess', section: S.ACTIVITY, permission: P.CARD_GUESS_READ },
  { path: '/snake-ladder', section: S.ACTIVITY, permission: P.SNAKE_LADDER_READ },
  { path: '/crashes', section: S.ACTIVITY, permission: P.CRASHES_READ },
  { path: '/moderation', section: S.ACTIVITY, permission: P.MODERATION_READ },
  { path: '/chats', section: S.ACTIVITY, permission: P.CHATS_READ },
  { path: '/listener-blocks', section: S.ACTIVITY, permission: P.BLOCKS_READ },
  { path: '/account-deletion', section: S.ACTIVITY, permission: P.ACCOUNT_DELETION_READ },
  { path: '/notifications', section: S.ACTIVITY, permission: P.NOTIFICATIONS_READ },
  { path: '/config', section: S.SYSTEM, permission: P.CONFIG_READ },
  { path: '/legal', section: S.SYSTEM, permission: P.LEGAL_READ },
  { path: '/banners', section: S.SYSTEM, permission: P.BANNERS_READ },
  { path: '/announcements', section: S.SYSTEM, permission: P.ANNOUNCEMENTS_READ },
  { path: '/rbac', section: S.SYSTEM, permission: P.ADMINS_READ },
  { path: '/audit', section: S.SYSTEM, permission: P.AUDIT_READ },
  {
    path: '/reengagement',
    section: S.REENGAGEMENT,
    permission: [P.NOTIFICATIONS_READ, P.BONUSES_READ, P.WALLET_READ],
  },
];

export const NO_ACCESS_PATH = '/no-access';

export function firstAllowedPath({ can, canSection }) {
  for (const candidate of SECTION_HOME_CANDIDATES) {
    if (canSection(candidate.section) && can(candidate.permission)) {
      return candidate.path;
    }
  }
  return NO_ACCESS_PATH;
}
