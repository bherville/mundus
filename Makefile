.PHONY: help docker-build-image docker-build-linux docker-build-windows docker-build-all

.DEFAULT_GOAL := help

# Show help/usage output
help:
	@echo "Usage: make [target]"
	@echo ""
	@echo "Available targets:"
	@echo "  docker-build-image    Build the docker builder image locally using the CI tools Dockerfile"
	@echo "  docker-build-linux    Run the Linux build process inside the docker container"
	@echo "  docker-build-windows  Run the Windows build process inside the docker container"
	@echo "  docker-build-all      Run both Linux and Windows builds"
	@echo "  help                  Show this help message"

# Name of the docker image
DOCKER_IMAGE_NAME = mundus-builder

# Build the docker image locally using the CI tools Dockerfile
docker-build-image:
	@echo "Building docker image: $(DOCKER_IMAGE_NAME)..."
	docker build -t $(DOCKER_IMAGE_NAME) -f tools/Dockerfile tools/

# Run the Linux build process inside the docker container
docker-build-linux: docker-build-image
	@echo "Running Linux build in docker..."
	docker run --rm -v $(PWD):/workspace -w /workspace $(DOCKER_IMAGE_NAME) bash -c "CI=true pnpm install && bash tools/build-linux.sh"

# Run the Windows build process inside the docker container
docker-build-windows: docker-build-image
	@echo "Running Windows build in docker..."
	docker run --rm -v $(PWD):/workspace -w /workspace $(DOCKER_IMAGE_NAME) bash -c "CI=true pnpm install && bash tools/build-windows.sh"

# Run both builds
docker-build-all: docker-build-linux docker-build-windows
	@echo "All local docker builds complete."
