/**
 * Permission keys, mirroring `src/modules/admin/permissions.js` on the backend.
 *
 * These gate *navigation and affordances only*. The server enforces the same keys
 * on every route, so hiding a button here is a UX nicety, never a security
 * boundary - an admin who forges their way to a page still gets a 403 from the
 * API. Keeping the list in sync matters for usability: a missing key here means a
 * legitimate admin sees a page they cannot use.
 */
export const P = {
  DASHBOARD_READ: 'dashboard:read',
  REPORTS_GENERATE: 'reports:generate',

  USERS_READ: 'users:read',
  USERS_WRITE: 'users:write',
  USERS_BLOCK: 'users:block',
  USERS_DELETE: 'users:delete',

  LISTENERS_READ: 'listeners:read',
  LISTENERS_APPROVE: 'listeners:approve',
  LISTENERS_SUSPEND: 'listeners:suspend',

  OTP_READ: 'otp:read',
  OTP_UNLOCK: 'otp:unlock',

  SECURITY_READ: 'security:read',
  SECURITY_WRITE: 'security:write',

  LANGUAGES_READ: 'languages:read',
  LANGUAGES_WRITE: 'languages:write',
  LANGUAGES_DELETE: 'languages:delete',

  AVATARS_READ: 'avatars:read',
  AVATARS_WRITE: 'avatars:write',

  DISPLAY_NAMES_READ: 'displayNames:read',
  DISPLAY_NAMES_WRITE: 'displayNames:write',

  WALLET_READ: 'wallet:read',
  WALLET_ADJUST: 'wallet:adjust',

  PAYMENTS_READ: 'payments:read',
  PAYMENTS_REFUND: 'payments:refund',
  PACKAGES_WRITE: 'packages:write',

  EARNINGS_READ: 'earnings:read',
  PAYOUTS_READ: 'payouts:read',
  PAYOUTS_WRITE: 'payouts:write',

  CALLS_READ: 'calls:read',
  CALLS_TERMINATE: 'calls:terminate',

  CARD_GUESS_READ: 'cardGuess:read',
  CARD_GUESS_WRITE: 'cardGuess:write',

  SNAKE_LADDER_READ: 'snakeLadder:read',
  SNAKE_LADDER_WRITE: 'snakeLadder:write',

  CRASHES_READ: 'crashes:read',

  MODERATION_READ: 'moderation:read',
  MODERATION_REVIEW: 'moderation:review',

  CHATS_READ: 'chats:read',
  CHATS_WRITE: 'chats:write',

  BLOCKS_READ: 'blocks:read',
  BLOCKS_WRITE: 'blocks:write',

  ACCOUNT_DELETION_READ: 'account-deletion:read',
  ACCOUNT_DELETION_REVIEW: 'account-deletion:review',

  NOTIFICATIONS_READ: 'notifications:read',
  NOTIFICATIONS_SEND: 'notifications:send',
  NOTIFICATIONS_TEMPLATES: 'notifications:templates',

  BONUSES_READ: 'bonuses:read',
  BONUSES_WRITE: 'bonuses:write',

  COUPONS_READ: 'coupons:read',
  COUPONS_WRITE: 'coupons:write',

  REFERRALS_READ: 'referrals:read',
  REFERRALS_WRITE: 'referrals:write',

  CONFIG_READ: 'config:read',
  CONFIG_WRITE: 'config:write',

  LEGAL_READ: 'legal:read',
  LEGAL_WRITE: 'legal:write',

  BANNERS_READ: 'banners:read',
  BANNERS_WRITE: 'banners:write',

  ANNOUNCEMENTS_READ: 'announcements:read',
  ANNOUNCEMENTS_WRITE: 'announcements:write',

  ADMINS_READ: 'admins:read',
  ADMINS_WRITE: 'admins:write',
  AUDIT_READ: 'audit:read',
};
