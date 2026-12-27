# BLACKOUT ECHO

브라우저에서 플레이하는 2–4인 협동 공포 탐색 게임입니다. 플레이어는 정전된 연구소에서 서로의 목소리와 손전등만 의지해 탈출 단서를 찾습니다.

## 로컬 실행
```bash
npm install
npm run dev
```

- 게임: http://localhost:5173
- WebSocket: ws://localhost:10000/ws
- 음성채팅은 HTTPS 또는 localhost에서 마이크 권한이 필요합니다.

## Render + GitHub 배포
1. GitHub에 이 저장소를 push합니다.
2. Render에서 **New > Blueprint**를 선택하고 저장소의 `render.yaml`을 연결합니다.
3. 생성된 서비스 URL로 접속합니다. 프런트엔드와 `/ws` WebSocket이 같은 도메인에서 동작합니다.

## 조작
- WASD / 방향키: 이동
- Shift: 달리기
- Space: 손전등 펄스
- V: 음성채팅 음소거
- 방 코드와 이름을 공유해 입장하세요.
