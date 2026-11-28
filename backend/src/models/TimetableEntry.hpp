#pragma once

#include "Enums.hpp"
#include <nlohmann/json.hpp>
#include <optional>
#include <string>

namespace ledger::models {

/**
 * OOP Concept: Encapsulation & Operator Overloading
 * Represents one recurring weekly lecture in the college timetable.
 */
class TimetableEntry {
public:
    TimetableEntry() = default;
    TimetableEntry(std::string id,
                   Weekday day,
                   std::string startTime,
                   std::string endTime,
                   std::string spaceId,
                   std::string className,
                   std::string subject,
                   std::string facultyId)
        : id_(std::move(id)),
          day_(day),
          startTime_(std::move(startTime)),
          endTime_(std::move(endTime)),
          spaceId_(std::move(spaceId)),
          className_(std::move(className)),
          subject_(std::move(subject)),
          facultyId_(std::move(facultyId)) {}

    const std::string& id() const noexcept { return id_; }
    Weekday day() const noexcept { return day_; }
    const std::string& startTime() const noexcept { return startTime_; }
    const std::string& endTime() const noexcept { return endTime_; }
    const std::string& spaceId() const noexcept { return spaceId_; }
    const std::string& className() const noexcept { return className_; }
    const std::string& subject() const noexcept { return subject_; }
    const std::string& facultyId() const noexcept { return facultyId_; }

    /** OOP Concept: Operator Overloading — sorts timetable by weekday then startTime. */
    bool operator<(const TimetableEntry& other) const noexcept {
        if (day_ != other.day_) return weekdayOrder(day_) < weekdayOrder(other.day_);
        return startTime_ < other.startTime_;
    }

    nlohmann::json toJson(std::optional<bool> cancelled = std::nullopt) const {
        nlohmann::json j = {
            {"id", id_},
            {"day", toString(day_)},
            {"startTime", startTime_},
            {"endTime", endTime_},
            {"spaceId", spaceId_},
            {"className", className_},
            {"subject", subject_},
            {"facultyId", facultyId_}
        };
        if (cancelled.has_value()) {
            j["cancelled"] = *cancelled;
        }
        return j;
    }

private:
    std::string id_;
    Weekday day_ = Weekday::MON;
    std::string startTime_;
    std::string endTime_;
    std::string spaceId_;
    std::string className_;
    std::string subject_;
    std::string facultyId_;

    friend void to_json(nlohmann::json& j, const TimetableEntry& e) {
        j = e.toJson();
    }
    friend void from_json(const nlohmann::json& j, TimetableEntry& e) {
        e.id_ = j.at("id").get<std::string>();
        e.day_ = parseWeekday(j.at("day").get<std::string>());
        e.startTime_ = j.at("startTime").get<std::string>();
        e.endTime_ = j.at("endTime").get<std::string>();
        e.spaceId_ = j.at("spaceId").get<std::string>();
        e.className_ = j.at("className").get<std::string>();
        e.subject_ = j.at("subject").get<std::string>();
        e.facultyId_ = j.at("facultyId").get<std::string>();
    }
};

/** Represents a single-date cancellation of a weekly TimetableEntry. */
class LectureCancellation {
public:
    LectureCancellation() = default;
    LectureCancellation(std::string id, std::string entryId, std::string date)
        : id_(std::move(id)), entryId_(std::move(entryId)), date_(std::move(date)) {}

    const std::string& id() const noexcept { return id_; }
    const std::string& entryId() const noexcept { return entryId_; }
    const std::string& date() const noexcept { return date_; }

private:
    std::string id_;
    std::string entryId_;
    std::string date_;

    friend void to_json(nlohmann::json& j, const LectureCancellation& c) {
        j = {{"id", c.id_}, {"entryId", c.entryId_}, {"date", c.date_}};
    }
    friend void from_json(const nlohmann::json& j, LectureCancellation& c) {
        c.id_ = j.at("id").get<std::string>();
        c.entryId_ = j.at("entryId").get<std::string>();
        c.date_ = j.at("date").get<std::string>();
    }
};

} // namespace ledger::models
