import os
import json
import time
import httpx
from pathlib import Path
from typing import Optional
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

app = FastAPI(title="Trakt MCP Auth Server", description="OAuth authentication server for Trakt MCP")

# Get environment variables
TRAKT_CLIENT_ID = os.getenv("TRAKT_MCP_CLIENT_ID") or os.getenv("TRAKT_CLIENT_ID")
TRAKT_CLIENT_SECRET = os.getenv("TRAKT_MCP_CLIENT_SECRET") or os.getenv("TRAKT_CLIENT_SECRET")
TRAKT_REDIRECT_URI = os.getenv("TRAKT_MCP_REDIRECT_URI") or os.getenv("TRAKT_REDIRECT_URI", "http://localhost:8000/auth/callback")

# Token storage file path
TOKEN_FILE = Path("trakt-token.json")

def save_token(token_data: dict) -> None:
    """Save token data to file."""
    with open(TOKEN_FILE, 'w') as f:
        json.dump(token_data, f, indent=2)

def load_token() -> Optional[dict]:
    """Load token data from file."""
    try:
        if TOKEN_FILE.exists():
            with open(TOKEN_FILE, 'r') as f:
                return json.load(f)
    except Exception as e:
        print(f"Error loading token: {e}")
    return None

@app.get("/", response_class=HTMLResponse)
async def home():
    """Home page with authentication status and login button."""
    token_data = load_token()
    is_authenticated = False
    
    if token_data:
        now = time.time() * 1000
        expires_at = token_data.get("created_at", 0) + (token_data.get("expires_in", 0) * 1000)
        is_authenticated = now < expires_at - 300000  # 5 minute buffer
    
    html_content = f"""
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Trakt MCP Server</title>
        <style>
            body {{
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                max-width: 800px;
                margin: 0 auto;
                padding: 2rem;
                line-height: 1.6;
            }}
            .container {{
                text-align: center;
            }}
            .status {{
                padding: 1rem;
                border-radius: 8px;
                margin: 1rem 0;
            }}
            .authenticated {{
                background-color: #d4edda;
                border: 1px solid #c3e6cb;
                color: #155724;
            }}
            .not-authenticated {{
                background-color: #f8d7da;
                border: 1px solid #f5c6cb;
                color: #721c24;
            }}
            .btn {{
                display: inline-block;
                padding: 12px 24px;
                background-color: #007bff;
                color: white;
                text-decoration: none;
                border-radius: 6px;
                font-weight: 500;
                transition: background-color 0.2s;
            }}
            .btn:hover {{
                background-color: #0056b3;
            }}
            .tools {{
                text-align: left;
                margin-top: 2rem;
                padding: 1rem;
                background-color: #f8f9fa;
                border-radius: 8px;
            }}
            .tools h3 {{
                margin-top: 0;
            }}
            .tools ul {{
                list-style-type: none;
                padding: 0;
            }}
            .tools li {{
                padding: 0.5rem 0;
                border-bottom: 1px solid #dee2e6;
            }}
            .tools li:last-child {{
                border-bottom: none;
            }}
            code {{
                background-color: #e9ecef;
                padding: 2px 6px;
                border-radius: 4px;
                font-family: 'Courier New', monospace;
            }}
        </style>
    </head>
    <body>
        <div class="container">
            <h1>Trakt MCP Server</h1>
            <p>Connect your Trakt account to access your recently watched movies and profile information.</p>
            
            <div class="status {'authenticated' if is_authenticated else 'not-authenticated'}">
                {'✅ Successfully authenticated with Trakt!' if is_authenticated else '⚠️ Not authenticated. Please connect your Trakt account.'}
            </div>
            
            {f'<p>Your MCP server is ready to use! You can now use the MCP tools to access your Trakt data.</p>' if is_authenticated else f'<a href="/auth/login" class="btn">Connect Trakt Account</a>'}
            
            <div class="tools">
                <h3>Available MCP Tools:</h3>
                <ul>
                    <li>• <code>get_recently_watched_movies</code> - Get your recently watched movies</li>
                    <li>• <code>get_user_profile</code> - Get your Trakt profile information</li>
                    <li>• <code>get_currently_watching</code> - Get what you're currently watching</li>
                    <li>• <code>get_user_movie_ratings</code> - Get your movie ratings</li>
                    <li>• <code>get_user_movie_reviews</code> - Get your written movie reviews</li>
                    <li>• <code>get_auth_status</code> - Check authentication status</li>
                </ul>
            </div>
            
            <footer style="margin-top: 3rem; padding-top: 1rem; border-top: 1px solid #dee2e6; color: #6c757d;">
                <a href="https://trakt.tv" target="_blank" style="color: #007bff; text-decoration: none;">Trakt.tv</a>
            </footer>
        </div>
    </body>
    </html>
    """
    return HTMLResponse(content=html_content)

@app.get("/auth/login")
async def login():
    """Redirect to Trakt OAuth authorization page."""
    if not TRAKT_CLIENT_ID:
        raise HTTPException(status_code=500, detail="TRAKT_CLIENT_ID not configured")
    
    auth_url = f"https://trakt.tv/oauth/authorize?response_type=code&client_id={TRAKT_CLIENT_ID}&redirect_uri={TRAKT_REDIRECT_URI}"
    return RedirectResponse(url=auth_url)

@app.get("/auth/callback")
async def auth_callback(code: Optional[str] = None, error: Optional[str] = None):
    """Handle OAuth callback from Trakt."""
    if error:
        html_content = f"""
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Authentication Failed</title>
            <style>
                body {{
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 2rem;
                    text-align: center;
                }}
                .error {{
                    color: #721c24;
                    background-color: #f8d7da;
                    border: 1px solid #f5c6cb;
                    padding: 1rem;
                    border-radius: 8px;
                    margin: 1rem 0;
                }}
                .btn {{
                    display: inline-block;
                    padding: 12px 24px;
                    background-color: #007bff;
                    color: white;
                    text-decoration: none;
                    border-radius: 6px;
                    font-weight: 500;
                    margin-top: 1rem;
                }}
            </style>
        </head>
        <body>
            <h1>Authentication Failed</h1>
            <div class="error">
                Error: {error}
            </div>
            <a href="/" class="btn">Return to Home</a>
        </body>
        </html>
        """
        return HTMLResponse(content=html_content)
    
    if not code:
        raise HTTPException(status_code=400, detail="Authorization code is required")
    
    if not TRAKT_CLIENT_ID or not TRAKT_CLIENT_SECRET:
        raise HTTPException(status_code=500, detail="Trakt OAuth configuration is missing")
    
    try:
        # Exchange authorization code for access token
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://api.trakt.tv/oauth/token",
                json={
                    "code": code,
                    "client_id": TRAKT_CLIENT_ID,
                    "client_secret": TRAKT_CLIENT_SECRET,
                    "redirect_uri": TRAKT_REDIRECT_URI,
                    "grant_type": "authorization_code"
                },
                timeout=30.0
            )
            response.raise_for_status()
            
            # Save the token data
            token_data = {
                **response.json(),
                "created_at": int(time.time() * 1000)
            }
            
            save_token(token_data)
            
            html_content = """
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Authentication Successful</title>
                <style>
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                        max-width: 600px;
                        margin: 0 auto;
                        padding: 2rem;
                        text-align: center;
                    }
                    .success {
                        color: #155724;
                        background-color: #d4edda;
                        border: 1px solid #c3e6cb;
                        padding: 1rem;
                        border-radius: 8px;
                        margin: 1rem 0;
                    }
                    .btn {
                        display: inline-block;
                        padding: 12px 24px;
                        background-color: #28a745;
                        color: white;
                        text-decoration: none;
                        border-radius: 6px;
                        font-weight: 500;
                        margin-top: 1rem;
                    }
                </style>
            </head>
            <body>
                <h1>Authentication Successful!</h1>
                <div class="success">
                    ✅ Successfully authenticated with Trakt!
                </div>
                <p>Your MCP server is now ready to use.</p>
                <a href="/" class="btn">Return to Home</a>
            </body>
            </html>
            """
            return HTMLResponse(content=html_content)
            
    except Exception as e:
        print(f"Error exchanging code for token: {e}")
        html_content = f"""
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Authentication Failed</title>
            <style>
                body {{
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 2rem;
                    text-align: center;
                }}
                .error {{
                    color: #721c24;
                    background-color: #f8d7da;
                    border: 1px solid #f5c6cb;
                    padding: 1rem;
                    border-radius: 8px;
                    margin: 1rem 0;
                }}
                .btn {{
                    display: inline-block;
                    padding: 12px 24px;
                    background-color: #007bff;
                    color: white;
                    text-decoration: none;
                    border-radius: 6px;
                    font-weight: 500;
                    margin-top: 1rem;
                }}
            </style>
        </head>
        <body>
            <h1>Authentication Failed</h1>
            <div class="error">
                Failed to exchange authorization code: {str(e)}
            </div>
            <a href="/" class="btn">Return to Home</a>
        </body>
        </html>
        """
        return HTMLResponse(content=html_content)

@app.get("/auth/status")
async def auth_status():
    """Check authentication status."""
    token_data = load_token()
    if token_data:
        now = time.time() * 1000
        expires_at = token_data.get("created_at", 0) + (token_data.get("expires_in", 0) * 1000)
        
        # Check if token is still valid (with 5 minute buffer)
        if now < expires_at - 300000:
            return {"authenticated": True}
    
    return {"authenticated": False}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000) 