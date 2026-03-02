#!/bin/bash
cd "$(dirname "$0")"
xattr -d com.apple.quarantine zdrofit-mac 2>/dev/null
chmod +x zdrofit-mac
./zdrofit-mac
