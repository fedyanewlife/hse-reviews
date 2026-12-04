FROM node:24-alpine AS frontend
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM golang:1.26-alpine AS backend
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ ./cmd/
COPY internal/ ./internal/
RUN CGO_ENABLED=0 go build -trimpath -o /hse-reviews ./cmd

FROM scratch
WORKDIR /app
COPY --from=backend /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/
COPY --from=backend /hse-reviews ./hse-reviews
COPY --from=frontend /src/web/dist ./web/dist
ENV HTTP_ADDR=:8080 WEB_DIST_DIR=/app/web/dist
USER 65532:65532
EXPOSE 8080
ENTRYPOINT ["/app/hse-reviews"]
