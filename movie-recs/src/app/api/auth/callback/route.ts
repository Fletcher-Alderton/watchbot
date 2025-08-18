import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const error = searchParams.get('error');
  
  if (error) {
    return NextResponse.redirect(new URL('/?error=auth_failed', request.url));
  }
  
  if (!code) {
    return NextResponse.redirect(new URL('/?error=no_code', request.url));
  }
  
const TRAKT_CLIENT_ID = process.env.TRAKT_WEB_CLIENT_ID;
const TRAKT_CLIENT_SECRET = process.env.TRAKT_WEB_CLIENT_SECRET;
const TRAKT_REDIRECT_URI = process.env.TRAKT_WEB_REDIRECT_URI || 'http://localhost:3000/api/auth/callback';
  
  if (!TRAKT_CLIENT_ID || !TRAKT_CLIENT_SECRET) {
    return NextResponse.redirect(new URL('/?error=config_missing', request.url));
  }
  
  try {
    // Exchange authorization code for access token
    const response = await fetch('https://api.trakt.tv/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        code,
        client_id: TRAKT_CLIENT_ID,
        client_secret: TRAKT_CLIENT_SECRET,
        redirect_uri: TRAKT_REDIRECT_URI,
        grant_type: 'authorization_code'
      })
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const tokenData = await response.json();
    
    // Store the token in a secure cookie
    const cookieStore = await cookies();
    cookieStore.set('trakt_access_token', tokenData.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: tokenData.expires_in
    });
    
    if (tokenData.refresh_token) {
      cookieStore.set('trakt_refresh_token', tokenData.refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 30 // 30 days
      });
    }
    
    return NextResponse.redirect(new URL('/?success=auth_success', request.url));
    
  } catch (error) {
    console.error('Error exchanging code for token:', error);
    return NextResponse.redirect(new URL('/?error=token_exchange_failed', request.url));
  }
} 