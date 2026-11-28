#pragma once

#include "BaseController.hpp"
#include <algorithm>
#include <random>

namespace ledger::controllers {

/**
 * OOP Concept: Inheritance & Polymorphism
 * Handles the Student panel endpoints (upcoming events, ticket booking, unpaid cancel, paid refund request)
 * and Club Member refund handling endpoints.
 */
class EventRegistrationController : public BaseController {
public:
    using BaseController::BaseController;

    void registerRoutes(httplib::Server& server) override {
        server.Get("/api/events/upcoming", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                std::string today = utils::datetime::todayIst();
                auto regs = domain_->registrations().findAll();

                std::vector<models::Booking> upcoming;
                for (const auto& b : domain_->bookings().findAll()) {
                    if (b.type() == models::BookingType::EVENT &&
                        b.status() == models::BookingStatus::APPROVED &&
                        b.date() >= today) {
                        upcoming.push_back(b);
                    }
                }
                std::sort(upcoming.begin(), upcoming.end());

                nlohmann::json out = nlohmann::json::array();
                for (const auto& b : upcoming) {
                    auto sp = domain_->spaces().findById(b.spaceId());
                    auto club = domain_->clubs().findById(b.clubId());
                    int count = 0;
                    bool byMe = false;
                    std::string regId;
                    std::string regStatus;
                    std::string ticketCode;
                    for (const auto& r : regs) {
                        if (r.bookingId() == b.id() && r.status() != "REFUNDED") {
                            ++count;
                            if (r.userId() == u->id()) {
                                byMe = true;
                                regId = r.id();
                                regStatus = r.status();
                                ticketCode = r.ticketCode();
                            }
                        }
                    }
                    nlohmann::json item = {
                        {"bookingId", b.id()},
                        {"title", b.title()},
                        {"date", b.date()},
                        {"dayOfWeek", utils::datetime::fullDayNameOf(b.date())},
                        {"startTime", b.startTime()},
                        {"endTime", b.endTime()},
                        {"spaceId", b.spaceId()},
                        {"spaceName", sp ? sp->name() : "Campus space"},
                        {"building", sp ? sp->building() : ""},
                        {"clubId", b.clubId()},
                        {"clubName", club ? club->name() : "Campus club"},
                        {"capacity", sp ? sp->capacity() : 0},
                        {"isPaid", b.isPaid()},
                        {"ticketPrice", b.ticketPrice()},
                        {"registeredCount", count},
                        {"registeredByMe", byMe}
                    };
                    if (byMe) {
                        item["registrationId"] = regId;
                        item["registrationStatus"] = regStatus;
                        item["ticketCode"] = ticketCode;
                    }
                    out.push_back(std::move(item));
                }
                views::JsonView::sendOk(res, out);
            });
        });

        server.Post("/api/events/:id/register", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                if (u->role() != models::Role::STUDENT) {
                    throw utils::ForbiddenException("Only students can book seats for upcoming events.");
                }
                std::string bookingId = req.path_params.at("id");
                auto bOpt = domain_->bookings().findById(bookingId);
                if (!bOpt) {
                    throw utils::NotFoundException("That event does not exist.");
                }
                const models::Booking& b = *bOpt;
                if (b.type() != models::BookingType::EVENT || b.status() != models::BookingStatus::APPROVED) {
                    throw utils::InvalidStateException("Only approved events can be booked.");
                }
                if (b.date() < utils::datetime::todayIst()) {
                    throw utils::InvalidStateException("This event has already happened.");
                }

                auto regs = domain_->registrations().findAll();
                int count = 0;
                for (const auto& r : regs) {
                    if (r.bookingId() == bookingId && r.status() != "REFUNDED") {
                        if (r.userId() == u->id()) {
                            throw utils::InvalidStateException("You have already booked a seat for this event.");
                        }
                        ++count;
                    }
                }

                auto sp = domain_->spaces().findById(b.spaceId());
                if (sp && count >= sp->capacity()) {
                    throw utils::InvalidStateException("This event is full.");
                }

                std::string ticketCode = generateUniqueAlphaCode(regs);
                std::string regId = utils::IdGenerator::nextId("er");
                models::EventRegistration reg(
                    regId,
                    bookingId,
                    u->id(),
                    ticketCode,
                    "CONFIRMED",
                    utils::datetime::nowIsoUtc());
                domain_->registrations().save(reg);
                domain_->notify({u->id()}, "BOOKED",
                                "You booked a seat for " + b.title() + " on " + b.date() + " (Ticket: " + ticketCode + ").",
                                b.id(), b.letterId());
                domain_->recordHistory(*u, "BOOKED",
                                       "Booked a seat for " + b.title() + " (" + ticketCode + ")",
                                       b.id(), b.letterId());

                views::JsonView::sendOk(res, {
                    {"bookingId", bookingId},
                    {"registrationId", regId},
                    {"registrationStatus", "CONFIRMED"},
                    {"ticketCode", ticketCode},
                    {"registered", true},
                    {"registeredCount", count + 1}
                }, 201);
            });
        });

        server.Post("/api/events/:id/unregister", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                if (u->role() != models::Role::STUDENT) {
                    throw utils::ForbiddenException("Only students can cancel an event seat.");
                }
                std::string bookingId = req.path_params.at("id");
                auto bOpt = domain_->bookings().findById(bookingId);
                if (!bOpt) {
                    throw utils::NotFoundException("That event does not exist.");
                }
                if (bOpt->isPaid()) {
                    throw utils::InvalidStateException("Paid event tickets must be cancelled via a refund request to the club.");
                }

                std::string regId;
                int count = 0;
                for (const auto& r : domain_->registrations().findAll()) {
                    if (r.bookingId() == bookingId && r.status() != "REFUNDED") {
                        ++count;
                        if (r.userId() == u->id()) regId = r.id();
                    }
                }
                if (regId.empty()) {
                    throw utils::NotFoundException("You do not have a booking for this event.");
                }
                domain_->registrations().remove(regId);
                domain_->recordHistory(*u, "CANCELLED", "Cancelled seat booking for " + bOpt->title(), bookingId);

                views::JsonView::sendOk(res, {
                    {"bookingId", bookingId},
                    {"registered", false},
                    {"registeredCount", std::max(0, count - 1)}
                });
            });
        });

        server.Post("/api/events/:id/request-refund", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                if (u->role() != models::Role::STUDENT) {
                    throw utils::ForbiddenException("Only students can request a ticket refund.");
                }
                std::string bookingId = req.path_params.at("id");
                auto bOpt = domain_->bookings().findById(bookingId);
                if (!bOpt) {
                    throw utils::NotFoundException("That event does not exist.");
                }
                if (!bOpt->isPaid()) {
                    throw utils::InvalidStateException("Unpaid events can be cancelled directly without a refund.");
                }

                std::optional<models::EventRegistration> mine;
                for (const auto& r : domain_->registrations().findAll()) {
                    if (r.bookingId() == bookingId && r.userId() == u->id() && r.status() != "REFUNDED") {
                        mine = r;
                        break;
                    }
                }
                if (!mine) {
                    throw utils::NotFoundException("You do not have an active ticket for this event.");
                }
                if (mine->status() == "REFUND_REQUESTED") {
                    throw utils::InvalidStateException("Refund is already requested and waiting for the club.");
                }

                mine->setStatus("REFUND_REQUESTED");
                domain_->registrations().save(*mine);

                std::vector<std::string> clubMemberIds;
                for (const auto& member : domain_->users().findAll()) {
                    if (member->role() == models::Role::CLUB_MEMBER && member->isMemberOf(bOpt->clubId())) {
                        clubMemberIds.push_back(member->id());
                    }
                }
                domain_->notify(clubMemberIds, "CANCELLED",
                                u->name() + " requested a refund & cancellation for " + bOpt->title() +
                                " (Ticket: " + mine->ticketCode() + ").",
                                bOpt->id(), bOpt->letterId());
                domain_->recordHistory(*u, "CANCELLED",
                                       "Requested refund for " + bOpt->title() + " (" + mine->ticketCode() + ")",
                                       bOpt->id(), bOpt->letterId());

                views::JsonView::sendOk(res, {
                    {"bookingId", bookingId},
                    {"registrationId", mine->id()},
                    {"registrationStatus", "REFUND_REQUESTED"}
                });
            });
        });

        server.Get("/api/events/my-club-stats", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                if (u->role() != models::Role::CLUB_MEMBER) {
                    throw utils::ForbiddenException("Only club members can view club event attendance.");
                }
                auto regs = domain_->registrations().findAll();
                auto users = domain_->users().findAll();
                std::vector<models::Booking> clubEvents;
                for (const auto& b : domain_->bookings().findAll()) {
                    if (b.type() == models::BookingType::EVENT &&
                        b.status() == models::BookingStatus::APPROVED &&
                        u->isMemberOf(b.clubId())) {
                        clubEvents.push_back(b);
                    }
                }
                std::sort(clubEvents.begin(), clubEvents.end());

                nlohmann::json out = nlohmann::json::array();
                for (const auto& b : clubEvents) {
                    auto sp = domain_->spaces().findById(b.spaceId());
                    auto club = domain_->clubs().findById(b.clubId());
                    int bookedCount = 0;
                    int refundRequestedCount = 0;
                    int refundedCount = 0;
                    nlohmann::json attendees = nlohmann::json::array();

                    for (const auto& r : regs) {
                        if (r.bookingId() != b.id()) continue;
                        if (r.status() == "REFUNDED") {
                            ++refundedCount;
                            continue;
                        }
                        ++bookedCount;
                        if (r.status() == "REFUND_REQUESTED") ++refundRequestedCount;
                        std::string stuName = "Student";
                        for (const auto& usr : users) {
                            if (usr->id() == r.userId()) {
                                stuName = usr->name();
                                break;
                            }
                        }
                        attendees.push_back({
                            {"registrationId", r.id()},
                            {"studentName", stuName},
                            {"ticketCode", r.ticketCode()},
                            {"status", r.status()}
                        });
                    }

                    out.push_back({
                        {"bookingId", b.id()},
                        {"title", b.title()},
                        {"date", b.date()},
                        {"dayOfWeek", utils::datetime::fullDayNameOf(b.date())},
                        {"startTime", b.startTime()},
                        {"endTime", b.endTime()},
                        {"spaceName", sp ? sp->name() : "Campus space"},
                        {"clubName", club ? club->name() : "Club"},
                        {"isPaid", b.isPaid()},
                        {"ticketPrice", b.ticketPrice()},
                        {"capacity", sp ? sp->capacity() : 0},
                        {"bookedCount", bookedCount},
                        {"refundRequestedCount", refundRequestedCount},
                        {"refundedCount", refundedCount},
                        {"attendees", std::move(attendees)}
                    });
                }
                views::JsonView::sendOk(res, out);
            });
        });

        server.Get("/api/events/refund-requests", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                if (u->role() != models::Role::CLUB_MEMBER) {
                    throw utils::ForbiddenException("Only club members handle event refunds.");
                }
                nlohmann::json out = nlohmann::json::array();
                for (const auto& r : domain_->registrations().findAll()) {
                    if (r.status() != "REFUND_REQUESTED") continue;
                    auto bOpt = domain_->bookings().findById(r.bookingId());
                    if (!bOpt || !u->isMemberOf(bOpt->clubId())) continue;
                    auto stuOpt = domain_->users().findById(r.userId());
                    auto clubOpt = domain_->clubs().findById(bOpt->clubId());
                    out.push_back({
                        {"registrationId", r.id()},
                        {"bookingId", bOpt->id()},
                        {"eventTitle", bOpt->title()},
                        {"eventDate", bOpt->date()},
                        {"clubName", clubOpt ? clubOpt->name() : "Club"},
                        {"ticketCode", r.ticketCode()},
                        {"ticketPrice", bOpt->ticketPrice()},
                        {"studentId", r.userId()},
                        {"studentName", stuOpt ? (*stuOpt)->name() : "Student"},
                        {"createdAt", r.createdAt()}
                    });
                }
                views::JsonView::sendOk(res, out);
            });
        });

        server.Post("/api/events/registrations/:id/refund", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                if (u->role() != models::Role::CLUB_MEMBER) {
                    throw utils::ForbiddenException("Only club members can process event refunds.");
                }
                std::string regId = req.path_params.at("id");
                auto rOpt = domain_->registrations().findById(regId);
                if (!rOpt) {
                    throw utils::NotFoundException("That ticket registration does not exist.");
                }
                auto bOpt = domain_->bookings().findById(rOpt->bookingId());
                if (!bOpt || !u->isMemberOf(bOpt->clubId())) {
                    throw utils::ForbiddenException("You can only process refunds for your own club's events.");
                }
                if (rOpt->status() != "REFUND_REQUESTED") {
                    throw utils::InvalidStateException("This ticket is not waiting for a refund.");
                }

                models::EventRegistration updated = *rOpt;
                updated.setStatus("REFUNDED");
                domain_->registrations().save(updated);

                domain_->notify({updated.userId()}, "CANCELLED",
                                "Your refund of Rs. " + std::to_string(bOpt->ticketPrice()) + " for " +
                                bOpt->title() + " was processed and your ticket (" + updated.ticketCode() + ") is cancelled.",
                                bOpt->id(), bOpt->letterId());
                domain_->recordHistory(*u, "CANCELLED",
                                       "Refunded & cancelled ticket " + updated.ticketCode() + " for " + bOpt->title(),
                                       bOpt->id(), bOpt->letterId());

                views::JsonView::sendOk(res, {
                    {"registrationId", updated.id()},
                    {"status", "REFUNDED"}
                });
            });
        });
    }

private:
    static std::string generateUniqueAlphaCode(const std::vector<models::EventRegistration>& existing) {
        static constexpr char ALPHABET[] = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        static thread_local std::mt19937 rng(std::random_device{}());
        std::uniform_int_distribution<size_t> dist(0, sizeof(ALPHABET) - 2);

        for (int attempt = 0; attempt < 20; ++attempt) {
            std::string code = "LDG-";
            for (int i = 0; i < 4; ++i) code += ALPHABET[dist(rng)];
            code += '-';
            for (int i = 0; i < 4; ++i) code += ALPHABET[dist(rng)];
            bool clash = std::any_of(existing.begin(), existing.end(), [&](const models::EventRegistration& r) {
                return r.ticketCode() == code;
            });
            if (!clash) return code;
        }
        return "LDG-" + utils::IdGenerator::randomHex(4);
    }
};

} // namespace ledger::controllers
