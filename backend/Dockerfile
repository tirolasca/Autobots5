# syntax=docker/dockerfile:1

# Build em duas etapas: JDK para compilar, JRE enxuto para executar.
FROM eclipse-temurin:27-jdk AS build

WORKDIR /workspace

COPY .mvn .mvn
COPY mvnw pom.xml ./

# Corrige finais de linha Windows e permissão de execução no Linux.
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw

RUN --mount=type=cache,target=/root/.m2 \
  ./mvnw -B -q dependency:go-offline

COPY src src

RUN --mount=type=cache,target=/root/.m2 \
  ./mvnw -B -q -DskipTests package \
  && java -Djarmode=tools -jar target/*.jar extract \
  --layers --destination target/layers


FROM eclipse-temurin:27-jre AS runtime

RUN groupadd --system app \
  && useradd --system --gid app --no-create-home app

WORKDIR /app

COPY --from=build --chown=app:app /workspace/target/layers/dependencies/ ./
COPY --from=build --chown=app:app /workspace/target/layers/spring-boot-loader/ ./
COPY --from=build --chown=app:app /workspace/target/layers/snapshot-dependencies/ ./
COPY --from=build --chown=app:app /workspace/target/layers/application/ ./

USER app

ENV SPRING_PROFILES_ACTIVE=prod \
  JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"

EXPOSE 8080

# O Render verifica /actuator/health por meio de healthCheckPath.
ENTRYPOINT ["sh", "-c", "exec java -jar /app/*.jar"]
