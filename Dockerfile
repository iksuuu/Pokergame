# Stage 1: Build Frontend
FROM node:20-slim AS frontend-builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Final Production Image
FROM node:20-slim
WORKDIR /app

# Copy ALL dependencies (unified at root)
COPY package*.json ./
RUN npm ci --omit=dev

# Copy source files
COPY server ./server
COPY types.ts ./
COPY constants.ts ./
COPY services ./services
COPY tsconfig.json ./

# Copy built frontend from Stage 1
COPY --from=frontend-builder /app/dist ./dist

# Environment variables
ENV PORT=8080
ENV HOST=0.0.0.0
ENV NODE_ENV=production

EXPOSE 8080

# Start the room server
CMD ["npm", "start"]
