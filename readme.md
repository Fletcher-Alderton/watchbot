# WatchBot - AI Movie Recommender
WatchBot is an intelligent AI-powered movie recommendation system that connects to your Trakt account, Radarr server, and IMDb to provide personalized movie suggestions based on your viewing history and preferences.

![WatchBot ui](v1.png)

## Features

- **AI-Powered Recommendations**: Uses OpenRouter to access various AI models for intelligent movie suggestions
- **Trakt Integration**: Connects to your Trakt account to analyze your watch history and ratings
- **Radarr Integration**: Checks your Radarr server to see what movies you already have and can download new recommendations
- **IMDb Integration**: Fetches detailed movie information, ratings, and metadata
- **Model Selection**: Choose from various AI models available through OpenRouter
- **Docker Support**: Easy deployment and management with Docker

## Architecture

The project consists of several components:

- **Frontend**: Next.js web application with a modern UI
- **Backend API**: RESTful API endpoints for authentication, chat, and movie operations
- **MCP Servers**: Model Context Protocol servers for Trakt and Radarr integration
- **AI Integration**: OpenRouter integration for accessing various AI models

## Prerequisites

- Docker and Docker Compose
- Trakt account and API credentials
- Radarr server with API access
- OpenRouter API key
- IMDb access (no API key required)

## Environment Variables

Create a `.env` file in the root directory with the following variables:

```bash
# Trakt API Configuration
TRAKT_CLIENT_ID=your_trakt_client_id
TRAKT_CLIENT_SECRET=your_trakt_client_secret
TRAKT_REDIRECT_URI=http://localhost:3000/api/auth/callback

# Radarr Configuration
RADARR_URL=http://your-radarr-server:7878
RADARR_API_KEY=your_radarr_api_key

# OpenRouter Configuration
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1

# Next.js Configuration
NEXTAUTH_SECRET=your_nextauth_secret
NEXTAUTH_URL=http://localhost:3000

# Database (if using)
DATABASE_URL=your_database_url

# MCP Server Ports (optional - defaults will be used if not set)
TRAKT_MCP_PORT=8000
RADARR_MCP_PORT=8001
```

### Environment Variable Details

- **TRAKT_CLIENT_ID/SECRET**: Get these from [Trakt API](https://trakt.tv/oauth/applications)
- **TRAKT_REDIRECT_URI**: Must match your Trakt app configuration
- **RADARR_URL**: Your Radarr server URL (include port if not default)
- **RADARR_API_KEY**: Found in Radarr Settings → General → Security
- **OPENROUTER_API_KEY**: Get from [OpenRouter](https://openrouter.ai/keys)
- **NEXTAUTH_SECRET**: Random string for NextAuth.js encryption
- **NEXTAUTH_URL**: Your application's base URL

## Quick Start with Docker

1. **Clone the repository**:
   ```bash
   git clone <your-repo-url>
   cd watchbot
   ```

2. **Set up environment variables**:
   ```bash
   cp env.example .env
   # Edit .env with your actual values
   ```

3. **Start the services**:
   ```bash
   docker-compose up -d
   ```

4. **Access the application**:
   Open [http://localhost:3000](http://localhost:3000) in your browser

## Docker Services

The `docker-compose.yml` file sets up the following services:

- **watchbot-frontend**: Next.js application (port 3000)
- **trakt-mcp**: Trakt MCP server (port 8000)
- **radarr-mcp**: Radarr MCP server (port 8001)
- **nginx**: Optional reverse proxy for production (ports 80/443)

### MCP Server Configuration

The MCP servers are configured to:
- Run on dedicated ports (8000 for Trakt, 8001 for Radarr)
- Use persistent volumes for data storage
- Include health checks for monitoring
- Automatically restart on failure

## Manual Setup

### Frontend (Next.js)

```bash
cd movie-recs
npm install
npm run dev
```

### Trakt MCP Server

```bash
cd trakt-mcp-py
uv sync
uv run main.py
```

### Radarr MCP Server

```bash
cd radarr-mcp
uv sync
uv run radarr.py
```

## Usage

1. **Authentication**: Sign in with your Trakt account
2. **Model Selection**: Choose your preferred AI model from OpenRouter
3. **Chat Interface**: Ask for movie recommendations in natural language
4. **Download Management**: Review and download recommended movies through Radarr

## API Endpoints

- `POST /api/auth/login` - Trakt authentication
- `POST /api/auth/callback` - OAuth callback
- `POST /api/chat` - AI chat interface
- `GET /api/movies` - Movie recommendations and library status

## Development

### Building Docker Images

```bash
# Build all services
docker-compose build

# Build specific service
docker-compose build watchbot-frontend

# Rebuild without cache
docker-compose build --no-cache
```

### Viewing Logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f trakt-mcp
```

### Stopping Services

```bash
# Stop all services
docker-compose down

# Stop and remove volumes
docker-compose down -v
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

[Add your license here]

## Support

For issues and questions, please open an issue on GitHub or contact [your contact info].