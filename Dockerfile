# Backend image (Render, or any container host). Runs the API, grading and database access.
# Needs at runtime: DATABASE_URL, HR_EMAIL, HR_PASSWORD, SESSION_SECRET, APP_BASE_URL (+ optional CRON_SECRET).
FROM node:22-slim
RUN apt-get update -y && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci
COPY . .
RUN npx prisma generate && npm run build
ENV NODE_ENV=production
EXPOSE 3000
# Apply pending migrations, then start. Render injects $PORT.
CMD ["sh", "-c", "npx tsx scripts/prisma.ts migrate deploy && npx next start -H 0.0.0.0 -p ${PORT:-3000}"]
