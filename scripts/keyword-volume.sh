#!/usr/bin/env bash
# 네이버 검색광고 API로 키워드 월간 검색량을 본다.
# 쓰는 법: bash scripts/keyword-volume.sh "동상 응급처치" "동상 증상" (한 번에 5개까지)
# 키는 환경 변수에서만 읽는다(NAVER_AD_CUSTOMER_ID, NAVER_AD_ACCESS_LICENSE, NAVER_AD_SECRET_KEY). 파일·로그에 적지 않는다.
set -euo pipefail
: "${NAVER_AD_CUSTOMER_ID:?환경 변수가 없어요}" "${NAVER_AD_ACCESS_LICENSE:?환경 변수가 없어요}" "${NAVER_AD_SECRET_KEY:?환경 변수가 없어요}"
[ $# -ge 1 ] || { echo "키워드를 1~5개 넣어 주세요"; exit 1; }
# API는 키워드 안의 공백을 받지 않는다: 공백을 빼고 쉼표로 잇는다
hint=$(printf '%s\n' "$@" | tr -d ' ' | paste -sd, -)
ts=$(($(date +%s) * 1000))
sig=$(printf '%s' "${ts}.GET./keywordstool" | openssl dgst -sha256 -hmac "$NAVER_AD_SECRET_KEY" -binary | base64)
curl -sS -m 30 -G "https://api.searchad.naver.com/keywordstool" \
  --data-urlencode "hintKeywords=${hint}" -d "showDetail=1" \
  -H "X-Timestamp: ${ts}" -H "X-API-KEY: ${NAVER_AD_ACCESS_LICENSE}" \
  -H "X-Customer: ${NAVER_AD_CUSTOMER_ID}" -H "X-Signature: ${sig}" |
python3 -I -c '
import sys, json
want = [w.replace(" ", "") for w in sys.argv[1:]]
d = json.load(sys.stdin)
rows = d.get("keywordList")
if rows is None:
    print("조회 실패:", json.dumps(d, ensure_ascii=False)[:300]); sys.exit(1)
num = lambda v: v if isinstance(v, int) else 5  # "< 10"은 5로 친다
rows.sort(key=lambda r: -(num(r["monthlyPcQcCnt"]) + num(r["monthlyMobileQcCnt"])))
print("키워드 | PC | 모바일 | 광고 경쟁  (월간 검색 수, ★ = 넣은 키워드, 아래는 연관 키워드 30개)")
for r in [r for r in rows if r["relKeyword"] in want] + [r for r in rows if r["relKeyword"] not in want][:30]:
    print(("★ " if r["relKeyword"] in want else "  ") + r["relKeyword"], "|", r["monthlyPcQcCnt"], "|", r["monthlyMobileQcCnt"], "|", r.get("compIdx", "-"))
' "$@"
