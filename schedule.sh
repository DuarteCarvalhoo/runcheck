#!/bin/zsh
# Sync Garmin runs every day at 21:00, or when the Mac wakes up or I log in after that. Stop with: ./schedule.sh off
set -e
label=com.runcheck.sync
plist=~/Library/LaunchAgents/$label.plist
launchctl bootout gui/$(id -u)/$label 2>/dev/null || true
if [[ $1 == off ]]; then rm -f $plist; echo "Daily sync is off"; exit; fi
mkdir -p ~/Library/LaunchAgents
cat > $plist <<END
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>$label</string>
<key>ProgramArguments</key><array><string>$(command -v uv)</string><string>run</string><string>${0:A:h}/sync.py</string></array>
<key>StartCalendarInterval</key><dict><key>Hour</key><integer>21</integer><key>Minute</key><integer>0</integer></dict>
<key>RunAtLoad</key><true/>
<key>StandardOutPath</key><string>${0:A:h}/sync.log</string>
<key>StandardErrorPath</key><string>${0:A:h}/sync.log</string>
</dict></plist>
END
plutil -lint -s $plist
for i in 1 2 3; do launchctl bootstrap gui/$(id -u) $plist && break || sleep 1; done
echo "Syncing every day at 21:00. Log: ${0:A:h}/sync.log"
