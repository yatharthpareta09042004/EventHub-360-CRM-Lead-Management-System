# STAGE 1: Build
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package descriptors
COPY backend/package*.json ./backend/
COPY prisma/schema.prisma ./prisma/

# Install dependencies
WORKDIR /app/backend
RUN npm ci

# Copy codebase
WORKDIR /app
COPY backend ./backend

# Generate Prisma Client
WORKDIR /app/backend
RUN npx prisma generate --schema=../prisma/schema.prisma

# Build the project
RUN npm run build

# STAGE 2: Run
FROM node:18-alpine

WORKDIR /app/backend

COPY --from=builder /app/backend/package*.json ./
COPY --from=builder /app/backend/node_modules ./node_modules
COPY --from=builder /app/backend/dist ./dist
COPY --from=builder /app/prisma ../prisma

EXPOSE 5000

CMD ["node", "dist/main.js"]
