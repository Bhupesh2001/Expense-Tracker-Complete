#FROM eclipse-temurin:21-jdk
#WORKDIR /app
#COPY target/*.jar app.jar
##EXPOSE 8080
#ENTRYPOINT ["java", "-jar", "app.jar"]



## Build stage
#FROM eclipse-temurin:21-jdk AS builder
#WORKDIR /app
#COPY mvnw .
#COPY .mvn .mvn
#COPY pom.xml .
#RUN ./mvnw dependency:go-offline
#COPY src ./src
#RUN ./mvnw clean install -DskipTests
#
## Runtime stage
#FROM eclipse-temurin:21-jre
#WORKDIR /app
#COPY --from=builder /app/target/*.jar app.jar
#ENTRYPOINT ["java", "-jar", "app.jar"]

# Build stage
FROM eclipse-temurin:21-jdk AS builder
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN apt-get update && apt-get install -y maven
RUN mvn clean install -DskipTests

# Runtime stage
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar
ENTRYPOINT ["java", "-jar", "app.jar"]