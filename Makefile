.PHONY: help build up down logs clean restart status

# Default target
help:
	@echo "WatchBot - AI Movie Recommender"
	@echo ""
	@echo "Available commands:"
	@echo "  build    - Build all Docker images"
	@echo "  up       - Start all services"
	@echo "  down     - Stop all services"
	@echo "  logs     - View logs for all services"
	@echo "  clean    - Stop services and remove volumes"
	@echo "  restart  - Restart all services"
	@echo "  status   - Show status of all services"
	@echo "  frontend - View frontend logs only"
	@echo "  trakt    - View Trakt MCP logs only"
	@echo "  radarr   - View Radarr MCP logs only"

# Build all Docker images
build:
	docker-compose build

# Start all services
up:
	docker-compose up -d

# Stop all services
down:
	docker-compose down

# View logs for all services
logs:
	docker-compose logs -f

# Clean up (stop and remove volumes)
clean:
	docker-compose down -v

# Restart all services
restart:
	docker-compose restart

# Show status of all services
status:
	docker-compose ps

# View specific service logs
frontend:
	docker-compose logs -f watchbot-frontend

trakt:
	docker-compose logs -f trakt-mcp

radarr:
	docker-compose logs -f radarr-mcp

# Development helpers
dev-build:
	docker-compose build --no-cache

dev-up:
	docker-compose up

# Production helpers
prod-up:
	docker-compose --profile production up -d

prod-down:
	docker-compose --profile production down
