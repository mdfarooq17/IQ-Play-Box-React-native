# IQ Play Box React Native - first-time Windows bootstrap
# Run from the NEW repository root in PowerShell.
# This script generates OFFICIAL React Native Android/iOS template files;
# it does not hand-build Gradle/Xcode projects.
$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $root
$app = Join-Path $root "IQ-Play-Box-App"
if (Test-Path $app) {
  throw "IQ-Play-Box-App already exists. Stop to avoid deleting existing source code. Review its contents manually."
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js was not found. Install a React Native-compatible Node.js LTS release, then reopen PowerShell."
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw "npm was not found. Install Node.js first."
}
Write-Host "Creating official React Native 0.89 Android/iOS workspace..." -ForegroundColor Cyan
& npx --yes @react-native-community/cli@21 init IQPlayBox --version 0.89.0 --directory "IQ-Play-Box-App" --title "IQ Play Box" --package-name "com.skyfartechdigital.iqplaybox" --pm npm --skip-git-init true --install-pods false
if ($LASTEXITCODE -ne 0) { throw "React Native initialization failed. Check the error above. Do not continue." }
Push-Location $app
try {
  & npm install --save-exact "@op-engineering/op-sqlite@19.0.8" "react-native-webview@14.0.1"
  if ($LASTEXITCODE -ne 0) { throw "Native dependencies installation failed." }
  & npm install --save-dev --save-exact "sharp@0.34.5"
  if ($LASTEXITCODE -ne 0) { throw "Image tool installation failed." }
} finally {
  Pop-Location
}
$src = Join-Path $root "Templates/native-app"
$targetSrc = Join-Path $app "src"
New-Item -ItemType Directory -Force -Path $targetSrc | Out-Null
& node (Join-Path $root "Scripts/bundle-game.mjs") (Join-Path $targetSrc "gameBundle.ts")
if ($LASTEXITCODE -ne 0) { throw "Game packaging failed." }
& node (Join-Path $root "Scripts/catalog.mjs")
if ($LASTEXITCODE -ne 0) { throw "Catalog packaging failed." }
Copy-Item (Join-Path $src "Family.tsx") $targetSrc -Force
Copy-Item (Join-Path $src "quiz.ts") $targetSrc -Force
Copy-Item (Join-Path $src "Home.tsx") $targetSrc -Force
Copy-Item (Join-Path $src "favorites.ts") $targetSrc -Force
Copy-Item (Join-Path $src "GameHost.tsx") $targetSrc -Force
Copy-Item (Join-Path $src "gameStore.ts") $targetSrc -Force
Copy-Item (Join-Path $src "App.tsx") (Join-Path $app "App.tsx") -Force
Copy-Item (Join-Path $src "catalog.ts") (Join-Path $targetSrc "catalog.ts") -Force
Copy-Item (Join-Path $src "theme.ts") (Join-Path $targetSrc "theme.ts") -Force
Copy-Item (Join-Path $src "profileStore.ts") (Join-Path $targetSrc "profileStore.ts") -Force
Copy-Item (Join-Path $src "wallet.ts") (Join-Path $targetSrc "wallet.ts") -Force
Copy-Item (Join-Path $src "profiles.ts") (Join-Path $targetSrc "profiles.ts") -Force
New-Item -ItemType Directory -Force -Path (Join-Path $targetSrc "tests") | Out-Null
Copy-Item (Join-Path $src "tests/profiles.test.mjs") (Join-Path $targetSrc "tests/profiles.test.mjs") -Force
Write-Host "Native scaffold created in IQ-Play-Box-App." -ForegroundColor Green
Write-Host "Next: cd IQ-Play-Box-App; npm start; (new PowerShell) npm run android" -ForegroundColor Yellow
Write-Host "Do not add Firebase/AdMob yet. First verify the offline app shell works." -ForegroundColor Yellow
