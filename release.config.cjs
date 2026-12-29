// semantic-release: master = estable (latest), qa = next, develop = beta.
// Aplicación: tags y GitHub Releases, sin publicar en npm.
// El commit de release solo se hace con RELEASE_COMMIT=true (secreto GH_TOKEN en CI).
const commitPlugins =
  process.env.RELEASE_COMMIT === 'true'
    ? [
        ['@semantic-release/changelog', { changelogFile: 'CHANGELOG.md' }],
        [
          '@semantic-release/git',
          {
            assets: ['CHANGELOG.md', 'package.json'],
            message: 'chore(release): ${nextRelease.version} [skip ci]',
          },
        ],
      ]
    : [];

module.exports = {
  branches: [
    'master',
    { name: 'qa', prerelease: 'next', channel: 'next' },
    { name: 'develop', prerelease: 'beta', channel: 'beta' },
  ],
  plugins: [
    [
      '@semantic-release/commit-analyzer',
      {
        preset: 'conventionalcommits',
        // `chore(mfe): <paquete> <versión>` (mfe-bump) cambia lo que se despliega: libera un patch.
        releaseRules: [{ type: 'chore', scope: 'mfe', release: 'patch' }],
      },
    ],
    ['@semantic-release/release-notes-generator', { preset: 'conventionalcommits' }],
    ['@semantic-release/npm', { npmPublish: false }],
    ...commitPlugins,
    '@semantic-release/github',
  ],
};
