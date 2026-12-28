FROM maven:3.9-eclipse-temurin-21-alpine@sha256:308cba8b638ed7e4658cea3f8399066219466211c805f6d5728c3c9c7614661b
RUN --mount=type=cache,id=iam-maven-apk,target=/var/cache/apk,sharing=locked \
    set -e; for attempt in 1 2 3 4 5 6 7 8; do \
        apk upgrade && exit 0; \
        sleep "$attempt"; \
    done; exit 1

# Maven 自带的 Guava 独立于项目 POM，必须在运行 Maven 前替换并校验。
RUN set -eu; cd /usr/share/maven/lib; test -f guava-33.6.0-jre.jar; \
    curl --proto '=https' -fsS --retry 6 --retry-all-errors --connect-timeout 10 --max-time 90 \
      https://repo.maven.apache.org/maven2/com/google/guava/guava/33.7.2-jre/guava-33.7.2-jre.jar -o guava-33.7.2-jre.jar; \
    echo 'b530942257fb935f8b2cfaa5f8eb5bd59c555fd8e8d01b8ce98912e077ea606c  guava-33.7.2-jre.jar' | sha256sum -c -; \
    rm guava-33.6.0-jre.jar; mvn --version
