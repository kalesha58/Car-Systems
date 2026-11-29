#!/bin/bash
# Wrapper around React Native's Xcode bundler.
# RN's default --config-cmd wraps paths in single quotes, which breaks when the
# project path contains an apostrophe (e.g. /Volumes/Baig's/...).
set -e

WITH_ENVIRONMENT="${REACT_NATIVE_PATH}/scripts/xcode/with-environment.sh"
REACT_NATIVE_XCODE="${REACT_NATIVE_PATH}/scripts/react-native-xcode.sh"

# Resolve NODE_BINARY the same way with-environment.sh does, then set CONFIG_CMD
# before invoking it. Do not source with-environment.sh here: it reads $1 and
# fails under nounset when called with no argument.
if [ -n "${PODFILE_DIR:-}" ]; then
  ENV_PATH="$PODFILE_DIR/.xcode.env"
else
  ENV_PATH="${PODS_ROOT:-}/../.xcode.env"
fi
if [ -f "$ENV_PATH" ]; then
  # shellcheck disable=SC1090
  . "$ENV_PATH"
fi
if [ -f "${ENV_PATH}.local" ]; then
  # shellcheck disable=SC1090
  . "${ENV_PATH}.local"
fi

NODE_BINARY="${NODE_BINARY:-$(command -v node)}"
export CONFIG_CMD="\"${NODE_BINARY}\" ${NODE_ARGS:-} \"${REACT_NATIVE_PATH}/cli.js\" config"

exec /bin/bash "$WITH_ENVIRONMENT" "$REACT_NATIVE_XCODE"
