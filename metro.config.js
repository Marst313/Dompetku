const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Drizzle: izinkan import file migrasi .sql.
config.resolver.sourceExts.push('sql');

module.exports = config;
