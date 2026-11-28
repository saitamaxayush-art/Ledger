#pragma once

#include "../models/LedgerRules.hpp"
#include "../utils/crypto.hpp"
#include "../utils/datetime.hpp"
#include <filesystem>
#include <string>

namespace ledger::utils {

/**
 * Seeds initial demo bookings/letters/notifications/history relative to today
 * if the runtime data directory has no bookings yet.
 * Static reference data (users, clubs, spaces, items, timetable) is copied from backend/seed/.
 */
inline void ensureDemoActivitySeeded(models::LedgerDomain& domain, const std::string& dataDir) {
    namespace fs = std::filesystem;
    if (fs::exists(fs::path(dataDir) / "bookings.json") && !domain.bookings().findAll().empty()) {
        return;
    }

    std::string t = datetime::todayIst();
    auto work = [&](int offset) {
        std::string d = datetime::addDays(t, offset);
        if (datetime::weekdayOf(d).empty()) d = datetime::addDays(d, 1);
        return d;
    };
    std::string earlier = datetime::addDays(t, -2);
    auto at = [](const std::string& date, const std::string& time) {
        return date + "T" + time + ":00.000Z";
    };

    models::Booking b1("b-1", models::BookingType::EVENT, models::BookingStatus::APPROVED,
                       "s-hall1", t, "14:00", "16:00", "Coding night kickoff", "u-member", at(earlier, "10:12"));
    b1.setClubId("club-coding");
    b1.setItems({{"i-mic", 2}, {"i-projector", 1}});
    b1.setLetterId("l-1");

    models::Booking b2("b-2", models::BookingType::EVENT, models::BookingStatus::PENDING_MENTOR,
                       "s-lawn", work(1), "16:00", "18:00", "Open mic evening", "u-member", at(datetime::addDays(t, -1), "17:40"));
    b2.setClubId("club-music");
    b2.setItems({{"i-speaker", 2}, {"i-mic", 3}, {"i-chairs", 60}});
    b2.setLetterId("l-2");

    models::Booking b3("b-3", models::BookingType::EVENT, models::BookingStatus::PENDING_HOD,
                       "s-hall2", work(2), "10:00", "13:00", "Robot build workshop", "u-member2", at(earlier, "15:05"));
    b3.setClubId("club-robotics");
    b3.setItems({{"i-table", 10}, {"i-extension", 8}});
    b3.setLetterId("l-3");

    models::Booking b4("b-4", models::BookingType::EVENT, models::BookingStatus::REJECTED,
                       "s-hall1", work(3), "09:00", "12:00", "Hackathon practice round", "u-member", at(earlier, "09:30"));
    b4.setClubId("club-coding");
    b4.setLetterId("l-4");
    b4.setRejectionReason("The hall is reserved for exam seating that morning. Please choose an afternoon.");

    models::Booking b5("b-5", models::BookingType::EXTRA_LECTURE, models::BookingStatus::APPROVED,
                       "s-b202", t, "11:00", "12:00", "Extra lecture: Data Structures", "u-faculty", at(earlier, "12:00"));
    b5.setClassName("SY Class A");
    b5.setSubject("Data Structures");

    models::Booking b6("b-6", models::BookingType::EVENT, models::BookingStatus::PENDING_MENTOR,
                       "s-a202", work(1), "10:00", "11:00", "Club elections", "u-member", at(t, "08:20"));
    b6.setClubId("club-coding");
    b6.setLetterId("l-6");

    domain.bookings().replaceAll({b1, b2, b3, b4, b5, b6});

    auto makeLetter = [&](const std::string& id, const models::Booking& b, const std::string& purpose,
                          std::vector<models::LetterRecipient> recs, std::vector<models::Signature> sigs) {
        auto club = domain.clubs().findById(b.clubId());
        auto space = domain.spaces().findById(b.spaceId());
        auto req = domain.users().findById(b.requestedBy());
        std::string body = (club && space && req)
            ? models::LedgerDomain::composeLetterBody(b, *club, *space, **req, domain.items().findAll(), purpose)
            : "";
        return models::Letter(id, b.id(), body, std::move(recs), std::move(sigs), crypto::sha256Hex(body));
    };

    models::LetterRecipient mentor{"u-mentor", "Demo Mentor", "MENTOR"};
    models::LetterRecipient mentor2{"u-mentor2", "Demo Mentor Two", "MENTOR"};
    models::LetterRecipient hod2{"u-hod2", "Demo HOD Two", "HOD"};

    // Minimal valid 1x1 transparent PNG data URL for pre-signed demo letters
    const std::string sampleSig =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    domain.letters().replaceAll({
        makeLetter("l-1", b1, "a welcome session for new members, with short talks and a plan for the semester",
                   {mentor}, {{"u-mentor", "Demo Mentor", models::Role::FACULTY, at(earlier, "13:02"), sampleSig}}),
        makeLetter("l-2", b2, "an evening of student music performances, open to all students", {mentor}, {}),
        makeLetter("l-3", b3, "a hands-on session where members build and test small robots in teams",
                   {mentor2, hod2}, {{"u-mentor2", "Demo Mentor Two", models::Role::FACULTY, at(datetime::addDays(t, -1), "11:45"), sampleSig}}),
        makeLetter("l-4", b4, "a timed practice round to prepare teams for the inter-college hackathon", {mentor}, {}),
        makeLetter("l-6", b6, "electing the club committee for this semester", {mentor}, {})
    });

    domain.notifications().replaceAll({
        {"n-1", "u-mentor", "SIGN_REQUEST", "Music Club (demo) asks you to sign the letter for Open mic evening.", "l-2", "b-2", false, at(datetime::addDays(t, -1), "17:40")},
        {"n-2", "u-mentor", "SIGN_REQUEST", "Coding Club (demo) asks you to sign the letter for Club elections.", "l-6", "b-6", false, at(t, "08:20")},
        {"n-3", "u-hod2", "SIGN_REQUEST", "Demo Mentor Two signed Robot build workshop and sent it to you.", "l-3", "b-3", false, at(datetime::addDays(t, -1), "11:45")},
        {"n-4", "u-member", "APPROVED", "Coding night kickoff is approved. Seminar Hall 1 is booked.", "l-1", "b-1", true, at(earlier, "13:02")},
        {"n-5", "u-member", "REJECTED", "Demo Mentor rejected Hackathon practice round.", "l-4", "b-4", false, at(earlier, "16:30")},
        {"n-6", "u-member2", "FORWARDED", "Demo Mentor Two signed Robot build workshop and sent it to the HOD.", "l-3", "b-3", false, at(datetime::addDays(t, -1), "11:45")}
    });

    domain.history().replaceAll({
        {"h-1", "REQUESTED", "u-member", "Demo Club Member", "b-1", "l-1", "Requested Seminar Hall 1 for Coding night kickoff", at(earlier, "10:12")},
        {"h-2", "SIGNED", "u-mentor", "Demo Mentor", "b-1", "l-1", "Signed the letter for Coding night kickoff", at(earlier, "13:02")},
        {"h-3", "APPROVED", "u-mentor", "Demo Mentor", "b-1", "l-1", "Seminar Hall 1 booked for Coding night kickoff", at(earlier, "13:02")},
        {"h-4", "REQUESTED", "u-member2", "Demo Club Member Two", "b-3", "l-3", "Requested Seminar Hall 2 for Robot build workshop", at(earlier, "15:05")},
        {"h-5", "FORWARDED", "u-mentor2", "Demo Mentor Two", "b-3", "l-3", "Signed Robot build workshop and sent it to the HOD", at(datetime::addDays(t, -1), "11:45")},
        {"h-6", "REQUESTED", "u-member", "Demo Club Member", "b-4", "l-4", "Requested Seminar Hall 1 for Hackathon practice round", at(earlier, "09:30")},
        {"h-7", "REJECTED", "u-mentor", "Demo Mentor", "b-4", "l-4", "Rejected Hackathon practice round", at(earlier, "16:30")},
        {"h-8", "BOOKED", "u-faculty", "Demo Faculty", "b-5", "", "Booked Classroom B202 for an extra lecture", at(earlier, "12:00")},
        {"h-9", "REQUESTED", "u-member", "Demo Club Member", "b-2", "l-2", "Requested Open Area (lawn) for Open mic evening", at(datetime::addDays(t, -1), "17:40")},
        {"h-10", "REQUESTED", "u-member", "Demo Club Member", "b-6", "l-6", "Requested Classroom A202 for Club elections", at(t, "08:20")}
    });
}

} // namespace ledger::utils
