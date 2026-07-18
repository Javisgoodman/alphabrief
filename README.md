# AlphaBrief — AI 금융 인텔리전스 대시보드

경제 캘린더, 환율/원유 예측, 기업 분석을 한 곳에서 제공하는 AI 기반 금융 미디어 플랫폼.

## 주요 기능

- 📅 **경제 캘린더** — 주간/월간 주요 경제지표 일정 + 중요도 순위
- 📊 **환율/원유 예측** — AI 기반 주간 레인지 예측 (USD/KRW, EUR/KRW, JPY/KRW, CNY/KRW, WTI)
- 🏢 **기업 분석** — 8분기 실적 추이, PER/PBR, 주요 일정, 최근 뉴스, 주가 예측
- 💬 **AI 어시스턴트** — Claude 기반 금융 인사이트 챗봇

## 빠른 시작

### 1. 의존성 설치
```bash
npm install
```

### 2. 환경변수 설정
`.env.local` 파일에 Anthropic API 키 입력:
```
ANTHROPIC_API_KEY=sk-ant-...
```

### 3. 개발 서버 실행
```bash
npm run dev
```
브라우저에서 http://localhost:3000 접속

## Vercel 배포

```bash
npm install -g vercel
vercel
```
Vercel 대시보드에서 `ANTHROPIC_API_KEY` 환경변수 추가.

## 기술 스택

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: CSS Variables + Tailwind
- **Charts**: Recharts
- **AI**: Anthropic Claude (claude-sonnet-4-20250514)
- **Icons**: Lucide React
- **Fonts**: Sora + DM Mono + Instrument Serif

## 구조

```
src/
├── app/
│   ├── api/
│   │   ├── events/    # 경제 캘린더 API
│   │   ├── macro/     # 환율/원유 예측 API
│   │   ├── analyze/   # 기업 분석 API (Claude)
│   │   └── chat/      # AI 챗봇 API (Claude)
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── Sidebar.tsx
│   ├── CalendarView.tsx
│   ├── MacroView.tsx
│   ├── CompanyView.tsx
│   └── ChatView.tsx
├── lib/
│   └── mock-data.ts   # 경제 지표 샘플 데이터
└── types/
    └── index.ts
```

## 실제 데이터 연결 (선택)

실제 API로 업그레이드 시:
- 경제 캘린더: [Trading Economics API](https://tradingeconomics.com/api)
- 환율: [Alpha Vantage](https://www.alphavantage.co/) 또는 [Open Exchange Rates](https://openexchangerates.org/)
- 주식 데이터: [Financial Modeling Prep](https://financialmodelingprep.com/) 또는 [Yahoo Finance](https://finance.yahoo.com/)
