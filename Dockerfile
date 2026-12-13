# One image for both the website and the background worker.
#   Website: docker run ... (default command)
#   Worker:  docker run ... npm run worker
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app ./
USER node
EXPOSE 3000
# Update the database tables, then start the website.
CMD ["sh", "-c", "npm run db:migrate && npm start"]
