#pragma once

#include "id_generator.hpp"
#include <ctime>
#include <picosha2.h>
#include <string>

namespace ledger::utils::crypto {

inline std::string sha256Hex(const std::string& input) {
    return picosha2::hash256_hex_string(input);
}

inline bool constantTimeEquals(const std::string& a, const std::string& b) {
    if (a.size() != b.size()) return false;
    unsigned char diff = 0;
    for (size_t i = 0; i < a.size(); ++i) {
        diff |= static_cast<unsigned char>(a[i]) ^ static_cast<unsigned char>(b[i]);
    }
    return diff == 0;
}

/** Salted SHA-256 password hash formatted as "<32-hex-salt>$<64-hex-sha256>". */
inline std::string hashPassword(const std::string& plain) {
    std::string salt = IdGenerator::randomHex(16);
    std::string digest = sha256Hex(salt + ":" + plain);
    return salt + "$" + digest;
}

inline bool verifyPassword(const std::string& plain, const std::string& stored) {
    auto sep = stored.find('$');
    if (sep == std::string::npos || sep == 0) return false;
    std::string salt = stored.substr(0, sep);
    std::string expected = stored.substr(sep + 1);
    std::string actual = sha256Hex(salt + ":" + plain);
    return constantTimeEquals(actual, expected);
}

/** Creates a signed bearer token: "<userId>.<expiresEpoch>.<sig>". */
inline std::string issueToken(const std::string& userId, const std::string& secret, long long ttlSeconds = 86400 * 7) {
    long long exp = static_cast<long long>(std::time(nullptr)) + ttlSeconds;
    std::string payload = userId + "." + std::to_string(exp);
    std::string sig = sha256Hex(secret + ":" + payload + ":" + secret).substr(0, 32);
    return payload + "." + sig;
}

/** Verifies a bearer token and extracts userId. Returns empty string if invalid or expired. */
inline std::string verifyToken(const std::string& token, const std::string& secret) {
    auto dot1 = token.find('.');
    if (dot1 == std::string::npos) return "";
    auto dot2 = token.find('.', dot1 + 1);
    if (dot2 == std::string::npos) return "";

    std::string userId = token.substr(0, dot1);
    std::string expStr = token.substr(dot1 + 1, dot2 - dot1 - 1);
    std::string sig = token.substr(dot2 + 1);
    if (userId.empty() || expStr.empty() || sig.size() != 32) return "";

    long long exp = 0;
    try {
        exp = std::stoll(expStr);
    } catch (...) {
        return "";
    }
    if (static_cast<long long>(std::time(nullptr)) > exp) return "";

    std::string payload = userId + "." + expStr;
    std::string expectedSig = sha256Hex(secret + ":" + payload + ":" + secret).substr(0, 32);
    if (!constantTimeEquals(sig, expectedSig)) return "";
    return userId;
}

} // namespace ledger::utils::crypto
