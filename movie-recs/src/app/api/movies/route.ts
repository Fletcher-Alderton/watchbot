import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

// Trakt API base URL
const TRAKT_API_BASE = "https://api.trakt.tv";

// Get environment variables (web app credentials)
const TRAKT_CLIENT_ID = process.env.TRAKT_WEB_CLIENT_ID;

async function make_trakt_request(endpoint: string, accessToken: string) {
  const headers = {
    "Authorization": `Bearer ${accessToken}`,
    "Content-Type": "application/json",
    "trakt-api-version": "2",
    "trakt-api-key": TRAKT_CLIENT_ID!
  };
  
  const url = `${TRAKT_API_BASE}${endpoint}`;
  
  try {
    const response = await fetch(url, { 
      headers,
      next: { revalidate: 300 } // Cache for 5 minutes
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error(`Error making request to ${url}:`, error);
    return null;
  }
}

export async function GET() {
  try {
    // Get access token from cookies
    const cookieStore = await cookies();
    const accessToken = cookieStore.get('trakt_access_token')?.value;
    
    if (!TRAKT_CLIENT_ID) {
      throw new Error('TRAKT_WEB_CLIENT_ID not configured');
    }

    if (!accessToken) {
      console.error('Unauthorized - No access token found');
      return NextResponse.json({
        error: 'Unauthorized - No access token found'
      }, { status: 401 });
    }

    // Fetch recently watched movies from Trakt
    const movies = await make_trakt_request(
      "/sync/history/movies?limit=999&extended=min",
      accessToken
    );

    if (!movies) {
      throw new Error('Failed to fetch movies');
    }

    // Transform Trakt API response to match our expected format
    const transformedMovies = await Promise.all(movies.map(async (item: Record<string, unknown>) => {
      const movie = item.movie as Record<string, unknown>;
      const ids = movie.ids as Record<string, unknown>;
      const tmdbId = (ids.tmdb as number) || undefined;
      const tmdbDetails = tmdbId ? await getTMDBDetails(tmdbId) : null;
      
      return {
        movie: {
          title: movie.title as string,
          year: movie.year as number,
          ids: {
            tmdb: ids.tmdb as number,
            imdb: ids.imdb as string
          },
          images: {
            poster: {
              full: tmdbDetails?.poster_path ? `https://image.tmdb.org/t/p/w500${tmdbDetails.poster_path}` : null
            }
          },
          genres: Array.isArray(tmdbDetails?.genres) ? (tmdbDetails!.genres as Array<{ id: number; name: string }>).map(g => g.name) : []
        },
        last_watched_at: item.watched_at as string
      };
    }));

    return NextResponse.json(transformedMovies);
  } catch (error) {
    console.error('Error fetching movies:', error);
    return NextResponse.json(
      { error: 'Failed to fetch movies' },
      { status: 500 }
    );
  }
}

// Helper function to get TMDB details (poster + genres)
async function getTMDBDetails(tmdbId: number): Promise<{ poster_path: string | null; genres: Array<{ id: number; name: string }> } | null> {
  const TMDB_API_KEY = process.env.TMDB_API_KEY;
  
  if (!TMDB_API_KEY) {
    console.warn('TMDB_API_KEY not configured, skipping TMDB details fetch');
    return null;
  }

  try {
    const url = `https://api.themoviedb.org/3/movie/${tmdbId}?api_key=${TMDB_API_KEY}`;
    
    const response = await fetch(url, {
      next: { revalidate: 3600 } // Cache for 1 hour
    });
    
    if (!response.ok) {
      console.warn(`TMDB API error for movie ${tmdbId}: ${response.status}`);
      return null;
    }
    
    const data = await response.json();
    return {
      poster_path: data.poster_path || null,
      genres: Array.isArray(data.genres) ? data.genres : [],
    };
  } catch (error) {
    console.error(`Error fetching TMDB details for movie ${tmdbId}:`, error);
    return null;
  }
} 