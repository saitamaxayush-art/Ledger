#pragma once

#include "BaseController.hpp"
#include <algorithm>

namespace ledger::controllers {

/**
 * OOP Concept: Inheritance & Polymorphism
 * Handles listing, querying, creating (event / extra-lecture), and cancelling bookings.
 */
class BookingController : public BaseController {
public:
    using BaseController::BaseController;

    void registerRoutes(httplib::Server& server) override {
        server.Get("/api/bookings", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                std::string date = req.get_param_value("date");
                std::string clubId = req.get_param_value("clubId");
                std::string mine = req.get_param_value("mine");
                std::string typeParam = req.get_param_value("type");
                std::string statusParam = req.get_param_value("status");
                std::string awaiting = req.get_param_value("awaiting");

                std::optional<models::BookingType> filterType;
                if (!typeParam.empty()) filterType = models::parseBookingType(typeParam);
                std::optional<models::BookingStatus> filterStatus;
                if (!statusParam.empty()) filterStatus = models::parseBookingStatus(statusParam);

                std::vector<models::Booking> out;
                for (const auto& b : domain_->bookings().findAll()) {
                    if (!date.empty() && b.date() != date) continue;
                    if (!clubId.empty() && b.clubId() != clubId) continue;
                    if (mine == "true" && b.requestedBy() != u->id()) continue;
                    if (filterType && b.type() != *filterType) continue;
                    if (filterStatus && b.status() != *filterStatus) continue;
                    if (awaiting == "me" && !domain_->isAwaiting(*u, b)) continue;
                    out.push_back(b);
                }
                std::sort(out.begin(), out.end());
                views::JsonView::sendOk(res, nlohmann::json(out));
            });
        });

        server.Post("/api/bookings/event", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                auto body = parseJsonBody(req);

                if (u->role() != models::Role::CLUB_MEMBER) {
                    throw utils::ForbiddenException("Only club members can request a space for an event.");
                }
                std::string clubId = body.value("clubId", "");
                auto club = domain_->clubs().findById(clubId);
                if (!club) {
                    throw utils::ValidationException("Choose your club.", "clubId");
                }
                if (!u->canRequestEventFor(club->id())) {
                    throw utils::ForbiddenException("You are not a member of " + club->name() + ".");
                }

                std::string title = trim(body.value("title", ""));
                if (title.size() < 3 || title.size() > 80) {
                    throw utils::ValidationException("The event name must be 3 to 80 characters.", "title");
                }
                std::string purpose = trim(body.value("purpose", ""));
                if (purpose.size() < 10 || purpose.size() > 400) {
                    throw utils::ValidationException("Describe the event in 10 to 400 characters.", "purpose");
                }

                std::string spaceId = body.value("spaceId", "");
                auto space = domain_->spaces().findById(spaceId);
                if (!space) {
                    throw utils::ValidationException("Choose a space.", "spaceId");
                }

                bool isPaid = body.value("isPaid", false);
                int ticketPrice = 0;
                if (isPaid) {
                    if (!body.contains("ticketPrice") || !body["ticketPrice"].is_number_integer()) {
                        throw utils::ValidationException("Enter a whole-number ticket price in Rs.", "ticketPrice");
                    }
                    ticketPrice = body["ticketPrice"].get<int>();
                    if (ticketPrice <= 0) {
                        throw utils::ValidationException("Ticket price must be above 0 for a paid event.", "ticketPrice");
                    }
                }

                std::string date = body.value("date", "");
                std::string startTime = body.value("startTime", "");
                std::string endTime = body.value("endTime", "");
                models::LedgerDomain::validateSlot(date, startTime, endTime);
                models::LedgerDomain::validateFuture(date, startTime);

                auto mentors = domain_->mentorsOf(club->id());
                if (mentors.empty()) {
                    throw utils::ValidationException(club->name() + " has no mentor yet. Ask an admin to add one.", "clubId");
                }

                std::vector<models::ItemRequest> requestedItems;
                if (body.contains("items") && body["items"].is_array()) {
                    for (const auto& itemJson : body["items"]) {
                        std::string itemId = itemJson.value("itemId", "");
                        if (!itemJson.contains("quantity") || !itemJson["quantity"].is_number_integer()) {
                            throw utils::ValidationException("Item quantity must be a whole number.", "items");
                        }
                        int qty = itemJson["quantity"].get<int>();
                        if (qty <= 0) continue;
                        auto item = domain_->items().findById(itemId);
                        if (!item) {
                            throw utils::ValidationException("One of the items does not exist.", "items");
                        }
                        int free = domain_->itemsFree(item->id(), date, startTime, endTime);
                        if (qty > free) {
                            std::string itemName = item->name();
                            std::transform(itemName.begin(), itemName.end(), itemName.begin(),
                                           [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                            throw utils::ItemUnavailableException(
                                "Only " + std::to_string(free) + " of " + itemName +
                                (free == 1 ? " is" : " are") + " free at that time. Lower the number and try again.");
                        }
                        requestedItems.push_back({itemId, qty});
                    }
                }

                domain_->assertSlotFree(space->id(), date, startTime, endTime);

                std::string bookingId = utils::IdGenerator::nextId("b");
                std::string letterId = utils::IdGenerator::nextId("l");
                models::Booking booking(
                    bookingId,
                    models::BookingType::EVENT,
                    models::BookingStatus::PENDING_MENTOR,
                    space->id(),
                    date,
                    startTime,
                    endTime,
                    title,
                    u->id(),
                    utils::datetime::nowIsoUtc());
                booking.setClubId(club->id());
                booking.setItems(requestedItems);
                booking.setLetterId(letterId);
                booking.setPaid(isPaid, ticketPrice);

                std::string letterBody = models::LedgerDomain::composeLetterBody(
                    booking, *club, *space, *u, domain_->items().findAll(), purpose);
                std::string docHash = utils::crypto::sha256Hex(letterBody);

                std::vector<models::LetterRecipient> recipients;
                std::vector<std::string> mentorIds;
                for (const auto& m : mentors) {
                    recipients.push_back({m->id(), m->name(), "MENTOR"});
                    mentorIds.push_back(m->id());
                }

                models::Letter letter(letterId, bookingId, letterBody, std::move(recipients), {}, docHash);

                domain_->bookings().save(booking);
                domain_->letters().save(letter);
                domain_->notify(mentorIds, "SIGN_REQUEST",
                                club->name() + " asks you to sign the letter for " + title + ".",
                                bookingId, letterId);
                domain_->recordHistory(*u, "REQUESTED",
                                       "Requested " + space->name() + " for " + title,
                                       bookingId, letterId);

                views::JsonView::sendOk(res, {
                    {"booking", booking},
                    {"letter", letter}
                }, 201);
            });
        });

        server.Post("/api/bookings/extra-lecture", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                if (!u->canBookExtraLecture()) {
                    throw utils::ForbiddenException("Only faculty can book an extra lecture.");
                }
                auto body = parseJsonBody(req);
                std::string className = trim(body.value("className", ""));
                std::string subject = trim(body.value("subject", ""));
                if (className.empty()) {
                    throw utils::ValidationException("Say which class the lecture is for.", "className");
                }
                if (subject.empty()) {
                    throw utils::ValidationException("Say which subject the lecture is for.", "subject");
                }

                std::string spaceId = body.value("spaceId", "");
                auto space = domain_->spaces().findById(spaceId);
                if (!space) {
                    throw utils::ValidationException("Choose a classroom.", "spaceId");
                }
                if (space->type() != models::SpaceType::CLASSROOM) {
                    throw utils::ValidationException("Extra lectures can only be booked in classrooms.", "spaceId");
                }

                std::string date = body.value("date", "");
                std::string startTime = body.value("startTime", "");
                std::string endTime = body.value("endTime", "");
                models::LedgerDomain::validateSlot(date, startTime, endTime);
                models::LedgerDomain::validateFuture(date, startTime);
                domain_->assertSlotFree(space->id(), date, startTime, endTime);

                std::string bookingId = utils::IdGenerator::nextId("b");
                models::Booking booking(
                    bookingId,
                    models::BookingType::EXTRA_LECTURE,
                    models::BookingStatus::APPROVED,
                    space->id(),
                    date,
                    startTime,
                    endTime,
                    "Extra lecture: " + subject,
                    u->id(),
                    utils::datetime::nowIsoUtc());
                booking.setClassName(className);
                booking.setSubject(subject);

                domain_->bookings().save(booking);
                domain_->recordHistory(*u, "BOOKED",
                                       "Booked " + space->name() + " for an extra lecture",
                                       bookingId);

                views::JsonView::sendOk(res, nlohmann::json(booking), 201);
            });
        });

        server.Post("/api/bookings/:id/cancel", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                std::string id = req.path_params.at("id");
                auto bookingOpt = domain_->bookings().findById(id);
                if (!bookingOpt) {
                    throw utils::NotFoundException("That booking does not exist.");
                }
                models::Booking booking = *bookingOpt;

                if (booking.requestedBy() != u->id() && !u->canManageResources()) {
                    throw utils::ForbiddenException("Only the person who made this booking, or an admin, can cancel it.");
                }
                if (!booking.isActive()) {
                    std::string stateWord = (booking.status() == models::BookingStatus::REJECTED) ? "rejected" : "cancelled";
                    throw utils::InvalidStateException("This booking is already " + stateWord + ".");
                }
                if (booking.date() < utils::datetime::todayIst()) {
                    throw utils::InvalidStateException("This booking has already happened.");
                }

                booking.setStatus(models::BookingStatus::CANCELLED);
                domain_->bookings().save(booking);

                auto sp = domain_->spaces().findById(booking.spaceId());
                std::string spName = sp ? sp->name() : "the space";

                std::vector<std::string> recipients;
                if (!booking.letterId().empty()) {
                    auto letterOpt = domain_->letters().findById(booking.letterId());
                    if (letterOpt) {
                        for (const auto& r : letterOpt->recipients()) {
                            if (r.userId != u->id()) recipients.push_back(r.userId);
                        }
                    }
                }
                if (booking.requestedBy() != u->id()) {
                    recipients.push_back(booking.requestedBy());
                }

                domain_->notify(recipients, "CANCELLED",
                                booking.title() + " on " + booking.date() + " was cancelled. " + spName + " is free again.",
                                booking.id(), booking.letterId());
                domain_->recordHistory(*u, "CANCELLED", "Cancelled " + booking.title(), booking.id(), booking.letterId());

                views::JsonView::sendOk(res, nlohmann::json(booking));
            });
        });

        server.Get("/api/bookings/:id", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireUser(req);
                std::string id = req.path_params.at("id");
                auto booking = domain_->bookings().findById(id);
                if (!booking) {
                    throw utils::NotFoundException("That booking does not exist.");
                }
                views::JsonView::sendOk(res, nlohmann::json(*booking));
            });
        });
    }
};

} // namespace ledger::controllers
