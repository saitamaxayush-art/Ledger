#pragma once

#include <nlohmann/json.hpp>
#include <string>

namespace ledger::models {

/**
 * OOP Concept: Encapsulation
 * Immutable audit log entry recording booking, signing, and timetable actions.
 */
class HistoryEntry {
public:
    HistoryEntry() = default;
    HistoryEntry(std::string id,
                 std::string action,
                 std::string actorId,
                 std::string actorName,
                 std::string bookingId,
                 std::string letterId,
                 std::string summary,
                 std::string createdAt)
        : id_(std::move(id)),
          action_(std::move(action)),
          actorId_(std::move(actorId)),
          actorName_(std::move(actorName)),
          bookingId_(std::move(bookingId)),
          letterId_(std::move(letterId)),
          summary_(std::move(summary)),
          createdAt_(std::move(createdAt)) {}

    const std::string& id() const noexcept { return id_; }
    const std::string& action() const noexcept { return action_; }
    const std::string& actorId() const noexcept { return actorId_; }
    const std::string& actorName() const noexcept { return actorName_; }
    const std::string& bookingId() const noexcept { return bookingId_; }
    const std::string& letterId() const noexcept { return letterId_; }
    const std::string& summary() const noexcept { return summary_; }
    const std::string& createdAt() const noexcept { return createdAt_; }

private:
    std::string id_;
    std::string action_;
    std::string actorId_;
    std::string actorName_;
    std::string bookingId_;
    std::string letterId_;
    std::string summary_;
    std::string createdAt_;

    friend void to_json(nlohmann::json& j, const HistoryEntry& h) {
        j = {
            {"id", h.id_},
            {"action", h.action_},
            {"actorId", h.actorId_},
            {"actorName", h.actorName_},
            {"summary", h.summary_},
            {"createdAt", h.createdAt_}
        };
        if (!h.bookingId_.empty()) j["bookingId"] = h.bookingId_;
        if (!h.letterId_.empty()) j["letterId"] = h.letterId_;
    }

    friend void from_json(const nlohmann::json& j, HistoryEntry& h) {
        h.id_ = j.at("id").get<std::string>();
        h.action_ = j.at("action").get<std::string>();
        h.actorId_ = j.at("actorId").get<std::string>();
        h.actorName_ = j.at("actorName").get<std::string>();
        h.bookingId_ = j.value("bookingId", "");
        h.letterId_ = j.value("letterId", "");
        h.summary_ = j.at("summary").get<std::string>();
        h.createdAt_ = j.at("createdAt").get<std::string>();
    }
};

} // namespace ledger::models
