#pragma once

#include "../utils/exceptions.hpp"
#include <string>

namespace ledger::models {

enum class Role { STUDENT, CLUB_MEMBER, FACULTY, HOD, ADMIN };
enum class SpaceType { CLASSROOM, HALL, OPEN_AREA };
enum class BookingType { EVENT, EXTRA_LECTURE };
enum class BookingStatus { PENDING_MENTOR, PENDING_HOD, APPROVED, REJECTED, CANCELLED };
enum class AvailabilityStatus { FREE, HELD, OCCUPIED };
enum class Weekday { MON, TUE, WED, THU, FRI, SAT };

inline std::string toString(Role r) {
    switch (r) {
        case Role::STUDENT: return "STUDENT";
        case Role::CLUB_MEMBER: return "CLUB_MEMBER";
        case Role::FACULTY: return "FACULTY";
        case Role::HOD: return "HOD";
        case Role::ADMIN: return "ADMIN";
    }
    return "STUDENT";
}

inline Role parseRole(const std::string& s) {
    if (s == "STUDENT") return Role::STUDENT;
    if (s == "CLUB_MEMBER") return Role::CLUB_MEMBER;
    if (s == "FACULTY") return Role::FACULTY;
    if (s == "HOD") return Role::HOD;
    if (s == "ADMIN") return Role::ADMIN;
    throw utils::ValidationException("Unknown role.", "role");
}

inline std::string toString(SpaceType t) {
    switch (t) {
        case SpaceType::CLASSROOM: return "CLASSROOM";
        case SpaceType::HALL: return "HALL";
        case SpaceType::OPEN_AREA: return "OPEN_AREA";
    }
    return "CLASSROOM";
}

inline SpaceType parseSpaceType(const std::string& s) {
    if (s == "CLASSROOM") return SpaceType::CLASSROOM;
    if (s == "HALL") return SpaceType::HALL;
    if (s == "OPEN_AREA") return SpaceType::OPEN_AREA;
    throw utils::ValidationException("Choose a space type.", "type");
}

inline std::string toString(BookingType t) {
    return t == BookingType::EVENT ? "EVENT" : "EXTRA_LECTURE";
}

inline BookingType parseBookingType(const std::string& s) {
    if (s == "EVENT") return BookingType::EVENT;
    if (s == "EXTRA_LECTURE") return BookingType::EXTRA_LECTURE;
    throw utils::ValidationException("Unknown booking type.", "type");
}

inline std::string toString(BookingStatus st) {
    switch (st) {
        case BookingStatus::PENDING_MENTOR: return "PENDING_MENTOR";
        case BookingStatus::PENDING_HOD: return "PENDING_HOD";
        case BookingStatus::APPROVED: return "APPROVED";
        case BookingStatus::REJECTED: return "REJECTED";
        case BookingStatus::CANCELLED: return "CANCELLED";
    }
    return "PENDING_MENTOR";
}

inline BookingStatus parseBookingStatus(const std::string& s) {
    if (s == "PENDING_MENTOR") return BookingStatus::PENDING_MENTOR;
    if (s == "PENDING_HOD") return BookingStatus::PENDING_HOD;
    if (s == "APPROVED") return BookingStatus::APPROVED;
    if (s == "REJECTED") return BookingStatus::REJECTED;
    if (s == "CANCELLED") return BookingStatus::CANCELLED;
    throw utils::ValidationException("Unknown booking status.", "status");
}

inline std::string toString(AvailabilityStatus st) {
    switch (st) {
        case AvailabilityStatus::FREE: return "FREE";
        case AvailabilityStatus::HELD: return "HELD";
        case AvailabilityStatus::OCCUPIED: return "OCCUPIED";
    }
    return "FREE";
}

inline std::string toString(Weekday w) {
    switch (w) {
        case Weekday::MON: return "MON";
        case Weekday::TUE: return "TUE";
        case Weekday::WED: return "WED";
        case Weekday::THU: return "THU";
        case Weekday::FRI: return "FRI";
        case Weekday::SAT: return "SAT";
    }
    return "MON";
}

inline Weekday parseWeekday(const std::string& s) {
    if (s == "MON") return Weekday::MON;
    if (s == "TUE") return Weekday::TUE;
    if (s == "WED") return Weekday::WED;
    if (s == "THU") return Weekday::THU;
    if (s == "FRI") return Weekday::FRI;
    if (s == "SAT") return Weekday::SAT;
    throw utils::ValidationException("Day must be one of MON, TUE, WED, THU, FRI, SAT.");
}

inline int weekdayOrder(Weekday w) {
    return static_cast<int>(w);
}

} // namespace ledger::models
