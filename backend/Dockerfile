# C++ API for Ledger, run by Vercel as the "backend" service (see ../vercel.json).
FROM debian:bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends g++ cmake make curl ca-certificates xz-utils
WORKDIR /app
COPY CMakeLists.txt ./
COPY src ./src
RUN cmake -S . -B build -DCMAKE_BUILD_TYPE=Release && cmake --build build -j4
# One signing secret per build, so every running copy accepts the same sign-in tokens.
RUN od -An -N32 -tx1 /dev/urandom | tr -d ' \n' > token-secret

FROM debian:bookworm-slim
WORKDIR /app
COPY --from=build /app/build/ledger_server /app/token-secret ./
COPY seed ./seed
# The filesystem is temporary: data resets when the instance is replaced.
ENV LEDGER_SEED_DIR=/app/seed LEDGER_DATA_DIR=/tmp/ledger-data
CMD ["sh", "-c", "LEDGER_PORT=${PORT:-80} LEDGER_TOKEN_SECRET=${LEDGER_TOKEN_SECRET:-$(cat token-secret)} exec ./ledger_server"]
