#pragma once

#include <cstdlib>
#include <fstream>
#include <nlohmann/json.hpp>
#include <string>
#include <vector>

namespace ledger::utils {

/**
 * OOP Concept: Encapsulation
 * Holds runtime configuration loaded from environment variables (or optional config.json).
 * Avoids hardcoding secrets or deployment-specific URLs in source code.
 */
class Config {
public:
    static Config load(const std::string& configFilePath = "") {
        Config cfg;

        if (!configFilePath.empty()) {
            std::ifstream in(configFilePath);
            if (in.is_open()) {
                try {
                    nlohmann::json j;
                    in >> j;
                    if (j.contains("port") && j["port"].is_number_integer()) cfg.port_ = j["port"].get<int>();
                    if (j.contains("dataDir") && j["dataDir"].is_string()) cfg.dataDir_ = j["dataDir"].get<std::string>();
                    if (j.contains("seedDir") && j["seedDir"].is_string()) cfg.seedDir_ = j["seedDir"].get<std::string>();
                    if (j.contains("tokenSecret") && j["tokenSecret"].is_string()) cfg.tokenSecret_ = j["tokenSecret"].get<std::string>();
                    if (j.contains("corsOrigins") && j["corsOrigins"].is_array()) {
                        cfg.corsOrigins_ = j["corsOrigins"].get<std::vector<std::string>>();
                    }
                } catch (...) {
                    // Ignore malformed optional config file; fall back to env/defaults.
                }
            }
        }

        if (const char* p = std::getenv("LEDGER_PORT")) {
            try { cfg.port_ = std::stoi(p); } catch (...) {}
        }
        if (const char* d = std::getenv("LEDGER_DATA_DIR")) {
            if (*d) cfg.dataDir_ = d;
        }
        if (const char* s = std::getenv("LEDGER_SEED_DIR")) {
            if (*s) cfg.seedDir_ = s;
        }
        if (const char* sec = std::getenv("LEDGER_TOKEN_SECRET")) {
            if (*sec) cfg.tokenSecret_ = sec;
        }
        if (const char* cors = std::getenv("LEDGER_CORS_ORIGINS")) {
            if (*cors) {
                cfg.corsOrigins_.clear();
                std::string raw(cors);
                size_t start = 0;
                while (start <= raw.size()) {
                    size_t comma = raw.find(',', start);
                    std::string item = (comma == std::string::npos) ? raw.substr(start) : raw.substr(start, comma - start);
                    if (!item.empty()) cfg.corsOrigins_.push_back(item);
                    if (comma == std::string::npos) break;
                    start = comma + 1;
                }
            }
        }

        return cfg;
    }

    int port() const noexcept { return port_; }
    const std::string& dataDir() const noexcept { return dataDir_; }
    const std::string& seedDir() const noexcept { return seedDir_; }
    const std::string& tokenSecret() const noexcept { return tokenSecret_; }
    void setTokenSecret(std::string secret) { tokenSecret_ = std::move(secret); }
    const std::vector<std::string>& corsOrigins() const noexcept { return corsOrigins_; }

private:
    int port_ = 8080;
    std::string dataDir_ = "data";
    std::string seedDir_ = "backend/seed";
    std::string tokenSecret_;
    std::vector<std::string> corsOrigins_ = {
        "http://localhost:5173",
        "http://localhost:4173",
        "http://127.0.0.1:5173",
        "https://ledger-vit.vercel.app"
    };
};

} // namespace ledger::utils
