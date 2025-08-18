# Trakt MCP Server (Python)

A Python-based Model Context Protocol (MCP) server that connects to the Trakt.tv API to access your movie watching history, ratings, and profile information.

## Features

- **OAuth Authentication**: Secure authentication with Trakt.tv using OAuth 2.0
- **Recently Watched Movies**: Get your recently watched movies with details
- **User Profile**: Access your Trakt profile information
- **Currently Watching**: See what you're currently watching
- **Movie Ratings**: Get your movie ratings
- **Movie Reviews**: Access your written movie reviews
- **Token Management**: Automatic token refresh and management
- **Web Interface**: Beautiful web interface for authentication

## Available MCP Tools

- `get_recently_watched_movies` - Get your recently watched movies
- `get_user_profile` - Get your Trakt profile information
- `get_currently_watching` - Get what you're currently watching
- `get_user_movie_ratings` - Get your movie ratings
- `get_user_movie_reviews` - Get your written movie reviews
- `get_auth_status` - Check authentication status

## Setup

### 1. Create a Trakt Application

1. Go to [Trakt.tv](https://trakt.tv/oauth/applications)
2. Click "New Application"
3. Fill in the application details:
   - **Name**: `Trakt MCP Server`
   - **Description**: `MCP server for accessing Trakt data`
   - **Redirect URI**: `http://localhost:8000/auth/callback`
   - **JavaScript Origins**: `http://localhost:8000`
4. Save the application and note your **Client ID** and **Client Secret**

### 2. Install Dependencies

```bash
# Install dependencies
pip install -e .

# Or install manually
pip install fastmcp httpx fastapi uvicorn python-multipart python-dotenv pydantic
```

### 3. Configure Environment Variables

Create a `.env` file in the project root:

```bash
# Trakt OAuth Configuration (prefer MCP-specific names)
TRAKT_MCP_CLIENT_ID=your_client_id_here
TRAKT_MCP_CLIENT_SECRET=your_client_secret_here
TRAKT_MCP_REDIRECT_URI=http://localhost:8000/auth/callback
```

### 4. Authenticate with Trakt

1. Start the authentication server:
   ```bash
   python auth_server.py
   ```

2. Open your browser and go to `http://localhost:8000`

3. Click "Connect Trakt Account" and follow the OAuth flow

4. After successful authentication, you'll see a success message

### 5. Run the MCP Server

```bash
python main.py
```

The MCP server will now be ready to accept connections via stdio.

## Usage

### With Claude Desktop

1. Add the server to your Claude Desktop configuration:

```json
{
  "mcpServers": {
    "trakt": {
      "command": "python",
      "args": ["/path/to/trakt-mcp-py/main.py"],
      "env": {
        "TRAKT_MCP_CLIENT_ID": "your_client_id",
        "TRAKT_MCP_CLIENT_SECRET": "your_client_secret"
      }
    }
  }
}
```

2. Restart Claude Desktop

3. You can now use the Trakt tools in your conversations

### Example Usage

```
User: Can you get my recently watched movies from Trakt?

Assistant: I'll fetch your recently watched movies from Trakt for you.

[Tool: get_recently_watched_movies]

Here are your recently watched movies:

Title: The Matrix
Year: 1999
Watched at: 2024-01-15T20:30:00.000Z
Plays: 1

---

Title: Inception
Year: 2010
Watched at: 2024-01-14T18:45:00.000Z
Plays: 2
```

## API Endpoints

The authentication server provides the following endpoints:

- `GET /` - Home page with authentication status
- `GET /auth/login` - Redirect to Trakt OAuth
- `GET /auth/callback` - OAuth callback handler
- `GET /auth/status` - Check authentication status (JSON)

## Token Management

The server automatically handles:

- **Token Storage**: Tokens are stored in `trakt-token.json`
- **Token Refresh**: Automatic refresh when tokens are about to expire
- **Error Handling**: Graceful handling of authentication errors

## Development

### Project Structure

```
trakt-mcp-py/
├── main.py              # Main MCP server
├── auth_server.py       # OAuth authentication server
├── pyproject.toml       # Project dependencies
├── README.md           # This file
└── .env                # Environment variables (create this)
```

### Running in Development

1. **Authentication Server** (for OAuth flow):
   ```bash
   python auth_server.py
   ```

2. **MCP Server** (for MCP tools):
   ```bash
   python main.py
   ```

### Testing

You can test the MCP server directly:

```bash
# Test authentication status
echo '{"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": "get_auth_status", "arguments": {}}}' | python main.py
```

## Troubleshooting

### Common Issues

1. **"No authentication token found"**
   - Run the authentication server and complete the OAuth flow
   - Make sure the `.env` file is properly configured

2. **"Token is expired"**
   - The server should automatically refresh tokens
   - If issues persist, delete `trakt-token.json` and re-authenticate

3. **"TRAKT_CLIENT_ID not configured"**
   - Check your `.env` file
   - Ensure environment variables are loaded
    - You can use either `TRAKT_MCP_CLIENT_ID` or `TRAKT_CLIENT_ID`

4. **OAuth callback errors**
   - Verify the redirect URI matches exactly
   - Check that your Trakt application is properly configured

### Debug Mode

To enable debug logging, set the `DEBUG` environment variable:

```bash
export DEBUG=1
python main.py
```

## Security Notes

- Never commit your `.env` file or `trakt-token.json` to version control
- The token file contains sensitive authentication data
- Use HTTPS in production environments
- Regularly rotate your Trakt application credentials

## License

This project is open source and available under the MIT License.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## Support

For issues and questions:

1. Check the troubleshooting section above
2. Review the Trakt API documentation
3. Open an issue on the project repository
