# AI Voice Assistant

A modern, interactive voice assistant application built with Next.js, React, and Firebase. Features professional authentication UI, real-time voice recognition, and intelligent command processing.

## Running the assistant on Windows

Use Python 3.12 to create a virtual environment with `python -m venv .venv`. Install the service dependencies with `.venv\Scripts\python.exe -m pip install -r scripts/requirements.txt`. Start the backend with `.venv\Scripts\python.exe scripts/main.py` and verify it with `.venv\Scripts\python.exe tests/backend.py`. The backend listens on 127.0.0.1 port 8002 and can control desktop applications. Keep it on your own device.

After installing the frontend dependencies, run `npm run dev:frontend` in another terminal. Open http://localhost:3000 and sign in. Type a command and press Enter or select the microphone. Wake word detection is opt-in. File tools report image dimensions, text statistics and PDF questions.

### Questions and summaries

Type a question such as “Why is the sky blue?” or “Summarise photosynthesis”. For spoken questions on localhost, choose **Ask a question (English)**, speak, then check the draft and press **Search**. The desktop microphone mode remains limited to commands. In question mode the transcript is treated as a search even when it resembles a desktop command.

Search sends question text to English Wikipedia and optionally Google Custom Search when configured. A local algorithm ranks complete sentences by topic, keyword relevance and source position, removes repetition, and returns up to three sentences with source links. Expand **Read excerpt** for more context. With a Gemini key, the server can send the question and selected excerpts to Gemini for rewriting. Time-sensitive requests need a live search provider. Results are summaries of retrieved text and may miss details. Verify the linked sources before relying on them.

### Local English voice commands

After installing the Python requirements, run `.\scripts\setup-speech.ps1` once from PowerShell. It downloads the English Vosk model into the project virtual environment. Start the Python service and open http://localhost:3000. Choose **Local desktop commands (English)**, press the microphone, wait for **Speak your command now**, then say one command and pause. A session ends after one match or 30 seconds. Try “open calculator”, “open notepad”, “volume up”, “volume down”, “mute”, “volume on” or “set volume to fifty percent”.

This mode streams audio to the local Python process on port 8002. It does not save recordings or use a cloud speech provider. Recognized commands follow the usual history setting. A low word confidence, a one-word command or a numerical setting requires confirmation. A score describes a match within the limited command vocabulary and is not a guarantee of accuracy. For general questions select Browser speech or opt in to Gemini. Wake words use browser speech only.

### Windows voice and desktop checks

Start the backend from an interactive Windows terminal under the same user as the desktop. A service running in an isolated session may be unable to display Calculator. Try “open calculator”, “open notepad”, “turn down the volume”, “set volume to 40 percent”, “mute” or “unmute”. Volume up and down change the Windows output by two percentage points and preserve mute.

Run `.\tests\speech.ps1` in PowerShell with an English (US) Windows speech recognizer to test four synthesized commands in memory. Add `-LaunchApps` to send the recognized application commands to the running frontend. Use `-Microphone` for a local phrase check without executing commands. This diagnostic uses Windows speech recognition. The web app uses the browser speech service or optional Gemini. In the web app, enable microphone access, select Start listening and speak. Uncertain final results require confirmation.

## Local storage and optional services

Account settings, sessions and saved command text use IndexedDB. Sign in and open Privacy to review or clear saved history. Clearing the current conversation only resets the on-screen list. Clearing site data removes local records. Data does not sync between browsers. Use separate browser profiles on shared computers. Display names and authentication remain with Firebase. Email and analytics preferences are stored locally only. The Python service retains its separate SQLite file.

Configure optional server variables in `.env.local`. Set GOOGLE_API_KEY and SEARCH_ENGINE_ID for search, GEMINI_API_KEY for summaries and opt-in audio transcription, and GEMINI_MODEL to override the model. Restart after editing. Gemini recording sends audio to Google on stop. Browser recognition uses the browser's speech service. PDF extraction reads selectable text ending in question marks and does not perform OCR.

With Node 24 run `npm ci --legacy-peer-deps`, `npm test`, `npm run build`, then `node tests/routes.mjs`. The route tests use the production build and disable the Python backend.

## ✨ Features

### 🎤 Voice Recognition
- **Multi-API Support**: Web Speech API with optional Gemini recording
- **Real-time Processing**: Live audio visualization and transcription
- **Smart Confirmation**: Low-confidence detection with user confirmation
- **Cross-browser Compatibility**: Optimized for Chrome, Safari, and other modern browsers

### 🔐 Authentication
- **Firebase Auth Integration**: Secure user authentication
- **Professional UI**: Glassmorphic design with purple-blue gradient theme
- **Multiple Sign-in Options**: Email/password and Google OAuth
- **User Profile Management**: Dropdown with account settings and logout

### 🎨 Modern Design
- **Responsive Layout**: Mobile-first design with Tailwind CSS
- **Smooth Animations**: Framer Motion powered transitions
- **Interactive Elements**: Hover effects, loading states, and micro-interactions
- **Accessibility**: ARIA labels, keyboard navigation, and screen reader support

### 📊 User History
- **Command Tracking**: Store and retrieve user interaction history
- **Statistics Dashboard**: Usage analytics and insights
- **Data Management**: Clear history and export options

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- npm, yarn, or pnpm
- Firebase project with Authentication enabled

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd aivoiceassistant1
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   yarn install
   # or
   pnpm install
   ```

3. **Environment Setup**
   Create a `.env.local` file in the root directory:
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
   ```

4. **Run the development server**
   ```bash
   npm run dev
   # or
   yarn dev
   # or
   pnpm dev
   ```

5. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## 🏗️ Project Structure

```
aivoiceassistant1/
├── app/                          # Next.js App Router
│   ├── api/                      # API routes
│   ├── globals.css               # Global styles
│   ├── layout.tsx                # Root layout
│   └── page.tsx                  # Home page
├── components/                   # React components
│   ├── auth/                     # Authentication components
│   │   ├── auth-context.tsx      # Auth context provider
│   │   ├── login-form.tsx        # Login/signup form
│   │   └── login-page.tsx        # Login page layout
│   ├── ui/                       # Reusable UI components
│   ├── user-history/             # User history components
│   ├── landing-page.tsx          # Landing page
│   ├── voice-assistant.tsx       # Main voice assistant
│   └── user-profile-dropdown.tsx # User profile menu
├── hooks/                        # Custom React hooks
├── lib/                          # Utility libraries
│   ├── firebase.ts               # Firebase configuration
│   ├── user-history.ts           # History management
│   └── utils.ts                  # Helper functions
├── public/                       # Static assets
├── scripts/                      # Python backend scripts
│   ├── ai_features.py            # AI processing
│   ├── command_processor.py      # Command handling
│   ├── main.py                   # Backend server
│   └── requirements.txt          # Python dependencies
└── styles/                       # Additional styles
```

## 🛠️ Tech Stack

### Frontend
- **Framework**: Next.js 15.2.4 with App Router
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4.1.9
- **UI Components**: Radix UI primitives
- **Animations**: Framer Motion 12.23.12
- **Icons**: Lucide React
- **Forms**: React Hook Form with Zod validation

### Backend
- **Authentication**: Firebase Auth
- **Database**: IndexedDB (per browser and Firebase UID)
- **API Processing**: Python scripts with AI features
- **Voice Processing**: Web Speech API + Gemini API

### Development
- **Package Manager**: npm/yarn/pnpm
- **Linting**: ESLint with Next.js config
- **Type Checking**: TypeScript 5+
- **Build Tool**: Next.js built-in bundler

## 🎯 Key Components

### Voice Assistant (`voice-assistant.tsx`)
Main application interface with voice recognition, command processing, and response handling.

### Authentication System
- **AuthContext**: Global authentication state management
- **LoginForm**: Interactive form with validation and error handling
- **LoginPage**: Professional login interface with animations

### User Interface
- **Landing Page**: Marketing page with feature highlights
- **Profile Dropdown**: User account management
- **History Panel**: Command history and statistics

## 🔧 Configuration

### Firebase Setup
1. Create a Firebase project
2. Enable Authentication (Email/Password and Google)
3. No Firestore setup is required. Existing cloud records are left untouched.
4. Add your domain to authorized domains
5. Copy configuration to `.env.local`

### Voice Recognition
The app automatically detects browser capabilities and falls back to appropriate APIs:
- **Primary**: Web Speech API (Chrome, Safari)
- **Fallback**: Opt in to Gemini recording in browsers supporting WebM

## 📱 Browser Support

- **Recommended**: Chrome 80+, Safari 14+
- **Supported**: Firefox 90+, Edge 80+
- **Mobile**: iOS Safari, Chrome Mobile

## 🚀 Deployment

### Build for Production
```bash
npm run build
npm start
```

### Deploy to Vercel
```bash
npx vercel
```

### Deploy to Netlify
```bash
npm run build
# Upload dist folder to Netlify
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation
- Review the troubleshooting guide

## 🔄 Version History

- **v0.1.0**: Initial release with core voice assistant features
- Authentication system with Firebase
- Professional UI with animations
- Voice recognition and command processing
- User history and profile management
