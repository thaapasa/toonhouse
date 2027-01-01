#!/usr/bin/env bash
# Claude Code hook that stops Claude from reading .env, which has secrets.
# Blocks .env and its variants, such as .env.local, but not .env.example.
# It checks the text of shell commands, so it prevents accidents, but a command
# that hides the file name gets through.
set -euo pipefail

block() {
  echo "Blocked: $1" >&2
  exit 2
}

command -v jq >/dev/null || block "the .env hook needs jq, which isn't installed."

input=$(cat)
field() { jq -r "$1 // empty" <<<"$input"; }

# Matches .env as a file name, but not process.env or .environment.
env_file='(^|[^[:alnum:]_)])\.env($|[^[:alnum:]_])'

mentions_env() {
  sed -E 's/\.env\.example//g' <<<"$1" | grep -qiE "$env_file"
}

# Whether the words are a recursive grep of the whole project, which also prints
# the lines of .env.
greps_project() {
  local word is_grep="" recursive="" names=0
  for word in "$@"; do
    word=${word//[\"\']/}
    if [ -z "$is_grep" ]; then
      [[ ${word##*/} =~ ^[ef]?grep$ ]] && is_grep=1
      [ "$word" = git ] && return 1
      continue
    fi
    case $word in
      --recursive | --dereference-recursive) recursive=1 ;;
      --*) ;;
      -*[rR]*) recursive=1 ;;
      -* | *'>'*) ;;
      . | ./ | '*' | './*' | '$PWD' | "${CLAUDE_PROJECT_DIR:-$PWD}" | "${CLAUDE_PROJECT_DIR:-$PWD}/") names=-99 ;;
      *) names=$((names + 1)) ;;
    esac
  done
  # A pattern without a path searches the current folder.
  [ -n "$recursive" ] && [ "$names" -le 1 ]
}

command=$(field .tool_input.command)
if [ -n "$command" ]; then
  if mentions_env "$command"; then
    block "the command mentions .env, which Claude may not read. Use .env.example for the variable names. If you only need the text \".env\", such as in a commit message, put it in a file with the Write tool."
  fi
  # Replaces the quoted texts that have a separator, such as the pattern "a|b", so
  # that they don't split the command.
  quoted_separators="s/'[^']*[|;&()][^']*'/TEXT/g; s/\"[^\"]*[|;&()][^\"]*\"/TEXT/g"
  while read -ra words; do
    if greps_project "${words[@]+"${words[@]}"}"; then
      block "a recursive grep of the whole project also reads .env. Use git grep, or name the folders."
    fi
  done < <(sed -E "$quoted_separators" <<<"$command" | tr '|;&()' '\n')
fi

for path in "$(field .tool_input.file_path)" "$(field .tool_input.path)" "$(field .tool_input.glob)"; do
  [ -n "$path" ] || continue
  # A link to .env counts too.
  target=$(readlink "$path" || true)
  if mentions_env "$path" || mentions_env "$target"; then
    block "Claude may not read .env. Use .env.example for the variable names."
  fi
done
