# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS frontend
WORKDIR /app

COPY package*.json ./
COPY Frontend/GiangVien/package*.json ./Frontend/GiangVien/
COPY Frontend/SinhVien/package*.json ./Frontend/SinhVien/
RUN npm ci --no-audit --no-fund \
    && npm --prefix Frontend/GiangVien ci --no-audit --no-fund \
    && npm --prefix Frontend/SinhVien ci --no-audit --no-fund

COPY Frontend/ ./Frontend/
ARG VITE_ENABLE_ASSIGNMENT_MANAGEMENT=true
RUN npm run build:all

FROM node:24-bookworm-slim AS app
ENV NODE_ENV=production
WORKDIR /app/backend

# Git ghi nhận backend/. Checkout Windows hiện có thể hiển thị Backend/.
COPY [Bb]ackend/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY [Bb]ackend/server.js ./
COPY [Bb]ackend/src/ ./src/
COPY [Bb]ackend/config/ ./config/

COPY --from=frontend /app/Frontend/GiangVien/dist /app/Frontend/GiangVien/dist
COPY --from=frontend /app/Frontend/SinhVien/dist /app/Frontend/SinhVien/dist
COPY --from=frontend /app/Frontend/portal/index.html /app/Frontend/portal/index.html

USER node
EXPOSE 3000
CMD ["node", "server.js"]
