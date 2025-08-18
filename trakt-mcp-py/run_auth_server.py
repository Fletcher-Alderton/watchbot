#!/usr/bin/env python3
"""
Startup script for the Trakt MCP authentication server.
This script starts the OAuth authentication server for Trakt.
"""

import os
import sys
from pathlib import Path

def check_environment():
    """Check if required environment variables are set (supports MCP-specific names)."""
    pairs = [
        ("TRAKT_MCP_CLIENT_ID", "TRAKT_CLIENT_ID"),
        ("TRAKT_MCP_CLIENT_SECRET", "TRAKT_CLIENT_SECRET"),
    ]
    missing_pairs = []

    for primary, fallback in pairs:
        if not (os.getenv(primary) or os.getenv(fallback)):
            missing_pairs.append((primary, fallback))

    if missing_pairs:
        print("❌ Missing required environment variables (provide either primary or fallback):")
        for primary, fallback in missing_pairs:
            print(f"   - {primary} or {fallback}")
        print("\nPlease create a .env file with your Trakt application credentials.")
        print("You can copy env.example to .env and fill in your values.")
        return False

    return True

def main():
    """Start the authentication server."""
    print("🎬 Trakt MCP Authentication Server")
    print("=" * 40)
    
    # Check environment
    if not check_environment():
        sys.exit(1)
    
    # Check if .env file exists
    env_file = Path(".env")
    if not env_file.exists():
        print("⚠️  No .env file found.")
        print("Please create a .env file with your Trakt credentials.")
        print("You can copy env.example to .env and fill in your values.")
        sys.exit(1)
    
    print("✅ Environment variables configured")
    print("🚀 Starting authentication server...")
    print("📱 Open your browser and go to: http://localhost:8000")
    print("🔗 Click 'Connect Trakt Account' to authenticate")
    print("⏹️  Press Ctrl+C to stop the server")
    print()
    
    try:
        # Import and run the auth server
        from auth_server import app
        import uvicorn
        
        uvicorn.run(app, host="0.0.0.0", port=8000)
    except KeyboardInterrupt:
        print("\n👋 Server stopped by user")
    except Exception as e:
        print(f"❌ Error starting server: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main() 