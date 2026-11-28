#pragma once

#include <nlohmann/json.hpp>
#include <string>

namespace ledger::models {

/**
 * OOP Concept: Encapsulation
 * Represents a student's seat reservation / ticket for an approved campus event.
 * Tracks a unique per-student alphanumeric ticketCode and status (CONFIRMED, REFUND_REQUESTED, REFUNDED).
 */
class EventRegistration {
public:
    EventRegistration() = default;
    EventRegistration(std::string id,
                      std::string bookingId,
                      std::string userId,
                      std::string ticketCode,
                      std::string status,
                      std::string createdAt)
        : id_(std::move(id)),
          bookingId_(std::move(bookingId)),
          userId_(std::move(userId)),
          ticketCode_(std::move(ticketCode)),
          status_(std::move(status)),
          createdAt_(std::move(createdAt)) {}

    const std::string& id() const noexcept { return id_; }
    const std::string& bookingId() const noexcept { return bookingId_; }
    const std::string& userId() const noexcept { return userId_; }
    const std::string& ticketCode() const noexcept { return ticketCode_; }
    const std::string& status() const noexcept { return status_; }
    const std::string& createdAt() const noexcept { return createdAt_; }

    void setStatus(std::string status) { status_ = std::move(status); }

private:
    std::string id_;
    std::string bookingId_;
    std::string userId_;
    std::string ticketCode_;
    std::string status_ = "CONFIRMED";
    std::string createdAt_;

    friend void to_json(nlohmann::json& j, const EventRegistration& r) {
        j = {
            {"id", r.id_},
            {"bookingId", r.bookingId_},
            {"userId", r.userId_},
            {"ticketCode", r.ticketCode_},
            {"status", r.status_},
            {"createdAt", r.createdAt_}
        };
    }

    friend void from_json(const nlohmann::json& j, EventRegistration& r) {
        r.id_ = j.at("id").get<std::string>();
        r.bookingId_ = j.at("bookingId").get<std::string>();
        r.userId_ = j.at("userId").get<std::string>();
        r.ticketCode_ = j.value("ticketCode", "");
        r.status_ = j.value("status", "CONFIRMED");
        r.createdAt_ = j.at("createdAt").get<std::string>();
    }
};

} // namespace ledger::models
