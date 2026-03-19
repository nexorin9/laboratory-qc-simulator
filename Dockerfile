# Laboratory QC Simulator - Dockerfile
# Multistage build for production

# ==================== Build Stage ====================
FROM node:18-alpine AS builder

# Set working directory
WORKDIR /app

# Install dependencies first (better cache utilization)
COPY package.json package-lock.json* ./
RUN npm ci --only=production && npm cache clean --force

# Copy TypeScript source
COPY src/ ./src/
COPY tsconfig.json ./
COPY scripts/ ./scripts/

# Build TypeScript
RUN npm run build:ts

# ==================== Production Stage ====================
FROM node:18-alpine AS production

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Set working directory
WORKDIR /app

# Copy dependencies from builder
COPY --from=builder /app/node_modules ./node_modules

# Copy built artifacts
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src/public ./src/public

# Copy configuration files
COPY package.json ./
COPY .env.example ./

# Create data directory for config storage
RUN mkdir -p /app/data && chown -R nodejs:nodejs /app

# Switch to non-root user
USER nodejs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3000/api/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))" || exit 1

# Set environment variables
ENV NODE_ENV=production
ENV PORT=3000

# Start the application
CMD ["node", "dist/server.js"]
