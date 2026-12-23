# 또바기 교사회 포털

마두동성당 청소년부 주일학교 교사회 포털입니다. GitHub Pages로 열리고 휴대폰 홈 화면에 앱(PWA)으로 설치할 수 있습니다.

PC(폭 761px 이상)는 포털형, 모바일은 앱형으로 배치만 바뀌고 내용과 기능은 공통입니다. 새 화면은 `app.js`의 `PAGE`에 추가하고 `data/menu.json`에 등록합니다.

## 내용 고치기

| 바꿀 것 | 파일 |
| --- | --- |
| 메뉴 추가·삭제·순서 (`bottom: true`면 모바일 하단에 표시, 앞에서부터 4개. `until` 날짜가 지나면 자동으로 숨김) | `data/menu.json` |
| 겨울피정 메뉴 (`files`에 `date`, `title`, `url`) | `data/retreat.json` |
| 공지 (`pin: true`면 강조 표시, `topic: "retreat"`이면 겨울피정 메뉴에도 표시) | `data/notices.json` |
| 일정 | `data/events.json` |
| 회의록 | `data/minutes.json` |
| 교안 (`current`에 `date`, `title`, `url`) | `data/lessons.json` |
| 바로가기 | `data/links.json` |

## 로그인과 DB

공지·일정은 교감단이 앱의 `교감단 관리`에서도 등록할 수 있고, 위 파일 내용과 합쳐서 표시됩니다.

- `config.js`: Supabase 주소와 공개 키(publishable key). `LOGIN_READY`가 `false`이면 로그인 메뉴가 나오지 않습니다. secret key는 절대 넣지 않습니다.
- `backend.js`: DB 연결, `member.js`: 게시판·마이페이지·교감단 관리 화면, `demo.js`: 체험 모드(`?demo=teacher`, `?demo=admin`)
- `supabase/schema.sql`: 테이블과 접근 권한, `supabase/members.sql`: 이름·비밀번호 회원 DB, `supabase/functions/account`: 가입·로그인, `supabase/functions/push`: 푸시 발송(두 함수 모두 `verify_jwt` 끄고 배포), `supabase/schedule.sql`: 기한 알림 예약

이 저장소의 내용과 수정 기록은 누구나 볼 수 있습니다. 학생 이름과 연락처, 비밀번호는 넣지 마세요.
