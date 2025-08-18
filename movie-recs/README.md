# Movie Recommendations

A beautiful Next.js application that displays your recently watched movies from Trakt in a stunning poster format.

## Features

- 🎬 **Poster Grid Layout**: Movies displayed in a responsive grid with beautiful poster images
- 🌟 **Hover Effects**: Interactive hover effects that reveal movie details
- 📱 **Responsive Design**: Works perfectly on desktop, tablet, and mobile devices
- 🎨 **Modern UI**: Beautiful gradient background and smooth animations
- ⚡ **Fast Loading**: Optimized images and efficient data fetching
- 🔐 **OAuth Authentication**: Secure Trakt account integration
- 🤖 **AI Chat Assistant**: Interactive AI chat sidebar for movie recommendations and discussions

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd movie-recs
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp env.example .env.local
```

4. Configure your Trakt API credentials (see Trakt API Integration section below)

5. Run the development server:
```bash
npm run dev
```

6. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Trakt API Integration

### 1. Create a Trakt Application

1. Go to [Trakt API Applications](https://trakt.tv/oauth/applications)
2. Click "New Application"
3. Fill in the application details:
   - **Name**: Movie Recommendations (or your preferred name)
   - **Description**: A web app to display recently watched movies
   - **Redirect URI**: `http://localhost:3000/api/auth/callback`
   - **JavaScript Origins**: `http://localhost:3000`
4. Click "Save" and note down your `client_id` and `client_secret`

### 2. Configure Environment Variables

Edit your `.env.local` file and add your Trakt credentials:

```env
# Trakt Web (Next.js app) credentials
TRAKT_WEB_CLIENT_ID=your_client_id_here
TRAKT_WEB_CLIENT_SECRET=your_client_secret_here
TRAKT_WEB_REDIRECT_URI=http://localhost:3000/api/auth/callback

# Optional: TMDB API for movie posters
TMDB_API_KEY=your_tmdb_api_key_here

# OpenAI API for AI chat assistant
OPENAI_API_KEY=your_openai_api_key_here
# Optional: Custom OpenAI endpoint (defaults to OpenAI's official API)
OPENAI_ENDPOINT=https://api.openai.com/v1/chat/completions
# Optional: OpenAI model to use (defaults to gpt-4o-mini)
OPENAI_MODEL=gpt-4o-mini
```

### 3. Authentication Flow

The app implements a complete OAuth 2.0 flow:

1. **Login**: Click "Connect Trakt Account" on the homepage
2. **Authorization**: You'll be redirected to Trakt to authorize the app
3. **Callback**: After authorization, you'll be redirected back to the app
4. **Token Storage**: Access tokens are securely stored in HTTP-only cookies
5. **Data Fetching**: The app fetches your recently watched movies using the stored token

### 4. API Endpoints

The app includes several API routes:

- `/api/auth/login` - Initiates OAuth flow
- `/api/auth/callback` - Handles OAuth callback
- `/api/movies` - Fetches recently watched movies
- `/api/chat` - AI chat assistant endpoint

### 5. AI Chat Assistant with MCP Integration

The app includes an interactive AI chat assistant that can help you:

- **Get movie recommendations** based on your preferences
- **Discuss recently watched films** and get insights
- **Discover new genres** and directors
- **Get movie trivia** and behind-the-scenes information
- **Find similar movies** to ones you've enjoyed
- **Access your Radarr/Sonarr libraries** to see what movies/shows you have
- **Check your Trakt watch history** and ratings
- **Search and add movies/shows** to your media servers

#### MCP (Model Context Protocol) Integration

The chat assistant integrates with MCP servers to provide real-time access to your media libraries:

- **Radarr MCP Server**: Access your movie library, search for movies, add new movies
- **Sonarr MCP Server**: Access your TV show library, search for shows, add new shows  
- **Trakt MCP Server**: Access your watch history, ratings, and profile information
- **Context7 MCP Server**: Access documentation and context for various libraries

To use the chat:
1. Click the chat button in the bottom-right corner
2. Type your question or request
3. The AI will respond with helpful movie-related information
4. The chat maintains conversation history for context
5. MCP servers provide real-time data from your media libraries

**Note**: You'll need an OpenAI API key and MCP server configurations in your environment variables for the chat to work.

## Project Structure

```
movie-recs/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   │   ├── login/
│   │   │   │   │   └── route.ts          # OAuth login endpoint
│   │   │   │   └── callback/
│   │   │   │       └── route.ts          # OAuth callback handler
│   │   │   ├── movies/
│   │   │   │   └── route.ts              # Movies API endpoint
│   │   │   ├── chat/
│   │   │   │   └── route.ts              # AI chat assistant endpoint
│   │   │   └── mcp/
│   │   │       └── route.ts              # MCP server integration endpoint
│   │   ├── globals.css                   # Global styles with Tailwind
│   │   ├── layout.tsx                    # Root layout component
│   │   └── page.tsx                      # Main page component
│   ├── components/
│   │   └── ChatSidebar.tsx               # AI chat sidebar component
│   ├── lib/
│   │   ├── mcp-client.ts                 # MCP client for stdio/HTTPS servers
│   │   └── mcp-utils.ts                  # MCP utility functions
│   └── ...
├── public/                               # Static assets
├── env.example                           # Environment variables template
├── next.config.ts                        # Next.js configuration
├── package.json
└── README.md
```

## Technologies Used

- **Next.js 15** - React framework with App Router
- **TypeScript** - Type safety
- **Tailwind CSS v4** - Utility-first CSS framework
- **React 19** - Latest React features
- **OAuth 2.0** - Secure authentication with Trakt

## Customization

### Styling

The app uses a beautiful gradient background and custom hover effects. You can customize:

- Colors in `src/app/globals.css`
- Layout in `src/app/page.tsx`
- Grid responsiveness in the main component

### Adding Features

Consider adding:

- **Search functionality** - Filter movies by title
- **Sorting options** - Sort by date, title, or rating
- **Movie details modal** - Click to see more information
- **Pagination** - Load more movies
- **TMDB Integration** - Get movie posters from TMDB API
- **User profiles** - Display user information from Trakt
- **Enhanced AI Chat** - More sophisticated movie recommendations
- **Voice chat** - Voice input for the AI assistant

## Deployment

### Vercel (Recommended)

1. Push your code to GitHub
2. Connect your repository to Vercel
3. Add environment variables in Vercel dashboard:
   - `TRAKT_WEB_CLIENT_ID`
   - `TRAKT_WEB_CLIENT_SECRET`
   - `TRAKT_WEB_REDIRECT_URI` (update to your production domain)
4. Deploy!

### Other Platforms

The app can be deployed to any platform that supports Next.js:

- Netlify
- Railway
- DigitalOcean App Platform
- AWS Amplify

## Troubleshooting

### Common Issues

1. **"TRAKT_WEB_CLIENT_ID not configured"**
   - Make sure you've created a `.env.local` file
   - Verify your environment variables are set correctly

2. **OAuth redirect errors**
   - Ensure your redirect URI matches exactly in both Trakt app settings and `.env.local`
   - Check that your Trakt application is properly configured

3. **No movies showing**
   - The app shows mock data when not authenticated
   - Connect your Trakt account to see real data
   - Make sure you have watched movies in your Trakt history

4. **Image loading errors**
   - The app is configured to load images from `image.tmdb.org`
   - If you're getting image errors, check the Next.js config

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - feel free to use this project for your own purposes!
