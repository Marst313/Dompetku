module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Drizzle: migrasi .sql di-inline ke bundle.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
