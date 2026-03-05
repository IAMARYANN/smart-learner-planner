# 🎓 Smart Learner Planner v2.0

AI-powered study planner with persistence, smart scheduling, Pomodoro timer, streaks, and AI coaching.

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start development server
npm run dev

# 3. Open in browser
# → http://localhost:5173
```

---

## ✨ Features

| Feature | Description |
|---|---|
| 💾 **Data Persistence** | All progress auto-saved to localStorage — survives page refresh |
| 🧠 **Smart Scheduling** | Interleaved subjects, weak topics prioritized, no same-subject repetition |
| ➡️ **Smart Task Move** | Moves tasks to nearest day with free capacity |
| 🤖 **AI Study Advisor** | Claude AI analyzes your plan and gives personalized advice |
| 📄 **PDF Syllabus Import** | Upload a PDF syllabus and topics are auto-extracted |
| 🍅 **Pomodoro Timer** | 25/5/15 min timer with auto-switching and session tracking |
| 🔥 **Streak Tracking** | Daily streak counter with badge rewards |
| 🏅 **Badge System** | 8 achievement badges with toast notifications |
| 🔔 **Browser Notifications** | Study reminders via native browser API |
| 📊 **Progress Dashboard** | Weekly bar charts, subject completion, full stats |

---

## 🤖 AI Advisor Setup

The AI Advisor uses the Anthropic Claude API. To enable it:

1. Get your API key from https://console.anthropic.com
2. The app calls the API directly from the browser.

> **Note:** For production, proxy API calls through a backend to keep your key secret.

---

## 📁 Project Structure

```
src/
├── App.jsx                    ← Root component + global styles
├── main.jsx                   ← React entry point
├── components/
│   ├── Dashboard.jsx          ← Main dashboard with all tabs
│   ├── SetupWizard.jsx        ← 3-step onboarding form
│   ├── PomodoroTimer.jsx      ← Pomodoro focus timer
│   ├── AIAdvisor.jsx          ← AI study coach modal
│   └── UI.jsx                 ← Shared UI primitives
├── hooks/
│   └── usePersistence.js      ← Custom hooks: state, streak, badges, notifications
└── utils/
    ├── constants.js           ← Colors, badges, storage keys
    ├── scheduler.js           ← Smart schedule generation algorithm
    ├── storage.js             ← localStorage wrapper
    └── pdfParser.js           ← PDF topic extraction via pdf.js CDN
```

---

## 🔮 Next Steps (Roadmap)

- [ ] **Firebase Auth** — save plans across devices
- [ ] **Google Calendar Sync** — export schedule to calendar
- [ ] **Distraction Blocker** — block sites during Pomodoro
- [ ] **Focus Analytics** — weekly/monthly heatmaps
- [ ] **Collaborative Plans** — share with study group
- [ ] **Mobile App** — React Native version

---

## 📦 Build for Production

```bash
npm run build
# Output in /dist folder — deploy to Vercel, Netlify, etc.
```
