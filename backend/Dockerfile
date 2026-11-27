
FROM node:22-alpine

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

EXPOSE 5001

ENTRYPOINT ["./docker-entrypoint.sh"]

CMD ["npm", "run", "dev"]
