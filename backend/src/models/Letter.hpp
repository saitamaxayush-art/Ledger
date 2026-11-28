#pragma once

#include "Enums.hpp"
#include <nlohmann/json.hpp>
#include <string>
#include <vector>

namespace ledger::models {

struct LetterRecipient {
    std::string userId;
    std::string name;
    std::string step; // "MENTOR" or "HOD"

    friend void to_json(nlohmann::json& j, const LetterRecipient& r) {
        j = {{"userId", r.userId}, {"name", r.name}, {"step", r.step}};
    }
    friend void from_json(const nlohmann::json& j, LetterRecipient& r) {
        r.userId = j.at("userId").get<std::string>();
        r.name = j.at("name").get<std::string>();
        r.step = j.at("step").get<std::string>();
    }
};

struct Signature {
    std::string signerId;
    std::string signerName;
    Role role = Role::FACULTY;
    std::string signedAt;
    std::string imageDataUrl;

    friend void to_json(nlohmann::json& j, const Signature& s) {
        j = {
            {"signerId", s.signerId},
            {"signerName", s.signerName},
            {"role", toString(s.role)},
            {"signedAt", s.signedAt},
            {"imageDataUrl", s.imageDataUrl}
        };
    }
    friend void from_json(const nlohmann::json& j, Signature& s) {
        s.signerId = j.at("signerId").get<std::string>();
        s.signerName = j.at("signerName").get<std::string>();
        s.role = parseRole(j.at("role").get<std::string>());
        s.signedAt = j.at("signedAt").get<std::string>();
        s.imageDataUrl = j.value("imageDataUrl", "");
    }
};

/**
 * OOP Concept: Encapsulation
 * Represents the signed permission letter for an event booking,
 * including its SHA-256 documentHash, recipients, and drawn signatures.
 */
class Letter {
public:
    Letter() = default;
    Letter(std::string id,
           std::string bookingId,
           std::string body,
           std::vector<LetterRecipient> recipients,
           std::vector<Signature> signatures,
           std::string documentHash)
        : id_(std::move(id)),
          bookingId_(std::move(bookingId)),
          body_(std::move(body)),
          recipients_(std::move(recipients)),
          signatures_(std::move(signatures)),
          documentHash_(std::move(documentHash)) {}

    const std::string& id() const noexcept { return id_; }
    const std::string& bookingId() const noexcept { return bookingId_; }
    const std::string& body() const noexcept { return body_; }
    const std::vector<LetterRecipient>& recipients() const noexcept { return recipients_; }
    const std::vector<Signature>& signatures() const noexcept { return signatures_; }
    const std::string& documentHash() const noexcept { return documentHash_; }

    void addRecipient(const LetterRecipient& r) {
        for (const auto& existing : recipients_) {
            if (existing.userId == r.userId) return;
        }
        recipients_.push_back(r);
    }

    void addSignature(Signature sig) {
        signatures_.push_back(std::move(sig));
    }

private:
    std::string id_;
    std::string bookingId_;
    std::string body_;
    std::vector<LetterRecipient> recipients_;
    std::vector<Signature> signatures_;
    std::string documentHash_;

    friend void to_json(nlohmann::json& j, const Letter& l) {
        j = {
            {"id", l.id_},
            {"bookingId", l.bookingId_},
            {"body", l.body_},
            {"recipients", l.recipients_},
            {"signatures", l.signatures_},
            {"documentHash", l.documentHash_}
        };
    }
    friend void from_json(const nlohmann::json& j, Letter& l) {
        l.id_ = j.at("id").get<std::string>();
        l.bookingId_ = j.at("bookingId").get<std::string>();
        l.body_ = j.at("body").get<std::string>();
        l.recipients_ = j.value("recipients", std::vector<LetterRecipient>{});
        l.signatures_ = j.value("signatures", std::vector<Signature>{});
        l.documentHash_ = j.at("documentHash").get<std::string>();
    }
};

} // namespace ledger::models
