# Stage 1: Build Angular 21 frontend bundle
FROM node:22-bookworm-slim AS frontend-build
WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund --legacy-peer-deps

COPY frontend/ ./
RUN npm run build

# Stage 2: Build Spring Boot executable JAR with Angular static assets embedded
FROM maven:3.9-eclipse-temurin-21 AS backend-build
WORKDIR /app/backend

COPY backend/pom.xml ./
RUN mvn dependency:go-offline -B

COPY backend/src/ src/
COPY --from=frontend-build /app/frontend/dist/frontend/browser/ src/main/resources/static/
RUN mvn package -DskipTests -B && cp target/*.jar /app/app.jar

# Stage 3: Minimal runtime with Java 21 + Python 3 + Matplotlib
FROM eclipse-temurin:21-jre-noble AS runtime
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
        python3 \
        python3-venv \
        fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

COPY analytics/requirements.txt /app/analytics/requirements.txt
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir -r /app/analytics/requirements.txt

COPY analytics/generate_charts.py /app/analytics/generate_charts.py
COPY --from=backend-build /app/app.jar /app/app.jar

ENV PATH="/opt/venv/bin:$PATH" \
    ANALYTICS_PYTHON_BIN="/opt/venv/bin/python" \
    ANALYTICS_SCRIPT_PATH="/app/analytics/generate_charts.py" \
    MPLCONFIGDIR="/tmp/matplotlib" \
    OMP_NUM_THREADS="1" \
    OPENBLAS_NUM_THREADS="1" \
    MALLOC_ARENA_MAX="2" \
    PORT="8080"

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec java -Xms96m -Xmx224m -XX:MaxMetaspaceSize=96m -XX:+UseSerialGC -jar /app/app.jar"]
