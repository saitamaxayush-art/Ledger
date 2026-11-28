#pragma once

#include "Enums.hpp"
#include "../utils/exceptions.hpp"
#include <nlohmann/json.hpp>
#include <string>
#include <vector>

namespace ledger::models {

struct ItemRequest {
    std::string itemId;
    int quantity = 0;

    friend void to_json(nlohmann::json& j, const ItemRequest& r) {
        j = {{"itemId", r.itemId}, {"quantity", r.quantity}};
    }
    friend void from_json(const nlohmann::json& j, ItemRequest& r) {
        r.itemId = j.at("itemId").get<std::string>();
        r.quantity = j.at("quantity").get<int>();
    }
};

/**
 * OOP Concept: Encapsulation & Operator Overloading
 * Represents a room/space booking (EVENT or EXTRA_LECTURE) and its approval lifecycle.
 */
class Booking {
public:
    Booking() = default;
    Booking(std::string id,
            BookingType type,
            BookingStatus status,
            std::string spaceId,
            std::string date,
            std::string startTime,
            std::string endTime,
            std::string title,
            std::string requestedBy,
            std::string createdAt)
        : id_(std::move(id)),
          type_(type),
          status_(status),
          spaceId_(std::move(spaceId)),
          date_(std::move(date)),
          startTime_(std::move(startTime)),
          endTime_(std::move(endTime)),
          title_(std::move(title)),
          requestedBy_(std::move(requestedBy)),
          createdAt_(std::move(createdAt)) {}

    const std::string& id() const noexcept { return id_; }
    BookingType type() const noexcept { return type_; }
    BookingStatus status() const noexcept { return status_; }
    const std::string& spaceId() const noexcept { return spaceId_; }
    const std::string& date() const noexcept { return date_; }
    const std::string& startTime() const noexcept { return startTime_; }
    const std::string& endTime() const noexcept { return endTime_; }
    const std::string& title() const noexcept { return title_; }
    const std::string& requestedBy() const noexcept { return requestedBy_; }
    const std::string& clubId() const noexcept { return clubId_; }
    const std::string& className() const noexcept { return className_; }
    const std::string& subject() const noexcept { return subject_; }
    const std::vector<ItemRequest>& items() const noexcept { return items_; }
    const std::string& letterId() const noexcept { return letterId_; }
    const std::string& rejectionReason() const noexcept { return rejectionReason_; }
    const std::string& createdAt() const noexcept { return createdAt_; }
    bool isPaid() const noexcept { return isPaid_; }
    int ticketPrice() const noexcept { return ticketPrice_; }

    void setStatus(BookingStatus s) noexcept { status_ = s; }
    void setClubId(std::string clubId) { clubId_ = std::move(clubId); }
    void setClassName(std::string className) { className_ = std::move(className); }
    void setSubject(std::string subject) { subject_ = std::move(subject); }
    void setItems(std::vector<ItemRequest> items) { items_ = std::move(items); }
    void setLetterId(std::string letterId) { letterId_ = std::move(letterId); }
    void setRejectionReason(std::string reason) { rejectionReason_ = std::move(reason); }
    void setPaid(bool paid, int price = 0) noexcept {
        isPaid_ = paid;
        ticketPrice_ = paid ? price : 0;
    }

    bool isHeld() const noexcept {
        return status_ == BookingStatus::PENDING_MENTOR || status_ == BookingStatus::PENDING_HOD;
    }

    bool isActive() const noexcept {
        return isHeld() || status_ == BookingStatus::APPROVED;
    }

    /** OOP Concept: Operator Overloading — sorts bookings by date, then startTime. */
    bool operator<(const Booking& other) const noexcept {
        if (date_ != other.date_) return date_ < other.date_;
        return startTime_ < other.startTime_;
    }

private:
    std::string id_;
    BookingType type_ = BookingType::EVENT;
    BookingStatus status_ = BookingStatus::PENDING_MENTOR;
    std::string spaceId_;
    std::string date_;
    std::string startTime_;
    std::string endTime_;
    std::string title_;
    std::string requestedBy_;
    std::string clubId_;
    std::string className_;
    std::string subject_;
    std::vector<ItemRequest> items_;
    std::string letterId_;
    std::string rejectionReason_;
    std::string createdAt_;
    bool isPaid_ = false;
    int ticketPrice_ = 0;

    friend void to_json(nlohmann::json& j, const Booking& b) {
        j = {
            {"id", b.id_},
            {"type", toString(b.type_)},
            {"status", toString(b.status_)},
            {"spaceId", b.spaceId_},
            {"date", b.date_},
            {"startTime", b.startTime_},
            {"endTime", b.endTime_},
            {"title", b.title_},
            {"requestedBy", b.requestedBy_},
            {"items", b.items_},
            {"createdAt", b.createdAt_},
            {"isPaid", b.isPaid_},
            {"ticketPrice", b.ticketPrice_}
        };
        if (!b.clubId_.empty()) j["clubId"] = b.clubId_;
        if (!b.className_.empty()) j["className"] = b.className_;
        if (!b.subject_.empty()) j["subject"] = b.subject_;
        if (!b.letterId_.empty()) j["letterId"] = b.letterId_;
        if (!b.rejectionReason_.empty()) j["rejectionReason"] = b.rejectionReason_;
    }

    friend void from_json(const nlohmann::json& j, Booking& b) {
        b.id_ = j.at("id").get<std::string>();
        b.type_ = parseBookingType(j.at("type").get<std::string>());
        b.status_ = parseBookingStatus(j.at("status").get<std::string>());
        b.spaceId_ = j.at("spaceId").get<std::string>();
        b.date_ = j.at("date").get<std::string>();
        b.startTime_ = j.at("startTime").get<std::string>();
        b.endTime_ = j.at("endTime").get<std::string>();
        b.title_ = j.at("title").get<std::string>();
        b.requestedBy_ = j.at("requestedBy").get<std::string>();
        b.clubId_ = j.value("clubId", "");
        b.className_ = j.value("className", "");
        b.subject_ = j.value("subject", "");
        b.items_ = j.value("items", std::vector<ItemRequest>{});
        b.letterId_ = j.value("letterId", "");
        b.rejectionReason_ = j.value("rejectionReason", "");
        b.createdAt_ = j.at("createdAt").get<std::string>();
        b.isPaid_ = j.value("isPaid", false);
        b.ticketPrice_ = j.value("ticketPrice", 0);
    }
};

} // namespace ledger::models
