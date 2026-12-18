# STAGE 1: Build
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package descriptors
COPY frontend/package*.json ./frontend/

# Install dependencies
WORKDIR /app/frontend
RUN npm ci

# Copy code
WORKDIR /app
COPY frontend ./frontend

# Compile React SPA
WORKDIR /app/frontend
RUN npm run build

# STAGE 2: Serve
FROM nginx:alpine

# Copy custom nginx configuration
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

# Copy build files from builder stage
COPY --from=builder /app/frontend/dist /usr/share/nginx/html

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
