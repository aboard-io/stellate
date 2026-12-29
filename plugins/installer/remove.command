#!/bin/zsh
# Removes what the Stellate installer put on this Mac, and nothing else. It goes by the installer's own records (receipts): only a
# plug-in one of them names, at exactly that place, that is still ours, is taken. It shows what it found and asks first. What is in
# your home folder goes to your Trash; what is there for everyone on this Mac is deleted, with an administrator's password. Folders stay.
# Nothing in the environment changes where it looks or which tools it runs, but HOME.
setopt null_glob no_nomatch
root= home=${HOME:A}
typeset -a kept seen

# stands in the folder of REL under BASE, and is sure of it: no step on the way there is a link. What is done next is done here, in this
# folder, whatever its path is made to lead to meanwhile
enter() { local at="$1/${2:h}"; builtin cd -q -- "$at" 2>/dev/null && [[ $(builtin pwd -P) == "$at" ]] }
# why the bundle in this folder, from the record ID of the disk or home BASE, is not ours to take; nothing when it is
why() {
  local base=$1 rel=$2 id=$3 b="./${2:t}" owner
  [[ -L $b ]] && { echo "it is a link to somewhere else"; return }
  [[ -d $b ]] || { echo "it is not a plug-in any more"; return }
  # (whoever has the disk's or the home's own Library has what is installed in it)
  owner=$(/usr/bin/stat -f %u "$base/Library") || { echo "its owner cannot be read"; return }
  [[ -n $(/usr/bin/find -P "$b" ! -user "$owner" -print -quit 2>&1) ]] && { echo "it belongs to someone else now"; return }
  [[ -L $b/Contents || -L $b/Contents/Info.plist || $(/usr/bin/plutil -extract CFBundleIdentifier raw "$b/Contents/Info.plist" 2>/dev/null) != ${id%.*} ]] && { echo "it is another maker's"; return }
  /usr/bin/codesign --verify --strict "$b" 2>/dev/null || { echo "it has been changed since it was installed"; return }
}
# the bundles that BASE's records name, each at the only place its kind can be: "ID REL" a line
named() {
  local id rel shape
  for id in ${(f)"$(/usr/sbin/pkgutil --volume "${1:-/}" --pkgs 2>/dev/null)"}; do
    [[ $id =~ '^com\.stellate\.vst\.[a-z0-9-]+\.(clap|vst3|au|app)$' ]] || continue
    case ${id##*.} in clap) shape='Library/Audio/Plug-Ins/CLAP/*.clap';; vst3) shape='Library/Audio/Plug-Ins/VST3/*.vst3';; au) shape='Library/Audio/Plug-Ins/Components/*.component';; app) shape='Applications/Stellate/*.app';; esac
    for rel in ${(f)"$(/usr/sbin/pkgutil --volume "${1:-/}" --only-dirs --files "$id" 2>/dev/null)"}; do
      [[ $rel == ${~shape} && ${#${(s:/:)rel}} == ${#${(s:/:)shape}} && $rel != *'/../'* && ${rel:t} != ._* ]] && print -r -- "$id $rel"
    done
  done
}
# This much runs as the administrator, once the password is given. It trusts nothing found before that: each of the bundles it is given
# ("ID REL") is looked for in the records and looked at again, and deleted from the folder it stands in
everyone() {
  local base=$1 one id rel no some=0; shift
  local -a now=(${(f)"$(named "$base")"})
  for one; do
    id=${one%% *} rel=${one#* }
    if (( ! ${now[(Ie)$one]} )); then no="the installer has no record of it now"; elif ! enter "$base" "$rel"; then no="there is a link on the way to it"; else no=$(why "$base" "$rel" "$id"); fi
    if [[ -z $no ]] && /bin/rm -rf -- "./${rel:t}" && [[ ! -e ./${rel:t} ]]; then /usr/sbin/pkgutil --volume "${base:-/}" --forget "$id" >/dev/null 2>&1; else print -r -- "Left: $base/$rel: ${no:-it could not be deleted}"; some=3; fi
  done
  return $some
}

mine=() everyones=()
for base in "$root" "$home"; do
  for one in ${(f)"$(named "$base")"}; do
    rel=${one#* } b="$base/$rel"; seen+=("$b")
    [[ -e $b || -L $b ]] || continue
    if enter "$base" "$rel"; then no=$(why "$base" "$rel" "${one%% *}"); else no="there is a link on the way to it"; fi
    if [[ -n $no ]]; then kept+=("$b: $no"); elif [[ $base == "$home" ]]; then mine+=("$one"); else everyones+=("$one"); fi
  done
done
builtin cd -q /
# (ours by its name, but not put there by the installer)
for b in {$root,$home}/Library/Audio/Plug-Ins/CLAP/*.clap {$root,$home}/Library/Audio/Plug-Ins/VST3/*.vst3 {$root,$home}/Library/Audio/Plug-Ins/Components/*.component {$root,$home}/Applications/Stellate/*.app; do
  (( ${seen[(Ie)$b]} )) && continue
  [[ $(/usr/bin/plutil -extract CFBundleIdentifier raw "$b/Contents/Info.plist" 2>/dev/null) == com.stellate.vst.* ]] && kept+=("$b: the installer has no record of putting it there")
done

echo
(( $#kept )) && { echo "These are left as they are:"; echo; print -rl -- "  "${^kept}; echo; }
if (( $#mine + $#everyones == 0 )); then echo "Nothing the Stellate installer put here was found."; exit 0; fi
(( $#mine )) && { echo "These will be moved to your Trash:"; echo; for one in $mine; do print -r -- "  $home/${one#* }"; done; echo; }
(( $#everyones )) && { echo "These are for everyone on this Mac. They will be deleted, not moved to the Trash:"; echo; for one in $everyones; do print -r -- "  $root/${one#* }"; done; echo; }
read -r "yes?Type y and press Return to remove them: "
[[ $yes == [yY]* ]] || { echo "Nothing was removed."; exit 0; }

left=0
if (( $#mine )); then
  bin="$home/.Trash/Stellate plug-ins $(/bin/date +%Y-%m-%d\ %H.%M.%S)"
  [[ ! -L $home/.Trash ]] && /bin/mkdir -p "$home/.Trash" && /bin/mkdir "$bin" || { echo "Your Trash cannot be used. Nothing was removed."; exit 1; }
  for one in $mine; do
    id=${one%% *} rel=${one#* }
    if enter "$home" "$rel"; then no=$(why "$home" "$rel" "$id"); else no="there is a link on the way to it"; fi # (again, as it is now)
    if [[ -z $no ]] && /bin/mv -n "./${rel:t}" "$bin/${rel:t}" && [[ ! -e ./${rel:t} ]]; then /usr/sbin/pkgutil --volume "$home" --forget "$id" >/dev/null 2>&1; else print -r -- "Left: $home/$rel${no:+: $no}"; left=1; fi
  done
  builtin cd -q /
fi
if (( $#everyones )); then
  # (one step: the password first, then the looking and the deleting together)
  /usr/bin/sudo /bin/zsh -f -c "setopt null_glob no_nomatch; $(functions enter why named everyone)"$'\neveryone "$@"' remove "$root" $everyones
  case $? in 0) ;; 3) left=1;; *) left=1; echo "These need an administrator's password, and were left:"; for one in $everyones; do [[ -e $root/${one#* } ]] && print -r -- "  $root/${one#* }"; done;; esac
fi
(( left )) && { echo; echo "Some were left, as above. The rest are removed."; exit 1; }
echo "Removed."
