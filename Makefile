.PHONY: help install test test-watch test-coverage build deploy deploy-dev deploy-staging deploy-prod local invoke clean

help: ## Show this help message
	@echo "IP Geolocation Lambda - Available Commands:"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies
	npm install

test: ## Run tests
	npm test

test-watch: ## Run tests in watch mode
	npm run test:watch

test-coverage: ## Run tests with coverage report
	npm run test:coverage

build: ## Build SAM application
	sam build

deploy: ## Deploy to default environment
	sam deploy

deploy-dev: ## Deploy to development environment
	sam deploy --config-env dev

deploy-staging: ## Deploy to staging environment
	sam deploy --config-env staging

deploy-prod: ## Deploy to production environment
	sam deploy --config-env prod

local: ## Start local API
	sam local start-api

invoke: ## Invoke function locally
	sam local invoke IPGeolocationFunction --event events/event.json

invoke-private: ## Test private IP detection
	sam local invoke IPGeolocationFunction --event events/private-ip.json

invoke-fields: ## Test field filtering
	sam local invoke IPGeolocationFunction --event events/fields-filter.json

clean: ## Clean build artifacts
	rm -rf .aws-sam/
	rm -rf coverage/
	rm -rf node_modules/

setup: ## Initial setup (install + build)
	$(MAKE) install
	$(MAKE) build

dev: ## Development workflow (test + build + local)
	$(MAKE) test
	$(MAKE) build
	$(MAKE) local

# Docker-based development
docker-build: ## Build using Docker
	docker run --rm -v $(PWD):/app -w /app public.ecr.aws/sam/build-nodejs20.x:latest npm install
	docker run --rm -v $(PWD):/app -w /app public.ecr.aws/sam/build-nodejs20.x:latest sam build

# Utility commands
logs: ## Tail CloudWatch logs
	sam logs -n IPGeolocationFunction --tail

validate: ## Validate SAM template
	sam validate

package: ## Package SAM application
	sam package --output-template-file packaged.yaml --s3-bucket $(shell aws sts get-caller-identity --query Account --output text)-sam-bucket

# Helpers for different environments
dev-setup: ## Setup development environment
	$(MAKE) install
	$(MAKE) build
	$(MAKE) deploy-dev

staging-setup: ## Setup staging environment
	$(MAKE) install
	$(MAKE) build
	$(MAKE) deploy-staging

prod-setup: ## Setup production environment
	$(MAKE) install
	$(MAKE) build
	$(MAKE) deploy-prod



