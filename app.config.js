// app.json holds the settings. This only adds the folder the site is served from, when there is one.
module.exports = ({ config }) => ({ ...config, experiments: { ...config.experiments, baseUrl: process.env.SITE_FOLDER ?? '' } });
