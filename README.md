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

이 저장소의 내용과 수정 기록은 누구나 볼 수 있습니다. 학생 이름과 연락처, 비밀번호는 넣지 마세요.
