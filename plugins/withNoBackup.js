// Keeps Bloomi's data on this phone: no cloud backup and no phone-to-phone transfer (decision D1).
// allowBackup alone does not stop transfers on some phones, so both rule files are added too.
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const DOMAINS = [
  'root',
  'file',
  'database',
  'sharedpref',
  'external',
  'device_root',
  'device_file',
  'device_database',
  'device_sharedpref',
];

const excludeAll = (indent) =>
  DOMAINS.map((domain) => `${indent}<exclude domain="${domain}" path="." />`).join('\n');

const HEADER = '<?xml version="1.0" encoding="utf-8"?>\n';

const FILES = {
  // Android 11 and older.
  'bloomi_backup_rules.xml': `${HEADER}<full-backup-content>
${excludeAll('  ')}
</full-backup-content>
`,
  // Android 12 and newer.
  'bloomi_data_extraction_rules.xml': `${HEADER}<data-extraction-rules>
  <cloud-backup>
${excludeAll('    ')}
  </cloud-backup>
  <device-transfer>
${excludeAll('    ')}
  </device-transfer>
</data-extraction-rules>
`,
};

function withNoBackup(config) {
  config = withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application[0];
    application.$['android:allowBackup'] = 'false';
    application.$['android:fullBackupContent'] = '@xml/bloomi_backup_rules';
    application.$['android:dataExtractionRules'] = '@xml/bloomi_data_extraction_rules';
    return mod;
  });

  return withDangerousMod(config, [
    'android',
    async (mod) => {
      const folder = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/xml');
      fs.mkdirSync(folder, { recursive: true });
      for (const [name, content] of Object.entries(FILES)) {
        fs.writeFileSync(path.join(folder, name), content);
      }
      return mod;
    },
  ]);
}

module.exports = withNoBackup;
