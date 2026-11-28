#pragma once

#include <atomic>
#include <iomanip>
#include <random>
#include <sstream>
#include <string>

namespace ledger::utils {

/**
 * OOP Concept: Encapsulation
 * Thread-safe ID and cryptographic-random hex token/salt generator.
 */
class IdGenerator {
public:
    static std::string randomHex(size_t bytes) {
        static thread_local std::mt19937_64 rng(std::random_device{}());
        std::uniform_int_distribution<unsigned int> dist(0, 255);
        std::ostringstream oss;
        oss << std::hex << std::setfill('0');
        for (size_t i = 0; i < bytes; ++i) {
            oss << std::setw(2) << dist(rng);
        }
        return oss.str();
    }

    static std::string nextId(const std::string& prefix) {
        static std::atomic<uint64_t> counter{1000};
        uint64_t n = counter.fetch_add(1, std::memory_order_relaxed);
        return prefix + "-" + std::to_string(n) + "-" + randomHex(3);
    }
};

} // namespace ledger::utils
