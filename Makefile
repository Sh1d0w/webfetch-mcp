.PHONY: build run stop clean logs help debug

IMAGE_NAME := webfetch-mcp-server
CONTAINER_NAME := webfetch-mcp-server

help:
	@echo "Webfetch MCP Server - Docker Management"
	@echo ""
	@echo "Targets:"
	@echo "  make build    - Build the Docker image"
	@echo "  make run      - Run the container manually"
	@echo "  make stop     - Stop the running container"
	@echo "  make clean    - Remove container and image"
	@echo "  make logs     - Show container logs"
	@echo "  make debug    - Build, run in foreground, show logs"

build:
	@echo "Building Docker image..."
	docker build -t $(IMAGE_NAME) .

run: stop
	@echo "Starting container..."
	docker run -d --rm \
		--name $(CONTAINER_NAME) \
		-e PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
		-e PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser \
		$(IMAGE_NAME)

stop:
	@echo "Stopping container if running..."
	docker stop $(CONTAINER_NAME) || true
	docker rm $(CONTAINER_NAME) || true

clean: stop
	@echo "Removing Docker image..."
	docker rmi $(IMAGE_NAME) || true

logs:
	@docker logs -f $(CONTAINER_NAME) 2>&1

debug: build
	@echo "Running container in foreground with logs..."
	docker run --rm \
		--name $(CONTAINER_NAME)-debug \
		-e PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
		-e PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser \
		$(IMAGE_NAME)
