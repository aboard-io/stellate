#!/bin/bash
# Puts the five signing secrets in GitHub, for .github/workflows/mac-app.yml and mac-plugins.yml. A person runs it, in a
# terminal: it asks for what is not in the files, shows none of it, and looks at all of it before anything is sent.
#   bash tools/mac-secrets.sh Certificates.p12 AuthKey_XXXXXXXXXX.p8
#   Certificates.p12   "Developer ID Application" and "Developer ID Installer" with their keys, exported together from Keychain Access
#   AuthKey_….p8       an App Store Connect API key, with the name that Apple gave it
set -euo pipefail
repo=${S88_REPO:-aboard-io/stellate}
stop() { echo "$1" >&2; echo "Nothing was sent." >&2; exit 1; }
[ $# = 2 ] || stop "Give the .p12 and the .p8: bash tools/mac-secrets.sh Certificates.p12 AuthKey_XXXXXXXXXX.p8"
p12=$1 p8=$2
[ -r "$p12" ] || stop "Cannot read $p12"
[ -r "$p8" ] || stop "Cannot read $p8"
id=$(basename "$p8" .p8); id=${id#AuthKey_}
[[ $id =~ ^[A-Z0-9]{10}$ ]] || stop "The .p8 should be named AuthKey_ and its ten letters, as Apple named it"
gh auth status >/dev/null 2>&1 || stop "Sign in to GitHub first: gh auth login"

read -rsp "Password of $(basename "$p12"): " password; echo
# (Apple's own openssl: Keychain Access writes a form that newer ones refuse)
names=$(P12_PASSWORD=$password /usr/bin/openssl pkcs12 -in "$p12" -nokeys -passin env:P12_PASSWORD 2>/dev/null) || stop "That password does not open $(basename "$p12")"
for kind in Application Installer; do
  grep -q "Developer ID $kind: " <<< "$names" || stop "$(basename "$p12") has no \"Developer ID $kind\" certificate. In Keychain Access choose both, with their keys, and export them together"
done
echo "Both certificates are in it."

echo "The issuer ID is above the keys at App Store Connect > Users and Access > Integrations."
read -rp "Issuer ID: " issuer
[[ $issuer =~ ^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$ ]] || stop "An issuer ID looks like 12345678-1234-1234-1234-123456789012"
echo "Asking Apple whether the key is good…"
xcrun notarytool history --key "$p8" --key-id "$id" --issuer "$issuer" >/dev/null 2>&1 || stop "Apple does not take this key with this issuer ID"

base64 -i "$p12" | gh secret set MACOS_CERTIFICATE_P12 -R "$repo"
printf '%s' "$password" | gh secret set MACOS_CERTIFICATE_PASSWORD -R "$repo"
gh secret set APPLE_API_KEY_P8 -R "$repo" < "$p8"
printf '%s' "$id" | gh secret set APPLE_API_KEY_ID -R "$repo"
printf '%s' "$issuer" | gh secret set APPLE_API_ISSUER_ID -R "$repo"
echo "GitHub has all five:"
gh secret list -R "$repo"
