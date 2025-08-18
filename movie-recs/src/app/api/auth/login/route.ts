import { NextResponse } from 'next/server';

export async function GET() {
  const TRAKT_CLIENT_ID = process.env.TRAKT_WEB_CLIENT_ID;
  const TRAKT_REDIRECT_URI = process.env.TRAKT_WEB_REDIRECT_URI || 'http://localhost:3000/api/auth/callback';
  
  if (!TRAKT_CLIENT_ID) {
    return NextResponse.json(
      { error: 'TRAKT_WEB_CLIENT_ID not configured' },
      { status: 500 }
    );
  }
  
  const authUrl = `https://trakt.tv/oauth/authorize?response_type=code&client_id=${TRAKT_CLIENT_ID}&redirect_uri=${TRAKT_REDIRECT_URI}`;
  
  return NextResponse.redirect(authUrl);
} 