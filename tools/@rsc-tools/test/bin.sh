#!/bin/bash

SCRIPT_PATH="$(dirname "$0")"

WHICH="$1"

if [ "$WHICH" == "dynamic" ]; then
	shift
	bash "$SCRIPT_PATH/dynamic-tests.sh" "$@"

elif [ "$WHICH" == "typecheck" ]; then
	shift
	bash "$SCRIPT_PATH/typecheck-package.sh" "$@"

else
	echo "test usage:"
	echo "    pnpm @rsc-tools/test dynamic <file>"
	echo "    pnpm @rsc-tools/test typecheck [package-name ...]"
fi