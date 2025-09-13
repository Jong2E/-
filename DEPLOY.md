# 🚀 Smart Calendar 배포 가이드

## 📦 GitHub 저장소 설정

### 1. GitHub 저장소 생성
1. GitHub 웹사이트 접속: https://github.com
2. 새 저장소 생성:
   - **Name**: `smart-calendar-ai`
   - **Description**: `🤖 AI-powered Smart Calendar with natural language processing`
   - **Public** 저장소로 설정
   - README 초기화 **체크 해제**

### 2. 로컬 코드 푸시
```bash
cd /home/user/webapp
git remote set-url origin https://github.com/YOUR_USERNAME/smart-calendar-ai.git
git push -u origin main
```

## 🛠️ 로컬 개발 환경 설정

### 1. 의존성 설치
```bash
npm install
```

### 2. 환경 변수 설정
`.env` 파일 생성:
```env
GEMINI_API_KEY=your_gemini_api_key_here
PORT=3000
NODE_ENV=development
```

### 3. 서버 실행
```bash
# 개발 모드
npm run dev

# 또는 PM2로 실행
npx pm2 start ecosystem.config.js
```

## 🌐 프로덕션 배포

### Vercel 배포
1. GitHub 저장소를 Vercel에 연결
2. 환경 변수 설정:
   - `GEMINI_API_KEY`: Google Gemini API 키
   - `NODE_ENV`: `production`

### Heroku 배포
1. Heroku CLI 설치 및 로그인
2. 앱 생성:
   ```bash
   heroku create your-smart-calendar-app
   ```
3. 환경 변수 설정:
   ```bash
   heroku config:set GEMINI_API_KEY=your_api_key
   ```
4. 배포:
   ```bash
   git push heroku main
   ```

### Railway 배포
1. Railway 계정 생성
2. GitHub 저장소 연결
3. 환경 변수 설정
4. 자동 배포

## 📱 Google Gemini API 설정

### 1. API 키 발급
1. Google AI Studio 접속: https://aistudio.google.com
2. "Get API key" 클릭
3. 새 프로젝트 생성 또는 기존 프로젝트 선택
4. API 키 생성 및 복사

### 2. API 키 보안
- `.env` 파일에만 저장
- GitHub에 업로드하지 않음 (`.gitignore`에 포함됨)
- 프로덕션에서는 환경 변수로 설정

## 🔧 성능 최적화

### 1. PM2 클러스터 모드
```javascript
// ecosystem.config.js 수정
module.exports = {
  apps: [{
    name: 'smart-calendar',
    script: 'backend/server.js',
    instances: 'max', // CPU 코어 수만큼 인스턴스 실행
    exec_mode: 'cluster'
  }]
};
```

### 2. 캐싱 설정
- Redis 또는 메모리 캐싱 구현
- AI 응답 캐싱으로 속도 향상

### 3. 데이터베이스 업그레이드
- MongoDB 또는 PostgreSQL로 마이그레이션
- 대용량 데이터 처리 최적화

## 🔐 보안 강화

### 1. JWT 토큰 인증
- 현재 세션 기반을 JWT로 업그레이드
- 토큰 만료 시간 설정

### 2. Rate Limiting
```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15분
  max: 100 // 요청 제한
});

app.use('/api/', limiter);
```

### 3. HTTPS 강제
- 프로덕션에서 HTTPS 리다이렉트
- SSL 인증서 설정

## 📊 모니터링

### 1. 로깅
```javascript
// winston 로거 설정
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.json(),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});
```

### 2. 에러 추적
- Sentry 또는 Bugsnag 연동
- 실시간 에러 알림

### 3. 성능 모니터링
- New Relic 또는 DataDog 연동
- API 응답 시간 추적

## 🚀 CI/CD 파이프라인

### GitHub Actions 예시
```yaml
name: Deploy Smart Calendar

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v2
    - name: Setup Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '18'
    - name: Install dependencies
      run: npm ci
    - name: Run tests
      run: npm test
    - name: Deploy to production
      run: # 배포 스크립트
```

## 📝 추가 기능 개발

### 우선순위 기능들
1. **🔔 알림 시스템**
   - 브라우저 푸시 알림
   - 이메일 리마인더
   - SMS 알림

2. **🔗 외부 연동**
   - Google Calendar 동기화
   - Outlook 캘린더 연동
   - Zoom/Teams 미팅 링크

3. **👥 협업 기능**
   - 팀 캘린더 공유
   - 권한 관리
   - 댓글 시스템

4. **📈 고급 분석**
   - 시간 사용 패턴 분석
   - 생산성 리포트
   - AI 기반 일정 추천

## 🐛 문제 해결

### 일반적인 문제들
1. **Gemini API 오류**
   - API 키 확인
   - 할당량 초과 확인
   - 네트워크 연결 상태

2. **PM2 문제**
   - 프로세스 재시작: `pm2 restart smart-calendar`
   - 로그 확인: `pm2 logs smart-calendar`

3. **포트 충돌**
   - 다른 포트 사용: `PORT=3001 npm start`
   - 실행 중인 프로세스 확인: `lsof -i :3000`

## 📞 지원

문제가 발생하면 GitHub Issues에 등록해주세요:
https://github.com/Jong2E/smart-calendar-ai/issues