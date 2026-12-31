#!/bin/zsh
# Removes what the Stellate installer put on this Mac, and nothing else. It goes by the installer's own records (receipts): only a
# plug-in one of them names, at exactly that place, that is still ours, is taken. It shows what it found and asks first. What is in
# your home folder goes to your Trash; what is there for everyone on this Mac is deleted, with an administrator's password. Folders stay.
# Nothing in the environment changes where it looks or which tools it runs, but HOME.
root= home=${HOME:A}
typeset -a kept seen

# stands in the folder of REL under BASE, and is sure of it: no step on the way there is a link. What is done next is done here, in this
# folder, whatever its path is made to lead to meanwhile
enter() { local at="$1/${2:h}"; builtin cd -q -- "$at" 2>/dev/null && [[ $(builtin pwd -P) == "$at" ]] }
# why the bundle in this folder, from the record ID of the disk or home BASE, is not ours to take; nothing when it is
why() {
  local base=$1 rel=$2 id=$3 b="./${2:t}" owner
  [[ -L $b ]] && { echo "it is a link to somewhere else"; return }
  [[ -e $b ]] || return 0 # stale receipt
  if [[ ${rel:e} == data ]]; then
    [[ -f $b && $(/usr/bin/shasum -a 256 "$b" 2>/dev/null) == "${id##*.}  $b" ]] || { echo "the shared sounds have changed"; return }
  elif [[ ${rel:e} == dylib ]]; then
    [[ -f $b && $(/usr/bin/otool -D "$b" 2>/dev/null | /usr/bin/tail -1) == "@loader_path/../../../${rel:t}" ]] || { echo "another library"; return }
  else
    [[ -d $b ]] || { echo "it is not a plug-in any more"; return }
  fi
  # (whoever has the disk's or the home's own Library has what is installed in it)
  owner=$(/usr/bin/stat -f %u "$base/Library") || { echo "its owner cannot be read"; return }
  [[ -n $(/usr/bin/find -P "$b" ! -user "$owner" -print -quit 2>&1) ]] && { echo "it belongs to someone else now"; return }
  [[ ${rel:e} == data ]] && return 0
  local expected=${id%.*}
  [[ $id == com.stellate.vst.suite.app ]] && expected=$id
  if [[ -d $b ]]; then
    [[ -L $b/Contents || -L $b/Contents/Info.plist || $(/usr/bin/plutil -extract CFBundleIdentifier raw "$b/Contents/Info.plist" 2>/dev/null) != "$expected" ]] && { echo "it is another maker's"; return }
  fi
  /usr/bin/codesign --verify --strict "$b" 2>/dev/null || { echo "it has been changed since it was installed"; return }
}
# Fixed historical inventory. Neither names nor versions come from a
# directory listing. Keep these even when a product leaves the catalog.
inventory() {
  # Begin upgrade inventory
  local -a products=(
    "stellate Stellate"
    "west-distributor West Distributor"
    "drone-lab Drone Lab"
    "stellate-piano Stellate Piano"
    "stellate-guitar Stellate Guitar"
    "stellate-strings Stellate Strings"
    "stellate-brass Stellate Brass"
    "stellate-winds Stellate Winds"
    "stellate-struck Stellate Struck"
    "silverfish Silverfish"
    "walnut Walnut"
    "quintet Quintet"
    "field-case Field Case"
    "orrery Orrery"
    "hundred Hundred"
    "boom-machine Boom Machine"
    "club-machine Club Machine"
    "fuzz-lab Fuzz Lab"
    "filter-lab Filter Lab"
    "limit-lab Limit Lab"
    "freq-lab Freq Lab"
    "delay-lab Delay Lab"
    "verb-lab Verb Lab"
    "mod-lab Mod Lab"
    "pitch-lab Pitch Lab"
    "beat-lab Beat Lab"
    "loop-lab Loop Lab"
    "bucket Bucket" "worn-tape Worn Tape" "spring-tank Spring Tank"
    "grains Grains" "surgical-eq Surgical EQ"
  )
  local -a revisions=(
    0ff60a7707d4a6ca 2633b1f32b5bcd6b 270aae0260d075cd 3e2b86337f2a964b
    583db0dfc769c94f 6004f1e713291fe2 63a9328fbc37cc10 718677bdbfde81c4
    9d938a70018afc85 bb95b49afed80760 fa6c35578413a0dd
  )
  # End upgrade inventory
  local fmt dir ext item
  for fmt in clap vst3 au app; do
    [[ -z $1 || $1 == "$fmt" ]] || continue
    case $fmt in
      clap) dir=Library/Audio/Plug-Ins/CLAP; ext=clap;;
      vst3) dir=Library/Audio/Plug-Ins/VST3; ext=vst3;;
      au) dir=Library/Audio/Plug-Ins/Components; ext=component;;
      app) dir=Applications/Stellate; ext=app;;
    esac
    # The install hook passes a format. It must never take the new suite.
    [[ -n $1 ]] || print -r -- "com.stellate.vst.suite.$fmt $dir/Stellate.$ext"
    for item in $products; do
      print -r -- "com.stellate.vst.${item%% *}.$fmt $dir/${item#* }.$ext"
    done
    for item in $revisions; do
      print -r -- "com.stellate.vst.runtime.$item.$fmt $dir/Stellate-$item.dylib"
    done
  done
}

named() {
  local one id rel kind
  local -a receipts files
  receipts=(${(f)"$(/usr/sbin/pkgutil --volume "${1:-/}" --pkgs 2>/dev/null)"})
  local -a candidates
  candidates=(${(f)"$(inventory "$2")"})
  # The shared bank is content addressed. Only the remover can take it.
  if [[ -z $2 ]]; then
    for id in $receipts; do
      [[ $id =~ '^com[.]stellate[.]vst[.]data[.][0-9a-f]{64}$' ]] || continue
      candidates+=("$id Library/Application Support/Stellate/${id##*.}/Stellate.data")
    done
  fi
  for one in $candidates; do
    id=${one%% *} rel=${one#* }
    (( ${receipts[(Ie)$id]} )) || continue
    kind=--only-dirs
    [[ ${rel:e} == (dylib|data) ]] && kind=--only-files
    files=(${(f)"$(/usr/sbin/pkgutil --volume "${1:-/}" "$kind" --files "$id" 2>/dev/null)"})
    (( ${files[(Ie)$rel]} )) || continue
    print -r -- "$one"
  done
  return 0
}

# Same checks after the password, in the home folder and at upgrade.
take() {
  local base=$1 bin=$2 one id rel no some=0; shift 2
  local -a now=(${(f)"$(named "$base")"})
  for one; do
    id=${one%% *} rel=${one#* }
    if (( ! ${now[(Ie)$one]} )); then no="the installer has no record of it now"
    elif ! enter "$base" "$rel"; then no="there is a link on the way to it"
    else
      no=$(why "$base" "$rel" "$id")
      if [[ -z $no && -e ./${rel:t} ]]; then
        local dest=${rel:t}
        [[ ${rel:e} == data ]] && dest="${id##*.}.data"
        if [[ -n $bin ]]; then /bin/mv -n "./${rel:t}" "$bin/$dest"
        else /bin/rm -rf -- "./${rel:t}"
        fi
        [[ $? == 0 && ! -e ./${rel:t} && ! -L ./${rel:t} ]] || no="it could not be removed"
      fi
    fi
    if [[ -z $no ]]; then
      /usr/sbin/pkgutil --volume "${base:-/}" --forget "$id" >/dev/null 2>&1 || no="could not forget $id"
    fi
    if [[ -n $no ]]; then print -r -- "Left: $base/$rel: $no"; some=3
    else print -r -- "Removed: $base/$rel ($id)"
    fi
  done
  return $some
}

mine=() everyones=()
for base in "$root" "$home"; do
  for one in ${(f)"$(named "$base")"}; do
    rel=${one#* } b="$base/$rel"; seen+=("$b")
    if enter "$base" "$rel"; then no=$(why "$base" "$rel" "${one%% *}"); else no="there is a link on the way to it"; fi
    if [[ -n $no ]]; then kept+=("$b: $no"); elif [[ $base == "$home" ]]; then mine+=("$one"); else everyones+=("$one"); fi
  done
done
builtin cd -q /
# (ours by its name, but not put there by the installer)
for base in "$root" "$home"; do
  for one in ${(f)"$(inventory)"}; do
    rel=${one#* } b="$base/$rel"
    (( ${seen[(Ie)$b]} )) && continue
    [[ -d $b && ! -L $b ]] || continue
    enter "$base" "$rel" && [[ -z $(why "$base" "$rel" "${one%% *}") ]] && kept+=("$b: the installer has no record of putting it there")
  done
done
builtin cd -q /

echo
(( $#kept )) && { echo "These are left as they are:"; echo; print -rl -- "  "${^kept}; echo; }
if (( $#mine + $#everyones == 0 )); then echo "Nothing the Stellate installer put here was found."; exit 0; fi
(( $#mine )) && { echo "These will be moved to your Trash:"; echo; for one in $mine; do print -r -- "  $home/${one#* } (${one%% *})"; done; echo; }
(( $#everyones )) && { echo "These are for everyone on this Mac. They will be deleted, not moved to the Trash:"; echo; for one in $everyones; do print -r -- "  $root/${one#* } (${one%% *})"; done; echo; }
read -r "yes?Type y and press Return to remove them: "
[[ $yes == [yY]* ]] || { echo "Nothing was removed."; exit 0; }

left=0
if (( $#mine )); then
  bin="$home/.Trash/Stellate plug-ins $(/bin/date +%Y-%m-%d\ %H.%M.%S)"
  [[ ! -L $home/.Trash ]] && /bin/mkdir -p "$home/.Trash" && /bin/mkdir "$bin" || { echo "Your Trash cannot be used. Nothing was removed."; exit 1; }
  take "$home" "$bin" "$mine[@]" || left=1
  builtin cd -q /
fi
if (( $#everyones )); then
  # (one step: the password first, then the looking and the deleting together)
  /usr/bin/sudo /bin/zsh -f -c "$(functions enter why inventory named take)"$'\ntake "$@"' remove "$root" "" $everyones
  case $? in 0) ;; 3) left=1;; *) left=1; echo "These need an administrator's password, and were left:"; for one in $everyones; do [[ -e $root/${one#* } ]] && print -r -- "  $root/${one#* }"; done;; esac
fi
(( left )) && { echo; echo "Some were left, as above. The rest are removed."; exit 1; }
echo "Removed."
