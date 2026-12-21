// Mac Catalyst support. Active ONLY when MAC_CATALYST=1 is set during `expo prebuild`
// (see tools/mac/build.sh); a normal iOS prebuild/EAS build is untouched.
// Findings and the reasons for every step: docs/MAC-TV.md
const fs = require('fs');
const path = require('path');
const {
  withFinalizedMod,
  withPodfileProperties,
  withXcodeProject,
  withEntitlementsPlist,
  withInfoPlist,
} = require('@expo/config-plugins');

const MAC_MIN = '14.0';
const IOS_MIN = '16.4';

module.exports = function withMacCatalyst(config) {
  if (process.env.MAC_CATALYST !== '1') return config;

  // Expo's precompiled modules have no maccatalyst slice: compile them from source.
  config = withPodfileProperties(config, (c) => {
    c.modResults.EXPO_USE_PRECOMPILED_MODULES = 'false';
    return c;
  });

  // App target: allow Catalyst, not "Designed for iPad".
  config = withXcodeProject(config, (c) => {
    const cfgs = c.modResults.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(cfgs)) {
      const bs = cfgs[key].buildSettings;
      if (bs && bs.PRODUCT_NAME && bs.INFOPLIST_FILE) {
        bs.SUPPORTS_MACCATALYST = 'YES';
        bs.SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD = 'NO';
        bs.DERIVE_MACCATALYST_PRODUCT_BUNDLE_IDENTIFIER = 'NO';
        bs.MACOSX_DEPLOYMENT_TARGET = MAC_MIN;
      }
    }
    return c;
  });

  // Mac App Store requires an app category.
  config = withInfoPlist(config, (c) => {
    c.modResults.LSApplicationCategoryType = 'public.app-category.education';
    return c;
  });

  // Mac App Store requires the App Sandbox. The app is fully offline: no network entitlements.
  config = withEntitlementsPlist(config, (c) => {
    c.modResults['com.apple.security.app-sandbox'] = true;
    return c;
  });

  // Podfile + node path are written by base mods: patch them last.
  config = withFinalizedMod(config, [
    'ios',
    (c) => {
      const iosDir = c.modRequest.platformProjectRoot;
      const podfile = path.join(iosDir, 'Podfile');
      let s = fs.readFileSync(podfile, 'utf8');
      s = s.replace(':mac_catalyst_enabled => false', ':mac_catalyst_enabled => true');
      if (!s.includes('MACOSX_DEPLOYMENT_TARGET')) {
        s = s.replace(
          /(:ccache_enabled => ccache_enabled\?\(podfile_properties\),\n\s*\)\n)/,
          `$1    # Mac Catalyst (with-mac-catalyst.js): pods default to macOS 10.15, which Xcode rejects\n` +
            `    installer.pods_project.targets.each do |t|\n` +
            `      t.build_configurations.each { |bc| bc.build_settings['MACOSX_DEPLOYMENT_TARGET'] = '${MAC_MIN}'; bc.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '${IOS_MIN}' }\n` +
            `    end\n` +
            `    installer.pods_project.build_configurations.each { |bc| bc.build_settings['MACOSX_DEPLOYMENT_TARGET'] = '${MAC_MIN}' }\n`,
        );
      }
      fs.writeFileSync(podfile, s);
      // Expo rewrites this property after our base mod, so force it here (last word).
      const propsFile = path.join(iosDir, 'Podfile.properties.json');
      const props = JSON.parse(fs.readFileSync(propsFile, 'utf8'));
      props.EXPO_USE_PRECOMPILED_MODULES = 'false';
      fs.writeFileSync(propsFile, JSON.stringify(props, null, 2) + '\n');
      return c;
    },
  ]);

  return config;
};
