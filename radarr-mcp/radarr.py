import os
import httpx
from typing import Any, List, Optional
from mcp.server.fastmcp import FastMCP

# Initialize FastMCP server
mcp = FastMCP("radarr")

# Get environment variables
RADARR_URL = os.getenv("RADARR_URL", "http://localhost:7878")
RADARR_API_KEY = os.getenv("RADARR_API_KEY", "")
RADARR_PREFERRED_QUALITY_PROFILE_ID = os.getenv("RADARR_PREFERRED_QUALITY_PROFILE_ID", "1")
RADARR_ROOT_FOLDER_PATH = os.getenv("RADARR_ROOT_FOLDER_PATH", "/movies")

# Constants
HEADERS = {
    "X-Api-Key": RADARR_API_KEY,
    "Content-Type": "application/json"
}

async def make_radarr_request(endpoint: str, method: str = "GET", data: dict = None) -> dict[str, Any] | None:
    """Make a request to the Radarr API with proper error handling."""
    url = f"{RADARR_URL}/api/v3{endpoint}"
    
    async with httpx.AsyncClient() as client:
        try:
            if method == "GET":
                response = await client.get(url, headers=HEADERS, timeout=30.0)
            elif method == "POST":
                response = await client.post(url, headers=HEADERS, json=data, timeout=30.0)
            elif method == "PUT":
                response = await client.put(url, headers=HEADERS, json=data, timeout=30.0)
            elif method == "DELETE":
                response = await client.delete(url, headers=HEADERS, timeout=30.0)
            
            response.raise_for_status()
            return response.json()
        except Exception as e:
            print(f"Error making request to {url}: {e}")
            return None

@mcp.tool()
async def radarr_get_movies() -> str:
    """Get all movies in Radarr library.

    Returns a compact string to minimize token usage. Each movie is on a single
    line in the format: "Title|Year|D/M" where:
    - D = Downloaded (hasFile true)
    - M = Missing (hasFile false)
    Paths and other verbose fields are intentionally omitted to reduce size.
    """
    data = await make_radarr_request("/movie")
    
    if not data:
        return "Unable to fetch movies from Radarr."
    
    if not data:
        return "No movies found in library."
    
    # Compact format: Title|Year|D/M
    lines: List[str] = []
    for movie in data:
        title = movie.get("title", "Unknown")
        year = movie.get("year", "Unknown")
        status_short = "D" if movie.get("hasFile") else "M"
        lines.append(f"{title}|{year}|{status_short}")

    # Prepend a compact legend so downstream models understand the status codes
    legend = "Legend: D=Downloaded, M=Missing"
    return legend + "\n" + "\n".join(lines)

@mcp.tool()
async def radarr_search_movie(title: str) -> str:
    """Search for a movie by title.
    
    Args:
        title: Movie title to search for
    """
    data = await make_radarr_request(f"/movie/lookup?term={title}")
    
    if not data:
        return f"Unable to search for '{title}'."
    
    if not data:
        return f"No movies found matching '{title}'."
    
    results: List[str] = []
    for movie in data[:5]:  # Limit to 5 results
        title_out = movie.get('title', 'Unknown')
        year_out = movie.get('year', 'Unknown')
        tmdb_out = movie.get('tmdbId', 'Unknown')
        overview = movie.get('overview') or ''
        overview_snippet = overview.replace("\n", " ").strip()[:120]
        if overview and len(overview_snippet) == 120:
            overview_snippet += '…'
        results.append(f"{title_out}|{year_out}|{tmdb_out}|{overview_snippet}")
    
    return "\n".join(results)

@mcp.tool()
async def radarr_add_movie(tmdb_id: int, quality_profile_id: Optional[int] = None, root_folder_path: Optional[str] = None) -> str:
    """Add a movie to Radarr by TMDB ID.
    
    Args:
        tmdb_id: The TMDB ID of the movie
        quality_profile_id: Quality profile ID (optional, uses default if not provided)
        root_folder_path: Root folder path (optional, uses default if not provided)
    """
    # Get movie details first
    movie_data = await make_radarr_request(f"/movie/lookup/tmdb?tmdbId={tmdb_id}")
    
    if not movie_data:
        return f"Unable to find movie with TMDB ID {tmdb_id}."
    
    # Prepare add request
    add_data = {
        "title": movie_data.get("title"),
        "titleSlug": movie_data.get("titleSlug"),
        "tmdbId": tmdb_id,
        "year": movie_data.get("year"),
        "qualityProfileId": quality_profile_id or int(RADARR_PREFERRED_QUALITY_PROFILE_ID),
        "rootFolderPath": root_folder_path or RADARR_ROOT_FOLDER_PATH,
        "monitored": True,
        "addOptions": {
            "searchForMovie": True
        }
    }
    
    result = await make_radarr_request("/movie", method="POST", data=add_data)
    
    if result:
        return f"Successfully added '{movie_data.get('title')}' to Radarr library."
    else:
        return f"Failed to add movie with TMDB ID {tmdb_id}."

@mcp.tool()
async def radarr_get_movie_status(tmdb_id: int) -> str:
    """Get the status of a movie by TMDB ID.
    
    Args:
        tmdb_id: The TMDB ID of the movie
    """
    data = await make_radarr_request(f"/movie/lookup/tmdb?tmdbId={tmdb_id}")
    
    if not data:
        return f"Movie with TMDB ID {tmdb_id} not found."
    
    # Check if movie is in library
    library_data = await make_radarr_request("/movie")
    movie_in_library = None
    
    if library_data:
        for movie in library_data:
            if movie.get("tmdbId") == tmdb_id:
                movie_in_library = movie
                break
    
    if movie_in_library:
        status_short = "D" if movie_in_library.get("hasFile") else "M"
        monitored = movie_in_library.get('monitored', False)
        legend = "Legend: D=Downloaded, M=Missing"
        line = f"{movie_in_library.get('title')}|{movie_in_library.get('year')}|{status_short}|{monitored}"
        return legend + "\n" + line
    else:
        return f"Movie '{data.get('title')}' is not in your Radarr library."

@mcp.tool()
async def radarr_get_system_status() -> str:
    """Get Radarr system status and information."""
    data = await make_radarr_request("/system/status")
    
    if not data:
        return "Unable to fetch system status from Radarr."
    
    return (
        f"Version: {data.get('version', 'Unknown')}\n"
        f"Start Time: {data.get('startTime', 'Unknown')}\n"
        f"Database Type: {data.get('databaseType', 'Unknown')}\n"
        f"Database Version: {data.get('databaseVersion', 'Unknown')}\n"
        f"Authentication: {data.get('authentication', 'Unknown')}\n"
        f"URL Base: {data.get('urlBase', 'None')}"
    )

@mcp.tool()
async def radarr_get_quality_profiles() -> str:
    """Get all quality profiles available in Radarr."""
    data = await make_radarr_request("/qualityprofile")
    
    if not data:
        return "Unable to fetch quality profiles from Radarr."
    
    profiles: List[str] = []
    for profile in data:
        if isinstance(profile, dict):
            profile_id = profile.get('id', 'Unknown')
            profile_name = profile.get('name', 'Unknown')
            profiles.append(f"{profile_id}|{profile_name}")
    
    return "\n".join(profiles)

@mcp.tool()
async def radarr_get_root_folders() -> str:
    """Get all root folders configured in Radarr."""
    data = await make_radarr_request("/rootfolder")
    
    if not data:
        return "Unable to fetch root folders from Radarr."
    
    lines: List[str] = []
    for folder in data:
        path = folder.get('path', '')
        free_bytes = folder.get('freeSpace', 0) or 0
        try:
            free_gb = round(float(free_bytes) / (1024**3), 2)
        except Exception:
            free_gb = 0
        lines.append(f"{path}|{free_gb}GB")
    
    return "\n".join(lines)

if __name__ == "__main__":
    # Initialize and run the server
    mcp.run(transport='stdio')