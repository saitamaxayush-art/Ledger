#pragma once

#include <nlohmann/json.hpp>
#include <string>

namespace ledger::models {

/**
 * OOP Concept: Encapsulation
 * Represents an in-app notification for a specific user.
 */
class Notification {
public:
    Notification() = default;
    Notification(std::string id,
                 std::string userId,
                 std::string type,
                 std::string message,
                 std::string letterId,
                 std::string bookingId,
                 bool read,
                 std::string createdAt)
        : id_(std::move(id)),
          userId_(std::move(userId)),
          type_(std::move(type)),
          message_(std::move(message)),
          letterId_(std::move(letterId)),
          bookingId_(std::move(bookingId)),
          read_(read),
          createdAt_(std::move(createdAt)) {}

    const std::string& id() const noexcept { return id_; }
    const std::string& userId() const noexcept { return userId_; }
    const std::string& type() const noexcept { return type_; }
    const std::string& message() const noexcept { return message_; }
    const std::string& letterId() const noexcept { return letterId_; }
    const std::string& bookingId() const noexcept { return bookingId_; }
    bool read() const noexcept { return read_; }
    const std::string& createdAt() const noexcept { return createdAt_; }

    void markRead() noexcept { read_ = true; }

private:
    std::string id_;
    std::string userId_;
    std::string type_;
    std::string message_;
    std::string letterId_;
    std::string bookingId_;
    bool read_ = false;
    std::string createdAt_;

    friend void to_json(nlohmann::json& j, const Notification& n) {
        j = {
            {"id", n.id_},
            {"userId", n.userId_},
            {"type", n.type_},
            {"message", n.message_},
            {"read", n.read_},
            {"createdAt", n.createdAt_}
        };
        if (!n.letterId_.empty()) j["letterId"] = n.letterId_;
        if (!n.bookingId_.empty()) j["bookingId"] = n.bookingId_;
    }

    friend void from_json(const nlohmann::json& j, Notification& n) {
        n.id_ = j.at("id").get<std::string>();
        n.userId_ = j.at("userId").get<std::string>();
        n.type_ = j.at("type").get<std::string>();
        n.message_ = j.at("message").get<std::string>();
        n.letterId_ = j.value("letterId", "");
        n.bookingId_ = j.value("bookingId", "");
        n.read_ = j.value("read", false);
        n.createdAt_ = j.at("createdAt").get<std::string>();
    }
};

} // namespace ledger::models
