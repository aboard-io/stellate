#!/bin/zsh
# Removes the Stellate plug-ins and their apps. It shows what it found and asks first, and it moves things to the Trash.
# It takes only bundles whose identifier starts with com.stellate.vst. S88_ROOT and S88_HOME point it at another disk and
# home folder, for the test.
root=${S88_ROOT:-} home=${S88_HOME:-$HOME}
setopt null_glob
found=()
for b in {$root,$home}/Library/Audio/Plug-Ins/VST3/*.vst3 {$root,$home}/Library/Audio/Plug-Ins/Components/*.component {$root,$home}/Applications/Stellate/*.app; do
  id=$(/usr/bin/plutil -extract CFBundleIdentifier raw "$b/Contents/Info.plist" 2>/dev/null)
  [[ $id == com.stellate.vst.* ]] && found+=("$b")
done
echo
if (( ! $#found )); then echo "No Stellate plug-ins were found."; exit 0; fi
echo "These will be moved to the Trash:"; echo
print -l "  "${^found}
echo; read -r "yes?Type y and press Return to remove them: "
[[ $yes == [yY]* ]] || { echo "Nothing was removed."; exit 0; }
bin="$home/.Trash/Stellate plug-ins $(date +%Y-%m-%d\ %H.%M.%S)"; mkdir -p "$bin" || exit 1
left=0
for b in $found; do
  to="$bin/${b:t}"
  if [[ -w ${b:h} && -O $b ]]; then mv "$b" "$to"; else sudo mv "$b" "$to"; fi || left=1
done
for d in {$root,$home}/Applications/Stellate; do [[ -d $d ]] && { rmdir "$d" 2>/dev/null || sudo rmdir "$d" 2>/dev/null; }; done
(( left )) && { echo "Some could not be moved. Look in the folders above."; exit 1; }
echo "Removed. They are in the Trash until you empty it."
