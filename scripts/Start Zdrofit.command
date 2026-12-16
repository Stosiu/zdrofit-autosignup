#!/bin/bash
cd "$(dirname "$0")"
xattr -dr com.apple.quarantine Zdrofit.app zdrofit-mac 2>/dev/null
open Zdrofit.app
