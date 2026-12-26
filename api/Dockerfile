# syntax=docker/dockerfile:1

FROM golang:1.27.5-alpine AS build

WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/meowdoku-api ./cmd/api

FROM alpine:3.22

RUN addgroup -S meowdoku \
    && adduser -S -G meowdoku meowdoku \
    && mkdir -p /data \
    && chown -R meowdoku:meowdoku /data

USER meowdoku
WORKDIR /data

ENV PORT=8080 \
    DATABASE_PATH=/data/meowdoku.db

EXPOSE 8080

COPY --from=build /out/meowdoku-api /usr/local/bin/meowdoku-api

ENTRYPOINT ["/usr/local/bin/meowdoku-api"]
