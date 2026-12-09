/**
 * React Query cache keys.
 *
 * Centralised so invalidation after a mutation targets the right subtree without
 * guessing at key shapes. Convention: `[domain, scope, params]` - invalidating
 * `['users']` clears every user list and detail below it.
 */
export const qk = {
  me: ['me'],
  dashboard: (params) => ['dashboard', params],

  users: (params) => ['users', 'list', params],
  user: (id) => ['users', 'detail', id],

  listeners: (params) => ['listeners', 'list', params],
  listener: (id) => ['listeners', 'detail', id],
  listenerOnlineTime: (params) => ['listeners', 'online-time', params],
  listenerOnlineTimeDetail: (id, params) => ['listeners', 'online-time', 'detail', id, params],
  listenerCallingTime: (params) => ['listeners', 'calling-time', params],
  listenerCallingTimeDetail: (id, params) => ['listeners', 'calling-time', 'detail', id, params],
  topEarners: ['listeners', 'top-earners'],
  listenerShifts: (params) => ['listeners', 'shifts', params],
  listenerShift: (id) => ['listeners', 'shifts', 'detail', id],
  missedCallAutoOffline: (params) => ['listeners', 'missed-call-auto-offline', params],
  listenerCallerNotes: (params) => ['listeners', 'caller-notes', params],
  listenerGroups: (params) => ['listener-groups', 'list', params],
  listenerGroup: (id) => ['listener-groups', 'detail', id],
  listenerGroupMembers: (id, params) => ['listener-groups', 'members', id, params],
  listenerGroupSearch: (params) => ['listener-groups', 'search-listeners', params],
  listenerDecoys: ['listeners', 'decoys'],

  otpSummary: ['otp', 'summary'],
  otpLocks: (params) => ['otp', 'locks', params],
  otpIpLogs: (params) => ['otp', 'ip-logs', params],
  otpAllowedCountries: ['otp', 'allowed-countries'],

  crashes: (params) => ['crashes', params],

  languages: (params) => ['languages', params],

  avatars: (params) => ['avatars', params],

  displayNames: (params) => ['display-names', params],

  wallet: (userId) => ['wallet', userId],
  walletHistory: (userId, params) => ['wallet', userId, 'history', params],

  onlineCallers: ['users', 'onlineCallers'],
  callerCallingTimeDaily: (params) => ['users', 'caller-calling-time', 'daily', params],
  callerCallingTimeWeekly: (params) => ['users', 'caller-calling-time', 'weekly', params],
  callerCallingTimeWeeklyOptions: ['users', 'caller-calling-time', 'weekly-options'],

  payments: (params) => ['payments', 'list', params],
  payment: (id) => ['payments', 'detail', id],
  paymentEvents: (id, params) => ['payments', 'events', id, params],
  paymentErrors: (params) => ['payments', 'errors', params],
  paymentErrorListForPayment: (id, params) => ['payments', 'errors', id, params],
  paymentGateways: ['paymentGateways'],
  razorpayQrs: (params) => ['razorpay-qr', 'list', params],
  razorpayQr: (id) => ['razorpay-qr', 'detail', id],

  packages: ['packages'],

  earnings: (params) => ['earnings', 'list', params],
  earningsSummary: (params) => ['earnings', 'summary', params],
  payouts: (params) => ['payouts', 'list', params],
  dailyPayouts: (params) => ['daily-payouts', 'list', params],
  dailyPayout: (id) => ['daily-payouts', 'detail', id],
  payout: (id) => ['payouts', 'detail', id],

  calls: (params) => ['calls', 'list', params],
  call: (id) => ['calls', 'detail', id],
  callRatings: (params) => ['calls', 'ratings', params],

  cardGuessSettings: ['card-guess', 'settings'],
  cardGuessRounds: (params) => ['card-guess', 'rounds', params],
  cardGuessLeaderboard: (params) => ['card-guess', 'leaderboard', params],
  cardGuessWeeklyLeaderboard: (params) => ['card-guess', 'leaderboard', 'weekly', params],

  snakeLadderSettings: ['snake-ladder', 'settings'],
  snakeLadderGames: (params) => ['snake-ladder', 'games', params],
  snakeLadderLeaderboard: (params) => ['snake-ladder', 'leaderboard', params],
  snakeLadderWeeklyLeaderboard: (params) => ['snake-ladder', 'leaderboard', 'weekly', params],

  moderation: (params) => ['moderation', 'list', params],
  report: (id) => ['moderation', 'detail', id],

  chats: (params) => ['chats', 'list', params],
  chatMessages: (threadId, params) => ['chats', 'messages', threadId, params],
  chatBlocks: (params) => ['chats', 'blocks', params],

  blocks: (params) => ['blocks', 'list', params],

  accountDeletion: (params) => ['accountDeletion', 'list', params],

  templates: ['notifications', 'templates'],
  notificationHistory: (params) => ['notifications', 'history', params],

  weeklyRuns: (params) => ['bonuses', 'weekly', params],
  weeklyAwards: (id, params) => ['bonuses', 'weekly', id, 'awards', params],
  weeklySettings: ['bonuses', 'weekly', 'settings'],
  bonusPreferenceStatus: ['bonuses', 'preference', 'status'],
  bonusPreferenceDefaultRuns: (params) => ['bonuses', 'preference', 'default-runs', params],
  dailyHourBonusSettings: ['daily-hour-bonus', 'settings'],
  dailyHourBonusDaily: (params) => ['daily-hour-bonus', 'daily', params],
  dailyHourBonusWeekly: (params) => ['daily-hour-bonus', 'weekly', params],
  dailyHourBonusWeeklyOptions: ['daily-hour-bonus', 'weekly-options'],

  coupons: (params) => ['coupons', 'list', params],
  coupon: (id) => ['coupons', 'detail', id],
  couponRedemptions: (params) => ['coupons', 'redemptions', params],

  referrals: (params) => ['referrals', 'list', params],
  referral: (id) => ['referrals', 'detail', id],
  referralBonusSettings: ['referrals', 'bonus-settings'],
  referralReport: (params) => ['referrals', 'reports', 'referrals', params],
  weeklyIncentiveReport: (params) => ['referrals', 'reports', 'weekly-incentives', params],
  incentives: (params) => ['referrals', 'incentives', params],

  bulkTopupSettings: ['bulk-topup', 'settings'],
  bulkTopupRuns: (params) => ['bulk-topup', 'runs', params],
  bulkTopupAwards: (id, params) => ['bulk-topup', 'awards', id, params],
  bulkTopupExclusions: (params) => ['bulk-topup', 'exclusions', params],
  dailySpendersSettings: ['daily-spenders', 'settings'],
  dailySpenders: (params) => ['daily-spenders', 'spenders', params],
  dailySpendersPreviewAuto: (params) => ['daily-spenders', 'preview-auto', params],
  dailySpendersPreviewManual: (params) => ['daily-spenders', 'preview-manual', params],
  dailySpendersRuns: (params) => ['daily-spenders', 'runs', params],
  dailySpendersAwards: (params) => ['daily-spenders', 'awards', params],

  manualWeeklyWeeks: (params) => ['manual-weekly-payouts', 'weeks', params],
  manualWeeklyList: (params) => ['manual-weekly-payouts', 'list', params],
  manualWeeklyHistory: (params) => ['manual-weekly-payouts', 'history', params],
  manualWeeklyDetail: (listenerUserId, weekStart) => [
    'manual-weekly-payouts',
    'detail',
    listenerUserId,
    weekStart,
  ],

  permissions: ['rbac', 'permissions'],
  sections: ['rbac', 'sections'],
  menus: ['rbac', 'menus'],
  roles: ['rbac', 'roles'],
  admins: (params) => ['rbac', 'admins', params],
  subadmins: (params) => ['rbac', 'subadmins', params],
  subadminPhoneKey: ['rbac', 'subadmins', 'phone-key'],

  config: ['config'],
  appSettings: ['config', 'app-settings'],
  appVersionHistory: (params) => ['config', 'app-settings', 'version-history', params],
  ipBlocks: (params) => ['security', 'ip-blocks', params],

  legalList: ['legal', 'list'],
  legal: (slug) => ['legal', 'detail', slug],

  banners: (params) => ['banners', params],
  announcements: (params) => ['announcements', params],

  reportTypes: ['reports', 'types'],
  reportData: (type, params) => ['reports', type, params],

  audit: (params) => ['audit', params],
};
