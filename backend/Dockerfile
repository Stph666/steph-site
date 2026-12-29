FROM maven:3.9.11-eclipse-temurin-21 AS build
WORKDIR /workspace

COPY backend/pom.xml ./
COPY backend/.mvn/settings.xml ./.mvn/settings.xml
COPY backend/.mvn/maven.config ./.mvn/maven.config
RUN mvn -B -ntp -DskipTests dependency:go-offline || true

COPY backend/src ./src
RUN mvn -B -ntp clean package -DskipTests

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system steph && useradd --system --gid steph steph \
    && mkdir -p /data/uploads && chown -R steph:steph /app /data
COPY --from=build /workspace/target/steph-backend-1.0.0.jar app.jar
USER steph
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-Dfile.encoding=UTF-8", "-jar", "app.jar"]
