#!/bin/bash
set -e

echo "🚀 Setting up Lambda IP Geolocation development environment..."

# Fix Docker credential helper issue for SAM local invoke
echo "🔧 Configuring Docker credentials..."
mkdir -p ~/.docker
echo '{"credsStore":""}' > ~/.docker/config.json
echo "✅ Docker credential helper disabled"

# Navigate to workspace
cd /workspaces/lambda-ip-geolocation

# Install Node.js dependencies
echo "📦 Installing Node.js dependencies..."
npm install
echo "✅ Node.js dependencies installed"

# Verify project structure
echo "📂 Verifying project structure..."
echo "  - SAM template: template.yaml"
ls -la template.yaml 2>/dev/null && echo "    ✅ Found" || echo "    ❌ Missing"

echo "  - Lambda function: src/index.js"
ls -la src/index.js 2>/dev/null && echo "    ✅ Found" || echo "    ❌ Missing"

echo "  - Package.json: package.json"
ls -la package.json 2>/dev/null && echo "    ✅ Found" || echo "    ❌ Missing"

echo "  - SAM config: samconfig.toml"
ls -la samconfig.toml 2>/dev/null && echo "    ✅ Found" || echo "    ❌ Missing"

echo "  - Environment config: env.json"
ls -la env.json 2>/dev/null && echo "    ✅ Found" || echo "    ❌ Missing"

# Check Node.js version
echo "  - Node.js version:"
if command -v node &> /dev/null; then
    echo "    ✅ Node.js available"
    node --version
    npm --version
else
    echo "    ❌ Node.js not found"
fi

# Check SAM CLI
echo "  - SAM CLI:"
if command -v sam &> /dev/null; then
    echo "    ✅ SAM CLI available"
    sam --version
else
    echo "    ❌ SAM CLI not found - install with 'pip install aws-sam-cli'"
fi

# Check AWS CLI
echo "  - AWS CLI:"
if command -v aws &> /dev/null; then
    echo "    ✅ AWS CLI available"
    aws --version
else
    echo "    ❌ AWS CLI not found - install with 'pip install awscli'"
fi

# Run tests to verify setup
echo "🧪 Running tests to verify setup..."
if npm test; then
    echo "✅ Tests passed - environment is ready!"
else
    echo "⚠️  Tests failed - check the setup"
fi

echo ""
echo "🎉 Development environment setup complete!"
echo ""
echo "📋 Next steps:"
echo "  1. Configure AWS credentials: 'aws configure'"
echo "  2. Ensure AWS Location Service is available in your region"
echo "  3. Build the application: 'npm run build' or 'sam build'"
echo "  4. Test locally: 'npm run test:local' or 'npm run invoke'"
echo "  5. Deploy to AWS: 'npm run deploy' or 'sam deploy --guided'"
echo ""
echo "📚 Useful commands:"
echo "  - 'npm test' - Run tests"
echo "  - 'npm run test:local' - Test with local data"
echo "  - 'npm run build' - Build the Lambda function"
echo "  - 'npm run invoke' - Test locally with SAM"
echo "  - 'npm run local' - Start local API server"
echo "  - 'npm run deploy' - Deploy to AWS"
echo "  - 'aws logs tail /aws/lambda/ip-geolocation-dev' - View logs"
echo ""
echo "ℹ️  Note: This function uses AWS Location Service for IP geolocation"
