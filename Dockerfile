FROM node:22-alpine
WORKDIR /app
COPY . .
RUN node --check public/app.js && node --check server/index.js && npm test
ENV PORT=3000
EXPOSE 3000
CMD ["node", "server/index.js"]
