#!/bin/zsh
# Removes what the Stellate installer put on this Mac, and nothing else. It goes by the installer's own records (receipts): only a
# plug-in one of them names, at exactly that place, that is still ours, is taken. It shows what it found and asks first. What is in
# your home folder goes to your Trash; what is there for everyone on this Mac is deleted, with an administrator's password. Folders stay.
# S88_ROOT, S88_HOME and S88_PKGUTIL point it at another disk, home folder and record of what is installed, for the test.
setopt null_glob no_nomatch
root=${S88_ROOT:-} home=${S88_HOME:-$HOME} pkgutil=${S88_PKGUTIL:-/usr/sbin/pkgutil}
typeset -a take ids where kept seen

# why BUNDLE under BASE, from the package for plug-in WHICH, is not ours to take; nothing when it is
why() {
  local base=$1 rel=$2 which=$3 b="$1/$2" at="$1" step owner
  for step in ${(s:/:)rel}; do at="$at/$step"; [[ -L $at ]] && { echo "${at} is a link to somewhere else"; return }; done
  [[ -d $b ]] || { echo "it is not a plug-in any more"; return }
  # (whoever has the disk's or the home's own Library has what is installed in it)
  owner=$(/usr/bin/stat -f %u "$base/Library") || { echo "its owner cannot be read"; return }
  [[ -n $(/usr/bin/find -P "$b" ! -user "$owner" -print -quit 2>&1) ]] && { echo "it belongs to someone else now"; return }
  [[ -L $b/Contents || -L $b/Contents/Info.plist || $(/usr/bin/plutil -extract CFBundleIdentifier raw "$b/Contents/Info.plist" 2>/dev/null) != com.stellate.vst.$which ]] && { echo "it is another maker's"; return }
  /usr/bin/codesign --verify --strict "$b" 2>/dev/null || { echo "it has been changed since it was installed"; return }
}

for base in "$root" "$home"; do
  for id in ${(f)"$("$pkgutil" --volume "${base:-/}" --pkgs 2>/dev/null)"}; do
    [[ $id =~ '^com\.stellate\.vst\.([a-z0-9-]+)\.(vst3|au|app)$' ]] || continue
    which=$match[1] format=$match[2]
    case $format in vst3) shape='Library/Audio/Plug-Ins/VST3/*.vst3';; au) shape='Library/Audio/Plug-Ins/Components/*.component';; app) shape='Applications/Stellate/*.app';; esac
    for rel in ${(f)"$("$pkgutil" --volume "${base:-/}" --only-dirs --files "$id" 2>/dev/null)"}; do
      [[ $rel == ${~shape} && ${#${(s:/:)rel}} == ${#${(s:/:)shape}} && $rel != *'/../'* && ${rel:t} != ._* ]] || continue
      b="$base/$rel"; seen+=("$b")
      [[ -e $b || -L $b ]] || continue
      no=$(why "$base" "$rel" "$which")
      if [[ -n $no ]]; then kept+=("$b: $no"); else take+=("$b"); ids+=("$id"); where+=("$base"); fi
    done
  done
done
# (ours by its name, but not put there by the installer)
for b in {$root,$home}/Library/Audio/Plug-Ins/VST3/*.vst3 {$root,$home}/Library/Audio/Plug-Ins/Components/*.component {$root,$home}/Applications/Stellate/*.app; do
  (( ${seen[(Ie)$b]} )) && continue
  [[ $(/usr/bin/plutil -extract CFBundleIdentifier raw "$b/Contents/Info.plist" 2>/dev/null) == com.stellate.vst.* ]] && kept+=("$b: the installer has no record of putting it there")
done

echo
(( $#kept )) && { echo "These are left as they are:"; echo; print -rl -- "  "${^kept}; echo; }
if (( ! $#take )); then echo "Nothing the Stellate installer put here was found."; exit 0; fi
mine=() everyones=()
for i in {1..$#take}; do if [[ $where[i] == "$home" ]]; then mine+=($i); else everyones+=($i); fi; done
(( $#mine )) && { echo "These will be moved to your Trash:"; echo; for i in $mine; do print -r -- "  $take[i]"; done; echo; }
(( $#everyones )) && { echo "These are for everyone on this Mac. They will be deleted, not moved to the Trash:"; echo; for i in $everyones; do print -r -- "  $take[i]"; done; echo; }
read -r "yes?Type y and press Return to remove them: "
[[ $yes == [yY]* ]] || { echo "Nothing was removed."; exit 0; }

left=0
if (( $#mine )); then
  bin="$home/.Trash/Stellate plug-ins $(date +%Y-%m-%d\ %H.%M.%S)"
  [[ ! -L $home/.Trash ]] && mkdir -p "$home/.Trash" && mkdir "$bin" || { echo "Your Trash cannot be used. Nothing was removed."; exit 1; }
  for i in $mine; do
    no=$(why "$home" "${take[i]#$home/}" "${${ids[i]#com.stellate.vst.}%.*}") # (again, as it is now)
    if [[ -z $no ]] && mv -n "$take[i]" "$bin/${take[i]:t}" && [[ ! -e $take[i] ]]; then "$pkgutil" --volume "$home" --forget "$ids[i]" >/dev/null 2>&1; else echo "Left: $take[i]${no:+: $no}"; left=1; fi
  done
fi
if (( $#everyones )); then
  as=(sudo); [[ $(/usr/bin/stat -f %u "$root/Library") == $UID ]] && as=()
  for i in $everyones; do
    no=$(why "$root" "${take[i]#$root/}" "${${ids[i]#com.stellate.vst.}%.*}")
    if [[ -z $no ]] && $as /bin/rm -rf -- "$take[i]" && [[ ! -e $take[i] ]]; then $as "$pkgutil" --volume "${root:-/}" --forget "$ids[i]" >/dev/null 2>&1; else echo "Left: $take[i]${no:+: $no}"; left=1; fi
  done
fi
(( left )) && { echo; echo "Some were left, as above. The rest are removed."; exit 1; }
echo "Removed."
