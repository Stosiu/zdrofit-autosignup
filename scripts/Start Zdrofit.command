#!/bin/bash
cd "$(dirname "$0")"
xattr -dr com.apple.quarantine Zdrofit.app 2>/dev/null
open Zdrofit.app
