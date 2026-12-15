#!/usr/bin/env bash
# 자동 리뷰 횟수 상한(선택) — auto-code-review.sh · auto-design-review.sh 가 source 한다.
#
#   상한 N 을 두면, 이 세션에서 «마지막 커밋 뒤로» 리뷰를 N회차 시작한 다음부터는 두 훅이 더 요구하지 않는다
#   (코드 리뷰·코덱스·디자인 QA 를 합쳐서 센다 — 고친 뒤 다시 리뷰하는 일이 끝없이 이어지지 않게).
#   회차(2026-12-15 사용자 결정): 한 응답에서 동시에 돌린 리뷰(예: 코드 리뷰 + 디자인 QA)는 한 회차다. 1차에서 🔴 가 나와 고쳤으면
#   2차 · 3차까지 돈다 — 2차에서 둘을 같이 돌렸다고 «2번 채웠다» 며 멈추지 않게.
#   상한이 있으면 코드 리뷰 훅은 큰 변경에도 /code-review 하나만 요구한다(코덱스 교차검증은 생략).
#
#   상한 두는 곳(앞이 우선):
#     1) 환경변수 AUTO_REVIEW_MAX
#     2) .claude/review-max.local — 숫자 한 줄. git 에 올리지 않는다(컴퓨터마다 다르게 둔다)
#   둘 다 없거나 숫자가 아니면 상한 없음(예전 동작 그대로).
#
#   🔴 가 나오면 0으로(2026-12-08 사용자 결정): 리뷰 결과에 «CRITICAL: <🔴 개수>» 가 1 이상이면 그 리뷰를 고친 것으로 보고
#   그 결과 뒤로 다시 센다 — 크리티컬을 고친 코드를 검증 없이 끝내지 않게. 리뷰어(diff-review · design-qa 스킬 →
#   code-reviewer · design-reviewer 서브에이전트)가 결과 끝에 그 한 줄을 적는다. 읽는 곳은 리뷰 도구 호출의 결과뿐이다
#   (tool_result 의 tool_use_id, 뒤에서 돈 서브에이전트 알림의 <tool-use-id>) — 파일을 읽은 결과 등에 같은 글자가 있어도 속지 않는다.
#   본문에서 돌린 스킬(/code-review · /design-qa)은 결과가 내 글이라 읽지 못한다 — 서브에이전트로 돌려야 되돌림이 된다.
#
#   리뷰로 세는 것: 스킬 code-review·diff-review·codex·design-qa, 서브에이전트 code-reviewer·design-reviewer,
#                  셸에서 돌린 `codex exec`·`codex review`(명령의 맨 앞이나 `;`·`&&`·`|`·줄바꿈 바로 뒤에 올 때만 —
#                  글자만 들어 있는 다른 명령은 세지 않는다). 실패한 실행도 한 번으로 센다(구분할 수 없다).

# 상한 값(숫자) 또는 빈 문자열
review_cap() {
  local project_dir="$1" v="${AUTO_REVIEW_MAX:-}"
  if [ -z "$v" ] && [ -f "$project_dir/.claude/review-max.local" ]; then
    v="$(head -n 1 "$project_dir/.claude/review-max.local" 2>/dev/null)"
  fi
  v="$(printf '%s' "$v" | tr -d '[:space:]')"
  case "$v" in ''|*[!0-9]*) printf '' ;; *) printf '%s' "$v" ;; esac
}

# 이 세션이 마지막 커밋 뒤로(그리고 🔴 가 나온 마지막 리뷰 결과 뒤로) 시작한 리뷰 회차(한 응답의 리뷰들은 한 번). 트랜스크립트를 못 읽으면 0(상한에 걸리지
# 않는다 — 덜 거른다).
#   «마지막 커밋 뒤» 는 시각으로 가린다: 트랜스크립트 줄의 timestamp 가 HEAD 커밋 시각보다 뒤인 리뷰만 센다.
#   (명령 글자에서 `git commit` 을 찾는 방식은 그 글자가 든 다른 명령에 속는다.) 시각이 없는 줄은 센다.
#   «🔴 뒤» 는 줄 순서로 가린다: 리뷰 도구 호출의 결과 중 CRITICAL 이 1 이상인 마지막 줄 뒤의 리뷰만 센다.
reviews_since_commit() {
  local transcript="$1" head_epoch n
  [ -n "$transcript" ] && [ -f "$transcript" ] || { printf '0'; return; }
  head_epoch="$(git log -1 --format=%ct 2>/dev/null)"
  case "$head_epoch" in ''|*[!0-9]*) head_epoch=0 ;; esac
  n="$(jq -rn --argjson head "$head_epoch" '
      # 리뷰 도구 호출이면 1, 아니면 빈 값
      def review_use:
        (.input.command? // "") as $cmd
        | if   (.name? == "Skill"
                and ((.input.skill? // "") | IN("code-review", "diff-review", "codex", "design-qa"))) then 1
          elif (.name? == "Agent"
                and ((.input.subagent_type? // "") | IN("code-reviewer", "design-reviewer"))) then 1
          elif (.name? == "Bash" and ($cmd | test("(^|[;&|\n])\\s*codex\\s+(exec|review)(\\s|$)"))) then 1
          else empty end;
      def critical: test("CRITICAL:\\s*[1-9]");
      [ inputs | select(type == "object") ] as $rows
      # 리뷰 도구 호출의 id
      | ([ $rows[] | select(.type? == "assistant") | .message.content[]? | select(.type? == "tool_use")
           | select(review_use == 1) | .id? | strings ]) as $ids
      # 🔴 가 나온 마지막 리뷰 결과의 줄 번호(없으면 -1)
      | ([ $rows | to_entries[] | select(.value.type? == "user")
           | .key as $i | .value.message.content? as $c
           | if ($c | type) == "string" then
               select([ $ids[] as $id | $c | contains("<tool-use-id>" + $id + "</tool-use-id>") ] | any)
               | select($c | critical) | $i
             else
               $c[]? as $part
               | if ($part.type? == "tool_result") then
                   select(($part.tool_use_id? // "") | IN($ids[]))
                   | select(($part.content? // "") | tostring | critical) | $i
                 elif ($part.type? == "text") then
                   ($part.text? // "") as $t
                   | select([ $ids[] as $id | $t | contains("<tool-use-id>" + $id + "</tool-use-id>") ] | any)
                   | select($t | critical) | $i
                 else empty end
             end ] | max // -1) as $reset
      # 회차로 센다 — 한 응답에서 동시에 돌린 리뷰(코드 리뷰 + 디자인 QA)는 한 번. 트랜스크립트는 한 응답의 도구 호출을
      # 같은 message.id 의 여러 줄(또는 한 줄의 여러 content)로 적으므로 리뷰가 든 응답의 id 를 센다(id 가 없으면 줄마다 하나)
      | [ $rows | to_entries[] | select(.key > $reset)
          # 모델이 낸 줄만 — 같은 내용을 한 번 더 적어 두는 줄(api-request-blob, 시각 없음)까지 세면 두 배가 된다
          | select(.value.type? == "assistant")
          | .key as $line | .value
          | (.timestamp? // null) as $ts
          | ($ts | if type == "string"
                   then (try (sub("\\.[0-9]+Z$"; "Z") | fromdateiso8601) catch null)
                   else null end) as $at
          | select($at == null or $at > $head)
          | select([ .message.content[]? | select(.type? == "tool_use") | review_use ] | length > 0)
          | (.message.id? // ("line-" + ($line | tostring))) ]
      | unique | length' "$transcript" 2>/dev/null)"
  case "$n" in ''|*[!0-9]*) printf '0' ;; *) printf '%s' "$n" ;; esac
}

# 상한이 있고 이미 그만큼 돌렸으면 0(참)
review_cap_reached() {
  local cap="$1" done_count="$2"
  [ -n "$cap" ] && [ "$done_count" -ge "$cap" ]
}
