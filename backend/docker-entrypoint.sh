#!/bin/sh


# set -e

# echo "Generating Prisma client..."
# npx prisma generate

# echo "Running database migrations..."
# npx prisma migrate deploy

# echo "Seeding database..."
# npx prisma db seed

# echo "Starting application..."
# exec "$@"


set -e

echo "Generating Prisma client..."

if [ "$NODE_ENV" = "production" ]; then
    prisma generate
else
    npx prisma generate
fi

echo "Running database migrations..."

if [ "$NODE_ENV" = "production" ]; then
    prisma migrate deploy
else
    npx prisma migrate deploy
    echo "Seeding development database..."
    npx prisma db seed
fi

echo "Starting application..."

exec "$@"