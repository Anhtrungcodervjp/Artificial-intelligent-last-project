FROM node:20-alpine AS frontend-builder
WORKDIR /frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir fastapi uvicorn pydantic httpx
COPY ai_core/ ./ai_core/
COPY benchmark/ ./benchmark/
COPY server.py ./
COPY --from=frontend-builder /frontend/dist ./frontend/dist
EXPOSE 7860
CMD ["sh", "-c", "uvicorn server:app --host 0.0.0.0 --port ${PORT:-7860}"]
