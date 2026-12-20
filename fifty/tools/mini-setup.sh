#!/bin/bash
# One-time (and safe to repeat): copy the site and a private headless browser to each Mac mini.
cd "$(dirname "$0")/.."; SSH="ssh -o BatchMode=yes -o ControlMaster=auto -o ControlPath=/tmp/fifty-%C -o ControlPersist=20m -i $HOME/.ssh/id_ed25519_main -J pb-demo"
for h in jerry@100.94.63.70 jerryzhu@100.71.5.47; do
  $SSH $h 'mkdir -p ~/fifty/bin ~/fifty-spool/in ~/fifty-spool/out; scutil --get ComputerName; hostname; lsof -nP -iTCP:5050 -sTCP:LISTEN | tail -1; export PATH=/opt/homebrew/bin:$PATH; ls ~/fifty-chrome/chrome-headless-shell >/dev/null 2>&1 || (cd /tmp && npx -y @puppeteer/browsers install chrome-headless-shell@stable --path ~/fifty-chrome 2>&1 | tail -1)'
  rsync -az -e "$SSH" --exclude .shots --exclude media --exclude node_modules/.bin ./ $h:fifty/; rsync -az -e "$SSH" ~/.local/bin/ffmpeg $h:fifty/bin/; echo synced $h
done
