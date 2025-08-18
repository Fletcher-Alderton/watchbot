import os
import json
import time
import httpx
from typing import Any, List, Optional, Dict
from pathlib import Path
from mcp.server.fastmcp import FastMCP
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Initialize FastMCP server
mcp = FastMCP("trakt")

# Get environment variables
TRAKT_CLIENT_ID = os.getenv("TRAKT_MCP_CLIENT_ID") or os.getenv("TRAKT_CLIENT_ID")
TRAKT_CLIENT_SECRET = os.getenv("TRAKT_MCP_CLIENT_SECRET") or os.getenv("TRAKT_CLIENT_SECRET")
TRAKT_REDIRECT_URI = os.getenv("TRAKT_MCP_REDIRECT_URI") or os.getenv("TRAKT_REDIRECT_URI", "http://localhost:8000/auth/callback")

# Token storage file path
TOKEN_FILE = Path("trakt-token.json")

# Trakt API base URL
TRAKT_API_BASE = "https://api.trakt.tv"

def save_token(token_data: Dict[str, Any]) -> None:
    """Save token data to file."""
    with open(TOKEN_FILE, 'w') as f:
        json.dump(token_data, f, indent=2)

def load_token() -> Optional[Dict[str, Any]]:
    """Load token data from file."""
    try:
        if TOKEN_FILE.exists():
            with open(TOKEN_FILE, 'r') as f:
                return json.load(f)
    except Exception as e:
        print(f"Error loading token: {e}")
    return None

async def refresh_token_if_needed(token_data: Dict[str, Any]) -> Dict[str, Any]:
    """Refresh token if it's expired or about to expire."""
    if not token_data.get("refresh_token"):
        return token_data
    
    now = time.time() * 1000  # Convert to milliseconds
    expires_at = token_data.get("created_at", 0) + (token_data.get("expires_in", 0) * 1000)
    
    # Refresh if token expires in the next 5 minutes
    if now >= expires_at - 300000:
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    "https://api.trakt.tv/oauth/token",
                    json={
                        "refresh_token": token_data["refresh_token"],
                        "client_id": TRAKT_CLIENT_ID,
                        "client_secret": TRAKT_CLIENT_SECRET,
                        "grant_type": "refresh_token"
                    },
                    timeout=30.0
                )
                response.raise_for_status()
                
                new_token_data = {
                    **response.json(),
                    "created_at": int(time.time() * 1000)
                }
                
                save_token(new_token_data)
                return new_token_data
        except Exception as e:
            print(f"Error refreshing token: {e}")
            return token_data
    
    return token_data

async def make_trakt_request(endpoint: str, token_data: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    """Make a request to the Trakt API with proper error handling."""
    refreshed_token = await refresh_token_if_needed(token_data)

    def build_headers(token: Dict[str, Any]) -> Dict[str, str]:
        return {
            "Authorization": f"Bearer {token['access_token']}",
            "Content-Type": "application/json",
            "trakt-api-version": "2",
            "trakt-api-key": TRAKT_CLIENT_ID or "",
        }

    url = f"{TRAKT_API_BASE}{endpoint}"

    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(url, headers=build_headers(refreshed_token), timeout=30.0)
            if response.status_code == 401 and refreshed_token.get("refresh_token"):
                # Attempt a refresh and retry once
                try:
                    retry_token = await refresh_token_if_needed({**refreshed_token, "created_at": 0})
                    response = await client.get(url, headers=build_headers(retry_token), timeout=30.0)
                except Exception as refresh_err:
                    print(f"Error attempting token refresh after 401: {refresh_err}")
            response.raise_for_status()
            return response.json()
        except Exception as e:
            print(f"Error making request to {url}: {e}")
            # Surface unauthorized for callers to present meaningful message
            if isinstance(e, httpx.HTTPStatusError) and e.response is not None and e.response.status_code == 401:
                return {"error": "unauthorized"}
            return None


def _is_unauthorized(result: Optional[Dict[str, Any]]) -> bool:
    return bool(isinstance(result, dict) and result.get("error") == "unauthorized")

def check_authentication() -> str:
    """Check if user is authenticated.

    Note: This function does not attempt token refresh. Tools should not rely on this
    as a hard gate before making API calls, because refresh is performed on request.
    """
    token_data = load_token()
    if not token_data:
        return "No authentication token found. Please authenticate with Trakt first by visiting the OAuth page."

    now = time.time() * 1000
    expires_at = token_data.get("created_at", 0) + (token_data.get("expires_in", 0) * 1000)

    if now >= expires_at - 300000:
        return "Token is expired or about to expire. Please re-authenticate."

    return "Authenticated"

@mcp.tool()
async def get_recently_watched_movies(limit: Optional[int] = 10, extended: Optional[str] = "min") -> str:
    """Get the user's recently watched movies from Trakt.
    
    Args:
        limit: Number of movies to return (default: 10)
        extended: Extended info level (default: min)
    """
    # Proceed if a token exists; allow request flow to handle refresh when needed
    token_data = load_token()
    if not token_data:
        return "No authentication token found. Please authenticate with Trakt first."
    
    try:
        movies = await make_trakt_request(
            f"/sync/history/movies?limit={limit}&extended={extended}",
            token_data
        )

        if _is_unauthorized(movies):
            return "Unauthorized with Trakt. Please re-authenticate via the OAuth page at http://localhost:8000/"

        if not movies:
            return "No recently watched movies found."

        if not isinstance(movies, list):
            return "Unexpected response from Trakt API. Please try again."

        result = []
        for movie in movies:
            movie_info = movie.get('movie', {})
            movie_ids = movie_info.get('ids', {})
            result.append(
                f"Title: {movie_info.get('title', 'Unknown')}\n"
                f"Year: {movie_info.get('year', 'Unknown')}\n"
                f"Watched at: {movie.get('watched_at', 'Unknown')}\n"
                f"Movie ID: {movie_ids.get('trakt', 'Unknown')}"
            )

        return "\n\n---\n\n".join(result)
    except Exception as e:
        return f"Failed to fetch recently watched movies: {str(e)}"

@mcp.tool()
async def get_user_profile() -> str:
    """Get the current user's Trakt profile information."""
    # Proceed if a token exists; allow request flow to handle refresh when needed
    token_data = load_token()
    if not token_data:
        return "No authentication token found. Please authenticate with Trakt first."
    
    try:
        profile = await make_trakt_request("/users/me", token_data)

        if _is_unauthorized(profile):
            return "Unauthorized with Trakt. Please re-authenticate via the OAuth page at http://localhost:8000/"

        if not profile or not isinstance(profile, dict):
            return "Failed to fetch user profile."

        return (
            f"Username: {profile.get('username', 'Unknown')}\n"
            f"Name: {profile.get('name', 'Unknown')}\n"
            f"VIP: {profile.get('vip', False)}\n"
            f"VIP EP: {profile.get('vip_ep', False)}\n"
            f"Private: {profile.get('private', False)}\n"
            f"Vip OG: {profile.get('vip_og', False)}"
        )
    except Exception as e:
        return f"Failed to fetch user profile: {str(e)}"

@mcp.tool()
async def get_currently_watching() -> str:
    """Get what the user is currently watching."""
    # Proceed if a token exists; allow request flow to handle refresh when needed
    token_data = load_token()
    if not token_data:
        return "No authentication token found. Please authenticate with Trakt first."
    
    try:
        watching = await make_trakt_request("/sync/playing", token_data)

        if _is_unauthorized(watching):
            return "Unauthorized with Trakt. Please re-authenticate via the OAuth page at http://localhost:8000/"

        if not watching:
            return "Not currently watching anything."

        if not isinstance(watching, list):
            return "Unexpected response from Trakt API. Please try again."

        result = []
        for item in watching:
            title = item.get('movie', {}).get('title') or item.get('show', {}).get('title', 'Unknown')
            episode_title = item.get('episode', {}).get('title', '')

            result.append(
                f"Type: {item.get('type', 'Unknown')}\n"
                f"Title: {title}\n"
                f"Episode: {episode_title}\n"
                f"Progress: {item.get('progress', 0)}%\n"
                f"Started at: {item.get('started_at', 'Unknown')}"
            )

        return "\n\n---\n\n".join(result)
    except Exception as e:
        return f"Failed to fetch currently watching: {str(e)}"

@mcp.tool()
async def get_user_movie_ratings(limit: Optional[int] = 10, page: Optional[int] = 1, extended: Optional[str] = "min") -> str:
    """Get the user's movie ratings from Trakt.
    
    Args:
        limit: Number of ratings to return (default: 10)
        page: Page number (default: 1)
        extended: Extended info level (default: min)
    """
    # Proceed if a token exists; allow request flow to handle refresh when needed
    token_data = load_token()
    if not token_data:
        return "No authentication token found. Please authenticate with Trakt first."
    
    try:
        ratings = await make_trakt_request(
            f"/sync/ratings/movies?limit={limit}&page={page}&extended={extended}",
            token_data
        )

        if _is_unauthorized(ratings):
            return "Unauthorized with Trakt. Please re-authenticate via the OAuth page at http://localhost:8000/"

        if not ratings:
            return "No movie ratings found."

        if not isinstance(ratings, list):
            return "Unexpected response from Trakt API. Please try again."

        result = []
        for rating in ratings:
            result.append(
                f"Title: {rating['movie']['title']}\n"
                f"Year: {rating['movie']['year']}\n"
                f"Rating: {rating['rating']}/10\n"
                f"Rated at: {rating['rated_at']}\n"
                f"Type: {rating['type']}"
            )

        return "\n\n---\n\n".join(result)
    except Exception as e:
        return f"Failed to fetch movie ratings: {str(e)}"

@mcp.tool()
async def get_user_movie_reviews(limit: Optional[int] = 10, page: Optional[int] = 1, extended: Optional[str] = "min") -> str:
    """Get the user's written movie reviews from Trakt.
    
    Args:
        limit: Number of reviews to return (default: 10)
        page: Page number (default: 1)
        extended: Extended info level (default: min)
    """
    # Proceed if a token exists; allow request flow to handle refresh when needed
    token_data = load_token()
    if not token_data:
        return "No authentication token found. Please authenticate with Trakt first."
    
    try:
        reviews = await make_trakt_request(
            f"/sync/reviews/movies?limit={limit}&page={page}&extended={extended}",
            token_data
        )

        if _is_unauthorized(reviews):
            return "Unauthorized with Trakt. Please re-authenticate via the OAuth page at http://localhost:8000/"

        if not reviews:
            return "No movie reviews found."

        if not isinstance(reviews, list):
            return "Unexpected response from Trakt API. Please try again."

        result = []
        for review in reviews:
            result.append(
                f"Movie: {review['movie']['title']} ({review['movie']['year']})\n"
                f"Rating: {review['review']['rating']}/10\n"
                f"Review: {review['review']['review'][:200]}...\n"
                f"Spoiler: {review['review']['spoiler']}\n"
                f"Likes: {review['review']['likes']}\n"
                f"Created: {review['review']['created_at']}"
            )

        return "\n\n---\n\n".join(result)
    except Exception as e:
        return f"Failed to fetch movie reviews: {str(e)}"

@mcp.tool()
async def get_auth_status() -> str:
    """Check the current authentication status, attempting refresh if needed."""
    token_data = load_token()
    if not token_data:
        return "No authentication token found. Please authenticate with Trakt first by visiting the OAuth page."

    # Try to refresh when close to expiry/expired; fall back to simple check
    try:
        refreshed = await refresh_token_if_needed(token_data)
        # If refresh happened, the file was saved inside refresh_token_if_needed
        now = time.time() * 1000
        expires_at = refreshed.get("created_at", 0) + (refreshed.get("expires_in", 0) * 1000)
        if now < expires_at - 300000:
            return "Authenticated"
    except Exception:
        pass

    # Final check without refresh
    return check_authentication()

if __name__ == "__main__":
    # Initialize and run the server
    mcp.run(transport='stdio')
