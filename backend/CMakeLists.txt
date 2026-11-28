cmake_minimum_required(VERSION 3.16)
project(ledger_backend VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

include(FetchContent)

# 1. nlohmann/json (header-only JSON library)
FetchContent_Declare(
  nlohmann_json
  URL https://github.com/nlohmann/json/releases/download/v3.11.3/json.tar.xz
)

# 2. cpp-httplib (header-only HTTP server)
FetchContent_Declare(
  cpp_httplib
  URL https://github.com/yhirose/cpp-httplib/archive/refs/tags/v0.15.3.tar.gz
)

# 3. PicoSHA2 (header-only SHA-256 library)
FetchContent_Declare(
  picosha2
  URL https://github.com/okdshin/PicoSHA2/archive/refs/tags/v1.0.1.tar.gz
)

set(HTTPLIB_COMPILE OFF CACHE BOOL "" FORCE)
set(HTTPLIB_REQUIRE_OPENSSL OFF CACHE BOOL "" FORCE)
set(HTTPLIB_USE_OPENSSL_IF_AVAILABLE OFF CACHE BOOL "" FORCE)
set(HTTPLIB_USE_ZLIB_IF_AVAILABLE OFF CACHE BOOL "" FORCE)
set(HTTPLIB_USE_BROTLI_IF_AVAILABLE OFF CACHE BOOL "" FORCE)

FetchContent_MakeAvailable(nlohmann_json cpp_httplib picosha2)

file(GLOB_RECURSE BACKEND_SOURCES
  "${CMAKE_CURRENT_SOURCE_DIR}/src/*.cpp"
)

add_executable(ledger_server ${BACKEND_SOURCES})

target_include_directories(ledger_server PRIVATE
  "${CMAKE_CURRENT_SOURCE_DIR}/src"
  "${picosha2_SOURCE_DIR}"
)

target_link_libraries(ledger_server PRIVATE
  nlohmann_json::nlohmann_json
  httplib::httplib
)

if(WIN32)
  target_link_libraries(ledger_server PRIVATE ws2_32 crypt32)
  target_compile_definitions(ledger_server PRIVATE _WIN32_WINNT=0x0A00 WIN32_LEAN_AND_MEAN NOMINMAX _CRT_SECURE_NO_WARNINGS)
endif()

if(MSVC)
  target_compile_options(ledger_server PRIVATE /W4 /utf-8)
else()
  target_compile_options(ledger_server PRIVATE -Wall -Wextra -Wpedantic)
endif()
