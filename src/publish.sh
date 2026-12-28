#!/usr/bin/env bash
# Publishes the page that src/build.ts just wrote as one bot commit on top of the last merge.
# Older bot commits are dropped from main, so below the top there are only merges.
# This rewrites main: a merge that had a bot commit below it gets a new hash.
set -euo pipefail

BOT_NAME="github-actions[bot]"
BOT_EMAIL="41898282+github-actions[bot]@users.noreply.github.com"
GENERATED=(README.md assets)

# Bash turns errexit off inside $(...), so each function called that way turns it on again.

# Anyone can commit under the bot's address, so a commit that changes anything else is kept.
is_bot() {
  [[ "$(git log -1 --format=%ae "$1")" == "$BOT_EMAIL" ]] &&
    git diff --quiet "$1^" "$1" -- . "${GENERATED[@]/#/:(exclude)}"
}

# Prints the tree for commit $1 on the new parent $2. The bot only changes generated files, so
# those come from the new parent, unless the commit changed them itself. This cannot conflict.
replayed_tree() {
  set -e
  if ! git diff --quiet "$1^" "$1" -- "${GENERATED[@]}"; then
    git rev-parse "$1^{tree}"
    return
  fi
  local folder index
  folder="$(mktemp -d)"
  index="$folder/index"
  GIT_INDEX_FILE="$index" git read-tree "$1"
  GIT_INDEX_FILE="$index" git rm -r -q -f --cached --ignore-unmatch -- "${GENERATED[@]}"
  git ls-tree -r "$2" -- "${GENERATED[@]}" | GIT_INDEX_FILE="$index" git update-index --index-info
  GIT_INDEX_FILE="$index" git write-tree
}

# Prints the hash of commit $1 copied onto the parent $2, with its message, author and dates.
replay() {
  set -e
  local tree
  tree="$(replayed_tree "$1" "$2")"
  git cat-file commit "$1" | sed '1,/^$/d' |
    GIT_AUTHOR_NAME="$(git log -1 --format=%an "$1")" \
    GIT_AUTHOR_EMAIL="$(git log -1 --format=%ae "$1")" \
    GIT_AUTHOR_DATE="$(git log -1 --format=%ad --date=raw "$1")" \
    GIT_COMMITTER_NAME="$(git log -1 --format=%cn "$1")" \
    GIT_COMMITTER_EMAIL="$(git log -1 --format=%ce "$1")" \
    GIT_COMMITTER_DATE="$(git log -1 --format=%cd --date=raw "$1")" \
      git commit-tree "$tree" -p "$2"
}

start="$(git rev-parse HEAD)"
base=""
for commit in $(git rev-list --first-parent --reverse "$start"); do
  if is_bot "$commit"; then
    continue
  elif [[ -z "$base" || "$(git rev-parse "$commit^")" == "$base" ]]; then
    base="$commit"
  else
    base="$(replay "$commit" "$base")"
  fi
done

git add -- "${GENERATED[@]}"
tree="$(git write-tree)"
below="$(git rev-parse --verify -q "$start^" || true)"
if [[ "$tree" == "$(git rev-parse "$start^{tree}")" && ("$start" == "$base" || "$below" == "$base") ]]; then
  echo "Nothing changed."
  exit 0
fi

new="$base"
if [[ "$tree" != "$(git rev-parse "$base^{tree}")" ]]; then
  new="$(GIT_AUTHOR_NAME="$BOT_NAME" GIT_AUTHOR_EMAIL="$BOT_EMAIL" \
    GIT_COMMITTER_NAME="$BOT_NAME" GIT_COMMITTER_EMAIL="$BOT_EMAIL" \
    git commit-tree "$tree" -p "$base" -m "chore: update README")"
fi

# The lease stops the push when something was merged during this run. That merge starts its own run.
git push --force-with-lease="main:$start" origin "$new:refs/heads/main"
