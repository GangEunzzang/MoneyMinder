const fs = require('fs');
const path = require('path');
const { IOSConfig, withDangerousMod, withXcodeProject } = require('expo/config-plugins');

const FILE = 'RecordPaymentIntent.swift';

// App Intents 메타데이터는 앱 타깃에서 컴파일한 코드에서만 뽑힌다. 정적 pod 에 두면 단축어 앱에 동작이 안 보인다.
function withPaymentIntent(config) {
  config = withDangerousMod(config, [
    'ios',
    (cfg) => {
      const target = path.join(cfg.modRequest.platformProjectRoot, cfg.modRequest.projectName, FILE);
      fs.copyFileSync(path.join(__dirname, FILE), target);

      return cfg;
    },
  ]);

  return withXcodeProject(config, (cfg) => {
    const { projectName } = cfg.modRequest;
    const filepath = `${projectName}/${FILE}`;

    if (!cfg.modResults.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath, groupName: projectName, project: cfg.modResults });
    }

    return cfg;
  });
}

module.exports = withPaymentIntent;
