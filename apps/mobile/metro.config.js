// Expo's default Metro config (monorepo support is automatic since SDK 52),
// wrapped by Sentry so release builds upload source maps for readable stack traces.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

module.exports = getSentryExpoConfig(__dirname);
