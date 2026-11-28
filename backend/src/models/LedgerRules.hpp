#pragma once

#include "Booking.hpp"
#include "Club.hpp"
#include "EventRegistration.hpp"
#include "HistoryEntry.hpp"
#include "IRepository.hpp"
#include "Item.hpp"
#include "Letter.hpp"
#include "Notification.hpp"
#include "Space.hpp"
#include "TimetableEntry.hpp"
#include "User.hpp"
#include "../utils/datetime.hpp"
#include "../utils/exceptions.hpp"
#include "../utils/id_generator.hpp"
#include <algorithm>
#include <memory>
#include <set>
#include <string>
#include <vector>

namespace ledger::models {

struct SpaceAvailability {
    std::string spaceId;
    AvailabilityStatus status = AvailabilityStatus::FREE;
    std::string reason;
    std::string freeUntil;
    std::string bookingId;

    nlohmann::json toJson() const {
        nlohmann::json j = {
            {"spaceId", spaceId},
            {"status", toString(status)}
        };
        if (!reason.empty()) j["reason"] = reason;
        if (!freeUntil.empty()) j["freeUntil"] = freeUntil;
        if (!bookingId.empty()) j["bookingId"] = bookingId;
        return j;
    }
};

struct ItemAvailability {
    std::string itemId;
    int available = 0;

    nlohmann::json toJson() const {
        return {{"itemId", itemId}, {"available", available}};
    }
};

/**
 * OOP Concept: Encapsulation & Composition
 * Aggregates all repositories (via IRepository<T> interfaces) and implements
 * domain-level rules (clash detection, availability, letter composition, permissions).
 * Knows nothing about HTTP.
 */
class LedgerDomain {
public:
    LedgerDomain(std::shared_ptr<IRepository<std::shared_ptr<User>>> users,
                 std::shared_ptr<IRepository<Club>> clubs,
                 std::shared_ptr<IRepository<Space>> spaces,
                 std::shared_ptr<IRepository<Item>> items,
                 std::shared_ptr<IRepository<Booking>> bookings,
                 std::shared_ptr<IRepository<Letter>> letters,
                 std::shared_ptr<IRepository<TimetableEntry>> timetable,
                 std::shared_ptr<IRepository<LectureCancellation>> cancellations,
                 std::shared_ptr<IRepository<Notification>> notifications,
                 std::shared_ptr<IRepository<HistoryEntry>> history,
                 std::shared_ptr<IRepository<EventRegistration>> registrations)
        : users_(std::move(users)),
          clubs_(std::move(clubs)),
          spaces_(std::move(spaces)),
          items_(std::move(items)),
          bookings_(std::move(bookings)),
          letters_(std::move(letters)),
          timetable_(std::move(timetable)),
          cancellations_(std::move(cancellations)),
          notifications_(std::move(notifications)),
          history_(std::move(history)),
          registrations_(std::move(registrations)) {}

    IRepository<std::shared_ptr<User>>& users() { return *users_; }
    IRepository<Club>& clubs() { return *clubs_; }
    IRepository<Space>& spaces() { return *spaces_; }
    IRepository<Item>& items() { return *items_; }
    IRepository<Booking>& bookings() { return *bookings_; }
    IRepository<Letter>& letters() { return *letters_; }
    IRepository<TimetableEntry>& timetable() { return *timetable_; }
    IRepository<LectureCancellation>& cancellations() { return *cancellations_; }
    IRepository<Notification>& notifications() { return *notifications_; }
    IRepository<HistoryEntry>& history() { return *history_; }
    IRepository<EventRegistration>& registrations() { return *registrations_; }

    static void validateSlot(const std::string& date, const std::string& start, const std::string& end) {
        if (!utils::datetime::isDate(date)) {
            throw utils::ValidationException("Choose a date.", "date");
        }
        if (!utils::datetime::isTime(start)) {
            throw utils::ValidationException("Choose a start time.", "startTime");
        }
        if (!utils::datetime::isTime(end)) {
            throw utils::ValidationException("Choose an end time.", "endTime");
        }
        if (end <= start) {
            throw utils::ValidationException("The end time must be after the start time.", "endTime");
        }
        if (start < utils::datetime::DAY_START || end > utils::datetime::DAY_END) {
            throw utils::ValidationException(
                std::string("Bookings must be between ") + utils::datetime::DAY_START + " and " + utils::datetime::DAY_END + ".",
                "startTime");
        }
    }

    static void validateFuture(const std::string& date, const std::string& start) {
        std::string today = utils::datetime::todayIst();
        std::string nowT = utils::datetime::nowTimeIst();
        if (date < today || (date == today && start < nowT)) {
            throw utils::ValidationException("That time has already passed. Choose a later time.", "date");
        }
        if (utils::datetime::weekdayOf(date).empty()) {
            throw utils::ValidationException("The campus is closed on Sundays. Choose another day.", "date");
        }
    }

    bool canSeeLetter(const User& u, const Booking& b) const {
        if (u.role() == Role::ADMIN || b.requestedBy() == u.id()) return true;
        if (!b.clubId().empty()) {
            if (u.isMemberOf(b.clubId()) || u.canSignAsMentorFor(b.clubId())) return true;
            auto club = clubs_->findById(b.clubId());
            if (club && u.canSignAsHodFor(club->department())) return true;
        }
        return false;
    }

    bool isAwaiting(const User& u, const Booking& b) const {
        if (b.status() == BookingStatus::PENDING_MENTOR) {
            return u.canSignAsMentorFor(b.clubId());
        }
        if (b.status() == BookingStatus::PENDING_HOD) {
            auto club = clubs_->findById(b.clubId());
            return club && u.canSignAsHodFor(club->department());
        }
        return false;
    }

    std::vector<std::shared_ptr<User>> mentorsOf(const std::string& clubId) const {
        std::vector<std::shared_ptr<User>> out;
        for (const auto& u : users_->findAll()) {
            if (u->canSignAsMentorFor(clubId)) out.push_back(u);
        }
        return out;
    }

    std::vector<std::shared_ptr<User>> hodsOf(const std::string& clubId) const {
        auto club = clubs_->findById(clubId);
        if (!club) return {};
        std::vector<std::shared_ptr<User>> out;
        for (const auto& u : users_->findAll()) {
            if (u->canSignAsHodFor(club->department())) out.push_back(u);
        }
        return out;
    }

    bool isLectureCancelled(const std::string& entryId, const std::string& date) const {
        for (const auto& c : cancellations_->findAll()) {
            if (c.entryId() == entryId && c.date() == date) return true;
        }
        return false;
    }

    SpaceAvailability availabilityOf(const std::string& spaceId,
                                     const std::string& date,
                                     const std::string& start,
                                     const std::string& end) const {
        struct Blocker {
            std::string start;
            std::string end;
            AvailabilityStatus status;
            std::string reason;
            std::string bookingId;
        };

        std::vector<Blocker> blockers;
        std::string dayStr = utils::datetime::weekdayOf(date);
        if (!dayStr.empty()) {
            Weekday wd = parseWeekday(dayStr);
            auto allCancellations = cancellations_->findAll();
            for (const auto& e : timetable_->findAll()) {
                if (e.day() != wd || e.spaceId() != spaceId) continue;
                bool cancelled = std::any_of(allCancellations.begin(), allCancellations.end(), [&](const LectureCancellation& c) {
                    return c.entryId() == e.id() && c.date() == date;
                });
                if (cancelled) continue;
                blockers.push_back({e.startTime(), e.endTime(), AvailabilityStatus::OCCUPIED,
                                    "Lecture: " + e.className() + ", " + e.subject(), ""});
            }
        }

        for (const auto& b : bookings_->findAll()) {
            if (b.spaceId() != spaceId || b.date() != date || !b.isActive()) continue;
            bool held = b.isHeld();
            std::string what = (b.type() == BookingType::EXTRA_LECTURE)
                ? ("Extra lecture: " + b.className() + ", " + b.subject())
                : ((held ? "Held: " : "Booked: ") + b.title());
            blockers.push_back({
                b.startTime(),
                b.endTime(),
                held ? AvailabilityStatus::HELD : AvailabilityStatus::OCCUPIED,
                held ? (what + ", waiting for signatures") : what,
                b.id()
            });
        }

        std::sort(blockers.begin(), blockers.end(), [](const Blocker& a, const Blocker& b) {
            return a.start < b.start;
        });

        const Blocker* hit = nullptr;
        for (const auto& bl : blockers) {
            if (utils::datetime::overlaps(start, end, bl.start, bl.end)) {
                if (bl.status == AvailabilityStatus::OCCUPIED) {
                    hit = &bl;
                    break;
                }
                if (!hit) hit = &bl;
            }
        }

        if (hit) {
            return {spaceId, hit->status, hit->reason, "", hit->bookingId};
        }

        std::string freeUntil = utils::datetime::DAY_END;
        for (const auto& bl : blockers) {
            if (bl.start >= end) {
                freeUntil = bl.start;
                break;
            }
        }
        return {spaceId, AvailabilityStatus::FREE, "", freeUntil, ""};
    }

    void assertSlotFree(const std::string& spaceId,
                        const std::string& date,
                        const std::string& start,
                        const std::string& end) const {
        auto avail = availabilityOf(spaceId, date, start, end);
        if (avail.status != AvailabilityStatus::FREE) {
            auto sp = spaces_->findById(spaceId);
            std::string spName = sp ? sp->name() : "This space";
            throw utils::BookingConflictException(
                spName + " was just taken for part of that time (" + avail.reason + "). Choose another time or space.");
        }
    }

    int itemsFree(const std::string& itemId,
                  const std::string& date,
                  const std::string& start,
                  const std::string& end) const {
        auto item = items_->findById(itemId);
        if (!item) return 0;
        int used = 0;
        for (const auto& b : bookings_->findAll()) {
            if (b.date() != date || !b.isActive()) continue;
            if (!utils::datetime::overlaps(start, end, b.startTime(), b.endTime())) continue;
            for (const auto& req : b.items()) {
                if (req.itemId == itemId) used += req.quantity;
            }
        }
        return std::max(0, item->totalQuantity() - used);
    }

    void notify(const std::vector<std::string>& userIds,
                const std::string& type,
                const std::string& message,
                const std::string& bookingId = "",
                const std::string& letterId = "") {
        std::set<std::string> uniqueIds(userIds.begin(), userIds.end());
        std::string now = utils::datetime::nowIsoUtc();
        for (const auto& uid : uniqueIds) {
            if (uid.empty()) continue;
            notifications_->save(Notification(
                utils::IdGenerator::nextId("n"), uid, type, message, letterId, bookingId, false, now));
        }
    }

    void recordHistory(const User& actor,
                       const std::string& action,
                       const std::string& summary,
                       const std::string& bookingId = "",
                       const std::string& letterId = "") {
        history_->save(HistoryEntry(
            utils::IdGenerator::nextId("h"),
            action,
            actor.id(),
            actor.name(),
            bookingId,
            letterId,
            summary,
            utils::datetime::nowIsoUtc()));
    }

    static std::string composeLetterBody(const Booking& booking,
                                         const Club& club,
                                         const Space& space,
                                         const User& requester,
                                         const std::vector<Item>& allItems,
                                         const std::string& purpose) {
        auto spaceWord = [](SpaceType t) -> std::string {
            switch (t) {
                case SpaceType::CLASSROOM: return "classroom";
                case SpaceType::HALL: return "hall";
                case SpaceType::OPEN_AREA: return "open area";
            }
            return "space";
        };

        std::vector<std::string> itemParts;
        for (const auto& req : booking.items()) {
            if (req.quantity <= 0) continue;
            std::string name = "item";
            for (const auto& it : allItems) {
                if (it.id() == req.itemId) {
                    name = it.name();
                    std::transform(name.begin(), name.end(), name.begin(),
                                   [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                    break;
                }
            }
            if (req.quantity > 1 && !name.empty() && name.back() != 's') {
                name += 's';
            }
            itemParts.push_back(std::to_string(req.quantity) + " " + name);
        }

        std::string itemsSentence = "We do not need any extra items.";
        if (!itemParts.empty()) {
            std::string joined;
            if (itemParts.size() == 1) {
                joined = itemParts[0];
            } else {
                for (size_t i = 0; i + 1 < itemParts.size(); ++i) {
                    if (i > 0) joined += ", ";
                    joined += itemParts[i];
                }
                joined += " and " + itemParts.back();
            }
            itemsSentence = "We also request " + joined + ".";
        }

        std::string trimmedPurpose = purpose;
        while (!trimmedPurpose.empty() && trimmedPurpose.back() == '.') {
            trimmedPurpose.pop_back();
        }

        std::string feeSentence = booking.isPaid()
            ? ("This is a paid event with a ticket price of Rs. " + std::to_string(booking.ticketPrice()) + " per student.")
            : "This is an unpaid event (free entry for students).";

        return "Respected Sir or Madam,\n\n" +
               club.name() + " requests permission to use " + space.name() + " (" +
               spaceWord(space.type()) + ", " + space.building() + ") for \"" + booking.title() +
               "\" on " + utils::datetime::formatLongDate(booking.date()) + ", from " +
               booking.startTime() + " to " + booking.endTime() + ".\n\n" +
               "The event is " + trimmedPurpose + ".\n\n" +
               feeSentence + "\n\n" +
               itemsSentence + "\n\n" +
               "The club will leave the space clean and as it was found, and will follow the college rules for events.\n\n" +
               "Submitted by " + requester.name() + ", on behalf of " + club.name() + ".";
    }

private:
    std::shared_ptr<IRepository<std::shared_ptr<User>>> users_;
    std::shared_ptr<IRepository<Club>> clubs_;
    std::shared_ptr<IRepository<Space>> spaces_;
    std::shared_ptr<IRepository<Item>> items_;
    std::shared_ptr<IRepository<Booking>> bookings_;
    std::shared_ptr<IRepository<Letter>> letters_;
    std::shared_ptr<IRepository<TimetableEntry>> timetable_;
    std::shared_ptr<IRepository<LectureCancellation>> cancellations_;
    std::shared_ptr<IRepository<Notification>> notifications_;
    std::shared_ptr<IRepository<HistoryEntry>> history_;
    std::shared_ptr<IRepository<EventRegistration>> registrations_;
};

} // namespace ledger::models
