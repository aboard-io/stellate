#!/bin/bash
# Puts the five signing secrets in GitHub, for .github/workflows/mac-app.yml and mac-plugins.yml. A person runs it, in a
# terminal: it asks for what is not in the files, shows none of it, and looks at all of it before anything is sent.
#   bash tools/mac-secrets.sh AuthKey_XXXXXXXXXX.p8                    the certificates are taken from this Mac's keychain
#   bash tools/mac-secrets.sh Certificates.p12 AuthKey_XXXXXXXXXX.p8   or from a file, whose password it asks for
#   Certificates.p12   "Developer ID Application" and "Developer ID Installer" with their keys, exported together from Keychain Access
#   AuthKey_….p8       an App Store Connect API key, with the name that Apple gave it
set -euo pipefail
repo=${S88_REPO:-aboard-io/stellate}
stop() { echo "$1" >&2; echo "Nothing was sent." >&2; exit 1; }
case $# in
  1) p12= p8=$1 ;;
  2) p12=$1 p8=$2; [ -r "$p12" ] || stop "Cannot read $p12" ;;
  *) stop "Give the .p8, and a .p12 if the certificates are not in the keychain: bash tools/mac-secrets.sh AuthKey_XXXXXXXXXX.p8" ;;
esac
[ -r "$p8" ] || stop "Cannot read $p8"
id=$(basename "$p8" .p8); id=${id#AuthKey_}
[[ $id =~ ^[A-Z0-9]{10}$ ]] || stop "The .p8 should be named AuthKey_ and its ten letters, as Apple named it"
gh auth status >/dev/null 2>&1 || stop "Sign in to GitHub first: gh auth login"

# The two certificates of the keychain with their keys as one .p12, under a password that nobody has to know. Only these two: what else
# is in the keychain goes into a keychain made for this, is taken out of it there, and that one is deleted at the end, whatever happens
fromKeychain() {
  umask 077
  local all="$tmp/all.p12" kc="$tmp/two.keychain-db" one
  echo "macOS asks whether the keys may be exported: type this Mac's password there, and choose Allow."
  security export -k "${S88_KEYCHAIN:-login.keychain-db}" -t identities -f pkcs12 -P "$password" -o "$all" >/dev/null || stop "The certificates were not exported"
  security create-keychain -p "$password" "$kc"
  security unlock-keychain -p "$password" "$kc"
  security import "$all" -k "$kc" -f pkcs12 -P "$password" -A >/dev/null
  rm -f "$all"
  for one in $(security find-identity "$kc" | grep -E '^ +[0-9]+\) ' | grep -v '"Developer ID ' | awk '{print $2}' | sort -u); do
    security delete-identity -Z "$one" "$kc" >/dev/null
  done
  security set-key-partition-list -S apple-tool:,apple: -s -k "$password" "$kc" >/dev/null 2>&1 || true
  security export -k "$kc" -t identities -f pkcs12 -P "$password" -o "$p12" >/dev/null || stop "The certificates were not exported"
}
if [ -z "$p12" ]; then
  tmp=$(mktemp -d)
  trap 'security delete-keychain "$tmp/two.keychain-db" 2>/dev/null; rm -rf "$tmp"' EXIT
  p12=$tmp/Certificates.p12 password=$(/usr/bin/openssl rand -hex 24)
  fromKeychain
else
  read -rsp "Password of $(basename "$p12"): " password; echo
fi
# (Apple's own openssl: Keychain Access writes a form that newer ones refuse)
names=$(P12_PASSWORD=$password /usr/bin/openssl pkcs12 -in "$p12" -nokeys -passin env:P12_PASSWORD 2>/dev/null) || stop "That password does not open $(basename "$p12")"
for kind in Application Installer; do
  grep -q "Developer ID $kind: " <<< "$names" || stop "$(basename "$p12") has no \"Developer ID $kind\" certificate. In Keychain Access choose both, with their keys, and export them together"
done
echo "Both certificates are in it."
[ -z "${S88_TRY:-}" ] || { echo "Only tried: nothing was sent."; exit 0; }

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
