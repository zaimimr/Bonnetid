const { withXcodeProjectBeta } = require('@bacons/apple-targets/build/with-bacons-xcode');

const PHASE_NAME = 'Upload PostHog Debug Symbols';

module.exports = function withPostHogSymbolsLast(config) {
  return withXcodeProjectBeta(config, (modConfig) => {
    const phases = modConfig.modResults.rootObject.getMainAppTarget('ios').props.buildPhases;
    const index = phases.findIndex((phase) => phase.props.name === PHASE_NAME);
    if (index >= 0) phases.push(phases.splice(index, 1)[0]);
    return modConfig;
  });
};
