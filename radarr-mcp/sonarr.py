import os
import httpx
from typing import Any, List, Optional
from mcp.server.fastmcp import FastMCP

# Initialize FastMCP server
mcp = FastMCP("sonarr")

# Get environment variables
SONARR_URL = os.getenv("SONARR_URL", "http://localhost:8989")
SONARR_API_KEY = os.getenv("SONARR_API_KEY", "")
SONARR_PREFERRED_QUALITY_PROFILE_ID = os.getenv("SONARR_PREFERRED_QUALITY_PROFILE_ID", "1")
SONARR_ROOT_FOLDER_PATH = os.getenv("SONARR_ROOT_FOLDER_PATH", "/media/TV")

# Constants - Support both authentication methods as per Sonarr API docs
HEADERS = {
    "X-Api-Key": SONARR_API_KEY,
    "apikey": SONARR_API_KEY,
    "Content-Type": "application/json"
}

API_VERSION = "/api/v3"

def get_api_url(endpoint: str) -> str:
    return f"{SONARR_URL}{API_VERSION}{endpoint}"

async def make_sonarr_request(endpoint: str, method: str = "GET", data: dict = None) -> dict[str, Any] | None:
    """Make a request to the Sonarr API with proper error handling."""
    url = get_api_url(endpoint)
    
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
            
            # Handle empty responses
            if response.status_code == 204 or not response.content:
                return {}
            
            return response.json()
        except httpx.HTTPStatusError as e:
            print(f"HTTP error {e.response.status_code} for {url}: {e.response.text}")
            return None
        except Exception as e:
            print(f"Error making request to {url}: {e}")
            return None

@mcp.tool()
async def sonarr_get_tv_shows() -> str:
    """Get all tv shows in Sonarr library.

    Returns a compact string to minimize token usage. Each tv show is on a
    single line in the format: "Title|Year|D/M" where:
    - D = Downloaded (hasFile true)
    - M = Missing (hasFile false)
    Paths and other verbose fields are intentionally omitted to reduce size.
    """
    data = await make_sonarr_request("/series")
    
    if not data:
        return "Unable to fetch tv shows from Sonarr."
    
    if not data:
        return "No tv shows found in library."
    
    lines: List[str] = []
    for tv_show in data:
        title = tv_show.get("title", "Unknown")
        year = tv_show.get("year", "Unknown")
        status_short = "D" if tv_show.get("hasFile") else "M"
        lines.append(f"{title}|{year}|{status_short}")

    legend = "Legend: D=Downloaded, M=Missing"
    return legend + "\n" + "\n".join(lines)

@mcp.tool()
async def sonarr_search_tv_show(title: str) -> str:
    """Search for a tv show by title.
    
    Args:
        title: Tv show title to search for
    """
    # Use the correct lookup endpoint
    data = await make_sonarr_request(f"/series/lookup?term={title}")
    
    if not data:
        return f"Unable to search for '{title}'."
    
    if not data:
        return f"No tv shows found matching '{title}'."
    
    results: List[str] = []
    for tv_show in data[:5]:  # Limit to 5 results
        title_out = tv_show.get('title', 'Unknown')
        year_out = tv_show.get('year', 'Unknown')
        id_out = tv_show.get('tvdbId', 'Unknown')
        overview = tv_show.get('overview') or ''
        overview_snippet = overview.replace("\n", " ").strip()[:120]
        if overview and len(overview_snippet) == 120:
            overview_snippet += '…'
        results.append(f"{title_out}|{year_out}|{id_out}|{overview_snippet}")
    
    return "\n".join(results)

@mcp.tool()
async def sonarr_add_tv_show(tmdb_id: int, quality_profile_id: Optional[int] = None, root_folder_path: Optional[str] = None) -> str:
    """Add a tv show to Sonarr by TMDB ID.
    
    Args:
        tmdb_id: The TMDB ID of the tv show
        quality_profile_id: Quality profile ID (optional, uses default if not provided)
        root_folder_path: Root folder path (optional, uses default if not provided)
    """
    # Get tv show details first using the correct lookup endpoint
    tv_show_data = await make_sonarr_request(f"/series/lookup?term=tmdb:{tmdb_id}")
    
    if not tv_show_data or not tv_show_data:
        return f"Unable to find tv show with TMDB ID {tmdb_id}."
    
    # Use the first result
    tv_show = tv_show_data[0] if isinstance(tv_show_data, list) else tv_show_data
    
    # Prepare add request
    add_data = {
        "title": tv_show.get("title"),
        "titleSlug": tv_show.get("titleSlug"),
        "tvdbId": tv_show.get("tvdbId"),
        "year": tv_show.get("year"),
        "qualityProfileId": quality_profile_id or int(SONARR_PREFERRED_QUALITY_PROFILE_ID),
        "rootFolderPath": root_folder_path or SONARR_ROOT_FOLDER_PATH,
        "monitored": True,
        "addOptions": {
            "searchForSeries": True
        }
    }
    
    result = await make_sonarr_request("/series", method="POST", data=add_data)
    
    if result:
        return f"Successfully added '{tv_show.get('title')}' to Sonarr library."
    else:
        return f"Failed to add tv show with TMDB ID {tmdb_id}."

@mcp.tool()
async def sonarr_get_tv_show_status(tmdb_id: int) -> str:
    """Get the status of a tv show by TMDB ID.
    
    Args:
        tmdb_id: The TMDB ID of the tv show
    """
    # First try to find the series in the library
    library_data = await make_sonarr_request("/series")
    tv_show_in_library = None
    
    if library_data:
        for tv_show in library_data:
            if tv_show.get("tvdbId") == tmdb_id:
                tv_show_in_library = tv_show
                break
    
    if tv_show_in_library:
        status_short = "D" if tv_show_in_library.get("hasFile") else "M"
        monitored = tv_show_in_library.get('monitored', False)
        legend = "Legend: D=Downloaded, M=Missing"
        line = f"{tv_show_in_library.get('title')}|{tv_show_in_library.get('year')}|{status_short}|{monitored}"
        return legend + "\n" + line
    else:
        # Try to get info from lookup
        lookup_data = await make_sonarr_request(f"/series/lookup?term=tmdb:{tmdb_id}")
        if lookup_data and len(lookup_data) > 0:
            tv_show = lookup_data[0]
            return f"{tv_show.get('title')}|{tv_show.get('year')}|NOT_IN_LIBRARY"
        else:
            return f"Tv show with TMDB ID {tmdb_id} not found."

@mcp.tool()
async def sonarr_get_system_status() -> str:
    """Get Sonarr system status and information."""
    # Test if the issue is in make_sonarr_request by using it to get quality profiles
    try:
        qp_data = await make_sonarr_request("/qualityprofile")
        if qp_data and isinstance(qp_data, list) and len(qp_data) > 0:
            first_qp = qp_data[0]
            if isinstance(first_qp, dict):
                qp_id = first_qp.get('id', 'Unknown')
                qp_name = first_qp.get('name', 'Unknown')
                return f"Quality profiles work! First: ID={qp_id}, Name={qp_name}"
            else:
                return f"QP first item not dict: {type(first_qp)}"
        else:
            return f"QP data issue: type={type(qp_data)}, len={len(qp_data) if qp_data else 'None'}"
    except Exception as e:
        return f"QP test error: {str(e)}"

@mcp.tool()
async def sonarr_get_quality_profiles() -> str:
    """Get all quality profiles available in Sonarr."""
    try:
        data = await make_sonarr_request("/qualityprofile")
        
        if not data:
            return "Unable to fetch quality profiles from Sonarr."
        
        if not isinstance(data, list):
            return f"Unexpected response format from Sonarr: {type(data)}"
        
        if len(data) == 0:
            return "No quality profiles found in Sonarr."
        
        profiles: List[str] = []
        for profile in data:
            if isinstance(profile, dict):
                profiles.append(f"{profile.get('id', 'Unknown')}|{profile.get('name', 'Unknown')}")
            else:
                profiles.append(f"INVALID|{type(profile)}")
        
        return "\n".join(profiles)
        
    except Exception as e:
        return f"Error in get_quality_profiles: {str(e)}"

@mcp.tool()
async def sonarr_get_root_folders() -> str:
    """Get all root folders configured in Sonarr."""
    data = await make_sonarr_request("/rootfolder")
    
    if not data:
        return "Unable to fetch root folders from Sonarr."
    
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