# Render 무료 테스트 배포

이 브랜치는 FE와 FastAPI를 한 컨테이너에서 제공합니다. Dockerfile은 TeacherPick/Backend의 a73a838을 내려받고 빌드 시 backend.patch를 적용합니다. DB 연결 풀은 최대 4개이며 메일은 BREVO_API_KEY가 있으면 Brevo HTTPS API로 보냅니다. 로컬에서는 기존 SMTP 설정을 사용할 수 있습니다.

Render에서 render.yaml을 사용하거나 Docker 웹 서비스로 이 브랜치를 선택합니다. 무료 플랜과 수동 배포를 유지합니다. 외부 MySQL 8.4의 빈 DB를 준비하고 DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD를 설정합니다. 서버 인증서 검증에 사용할 CA 경로를 DB_SSL_CA로 설정합니다. 사설 CA는 Render Secret File로 추가합니다. SMTP_SENDER에는 Brevo에서 인증한 발신 주소를 사용합니다. 수동 생성 시 RESET_CODE_PEPPER에는 무작위 비밀값을 32자 이상 지정합니다.

시작할 때 Alembic이 DB에 마이그레이션을 적용합니다. /api/v1/health에서 DB 연결을 확인합니다. 테스트 계정으로 가입한 후 비밀번호 찾기에서 메일을 수신하고 새 비밀번호로 로그인합니다. 무료 DB는 백업과 용량에 제한이 있으므로 실제 개인정보는 사용하지 마세요.

테스트는 FE 루트에서 node --test tests/api.test.cjs를 실행합니다. 메일 API 응답 테스트는 패치가 적용된 백엔드 루트에서 python -m unittest discover -s <FE의 절대 경로>/deploy 로 실행합니다.

Clever Cloud 공유 클러스터는 일반 호스트 이름이 없는 자체 발급 인증서를 사용합니다. DB_SSL_CA가 clever-cloud-pinned이면 deploy/mysql-leaf.pem의 서버 인증서만 신뢰합니다. 인증서 교체 시 서비스 제공자와 지문을 확인하고 이 파일을 갱신하세요. 다른 DB는 해당 CA 경로와 호스트 이름 검증을 사용합니다.
