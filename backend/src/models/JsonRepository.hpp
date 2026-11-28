#pragma once

#include "IRepository.hpp"
#include <filesystem>
#include <fstream>
#include <mutex>
#include <nlohmann/json.hpp>
#include <stdexcept>
#include <string>
#include <vector>

namespace ledger::models {

/**
 * OOP Concept: Templates, Encapsulation & Polymorphism
 * Generic thread-safe JSON file repository implementing IRepository<T>.
 * Uses std::mutex for all reads/writes and atomic temp-file + rename writes.
 */
template <typename T>
class JsonRepository : public IRepository<T> {
public:
    explicit JsonRepository(std::string filePath, std::string seedFilePath = "")
        : filePath_(std::move(filePath)), seedFilePath_(std::move(seedFilePath)) {
        std::lock_guard<std::mutex> lock(mutex_);
        ensureInitializedUnlocked();
    }

    std::vector<T> findAll() const override {
        std::lock_guard<std::mutex> lock(mutex_);
        return loadUnlocked();
    }

    std::optional<T> findById(const std::string& id) const override {
        std::lock_guard<std::mutex> lock(mutex_);
        auto items = loadUnlocked();
        for (const auto& item : items) {
            if (getId(item) == id) return item;
        }
        return std::nullopt;
    }

    void save(const T& entity) override {
        std::lock_guard<std::mutex> lock(mutex_);
        auto items = loadUnlocked();
        const std::string targetId = getId(entity);
        bool updated = false;
        for (auto& existing : items) {
            if (getId(existing) == targetId) {
                existing = entity;
                updated = true;
                break;
            }
        }
        if (!updated) {
            items.push_back(entity);
        }
        writeUnlocked(items);
    }

    bool remove(const std::string& id) override {
        std::lock_guard<std::mutex> lock(mutex_);
        auto items = loadUnlocked();
        std::vector<T> filtered;
        filtered.reserve(items.size());
        bool removed = false;
        for (auto& item : items) {
            if (getId(item) == id) {
                removed = true;
            } else {
                filtered.push_back(std::move(item));
            }
        }
        if (removed) {
            writeUnlocked(filtered);
        }
        return removed;
    }

    void replaceAll(const std::vector<T>& items) override {
        std::lock_guard<std::mutex> lock(mutex_);
        writeUnlocked(items);
    }

private:
    template <typename U>
    static std::string getId(const std::shared_ptr<U>& item) {
        return item->id();
    }

    template <typename U>
    static std::string getId(const U& item) {
        return item.id();
    }

    void ensureInitializedUnlocked() const {
        namespace fs = std::filesystem;
        fs::path p(filePath_);
        if (p.has_parent_path()) {
            fs::create_directories(p.parent_path());
        }
        if (!fs::exists(p)) {
            if (!seedFilePath_.empty() && fs::exists(seedFilePath_)) {
                fs::copy_file(seedFilePath_, p, fs::copy_options::overwrite_existing);
            } else {
                writeUnlocked({});
            }
        }
    }

    std::vector<T> loadUnlocked() const {
        std::ifstream in(filePath_);
        if (!in.is_open()) return {};
        nlohmann::json j;
        in >> j;
        if (!j.is_array()) return {};
        std::vector<T> out;
        out.reserve(j.size());
        for (const auto& elem : j) {
            out.push_back(elem.get<T>());
        }
        return out;
    }

    void writeUnlocked(const std::vector<T>& items) const {
        namespace fs = std::filesystem;
        fs::path p(filePath_);
        if (p.has_parent_path()) {
            fs::create_directories(p.parent_path());
        }
        fs::path tmpPath = filePath_ + ".tmp";
        nlohmann::json j = nlohmann::json::array();
        for (const auto& item : items) {
            j.push_back(item);
        }
        {
            std::ofstream out(tmpPath, std::ios::trunc);
            if (!out.is_open()) {
                throw std::runtime_error("Failed to open temp file for atomic write: " + tmpPath.string());
            }
            out << j.dump(2) << '\n';
            out.flush();
            if (!out.good()) {
                throw std::runtime_error("Failed while writing temp file: " + tmpPath.string());
            }
        }
        std::error_code ec;
        fs::rename(tmpPath, p, ec);
        if (ec) {
            // On Windows, rename may fail if destination exists on some filesystems; fallback replace.
            fs::remove(p, ec);
            fs::rename(tmpPath, p);
        }
    }

    std::string filePath_;
    std::string seedFilePath_;
    mutable std::mutex mutex_;
};

} // namespace ledger::models
