#pragma once

#include "BaseController.hpp"
#include <algorithm>
#include <cctype>

namespace ledger::controllers {

/**
 * OOP Concept: Inheritance & Polymorphism
 * Handles reading, signing, and rejecting permission letters (/api/letters/:id...).
 */
class LetterController : public BaseController {
public:
    using BaseController::BaseController;

    void registerRoutes(httplib::Server& server) override {
        server.Get("/api/letters/:id", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                auto [letter, booking] = loadAuthorizedLetter(req.path_params.at("id"), *u);
                views::JsonView::sendOk(res, nlohmann::json(letter));
            });
        });

        server.Post("/api/letters/:id/sign", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                auto [letter, booking] = loadAuthorizedLetter(req.path_params.at("id"), *u);
                auto body = parseJsonBody(req);

                if (booking.status() != models::BookingStatus::PENDING_MENTOR &&
                    booking.status() != models::BookingStatus::PENDING_HOD) {
                    std::string st = models::toString(booking.status());
                    std::transform(st.begin(), st.end(), st.begin(),
                                   [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                    throw utils::InvalidStateException("This letter is already " + st + ", so it cannot be signed.");
                }
                if (!domain_->isAwaiting(*u, booking)) {
                    throw utils::ForbiddenException("This letter is not waiting for your signature.");
                }

                std::string sigImg = body.value("signatureImage", "");
                const std::string pngPrefix = "data:image/png;base64,";
                if (sigImg.rfind(pngPrefix, 0) != 0 || sigImg.size() < 200) {
                    throw utils::ValidationException("Draw your signature before signing.", "signatureImage");
                }
                if (sigImg.size() > 400000) {
                    throw utils::ValidationException("The signature image is too large.", "signatureImage");
                }

                bool forwardToHod = body.value("forwardToHod", false);

                letter.addSignature({
                    u->id(),
                    u->name(),
                    u->role(),
                    utils::datetime::nowIsoUtc(),
                    sigImg
                });

                auto clubOpt = domain_->clubs().findById(booking.clubId());
                std::string clubName = clubOpt ? clubOpt->name() : "A club";
                auto spOpt = domain_->spaces().findById(booking.spaceId());
                std::string spaceName = spOpt ? spOpt->name() : "the space";

                if (booking.status() == models::BookingStatus::PENDING_MENTOR && forwardToHod) {
                    auto hods = domain_->hodsOf(booking.clubId());
                    if (hods.empty()) {
                        throw utils::ValidationException(
                            "No HOD is set up for this club's department. Sign without sending to the HOD.",
                            "forwardToHod");
                    }
                    booking.setStatus(models::BookingStatus::PENDING_HOD);
                    std::vector<std::string> hodIds;
                    for (const auto& h : hods) {
                        letter.addRecipient({h->id(), h->name(), "HOD"});
                        hodIds.push_back(h->id());
                    }
                    domain_->bookings().save(booking);
                    domain_->letters().save(letter);

                    domain_->notify(hodIds, "SIGN_REQUEST",
                                    u->name() + " signed " + booking.title() + " (" + clubName + ") and sent it to you.",
                                    booking.id(), letter.id());
                    domain_->notify({booking.requestedBy()}, "FORWARDED",
                                    u->name() + " signed " + booking.title() + " and sent it to the HOD.",
                                    booking.id(), letter.id());
                    domain_->recordHistory(*u, "FORWARDED",
                                           "Signed " + booking.title() + " and sent it to the HOD",
                                           booking.id(), letter.id());
                } else {
                    booking.setStatus(models::BookingStatus::APPROVED);
                    domain_->bookings().save(booking);
                    domain_->letters().save(letter);

                    std::vector<std::string> recipients = {booking.requestedBy()};
                    for (const auto& s : letter.signatures()) {
                        if (s.signerId != u->id()) recipients.push_back(s.signerId);
                    }
                    domain_->notify(recipients, "APPROVED",
                                    booking.title() + " is approved. " + spaceName + " is booked.",
                                    booking.id(), letter.id());
                    domain_->recordHistory(*u, "SIGNED",
                                           "Signed the letter for " + booking.title(),
                                           booking.id(), letter.id());
                    domain_->recordHistory(*u, "APPROVED",
                                           spaceName + " booked for " + booking.title(),
                                           booking.id(), letter.id());
                }

                views::JsonView::sendOk(res, nlohmann::json(letter));
            });
        });

        server.Post("/api/letters/:id/reject", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto u = requireUser(req);
                auto [letter, booking] = loadAuthorizedLetter(req.path_params.at("id"), *u);
                auto body = parseJsonBody(req);

                if (booking.status() != models::BookingStatus::PENDING_MENTOR &&
                    booking.status() != models::BookingStatus::PENDING_HOD) {
                    std::string st = models::toString(booking.status());
                    std::transform(st.begin(), st.end(), st.begin(),
                                   [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                    throw utils::InvalidStateException("This letter is already " + st + ".");
                }
                if (!domain_->isAwaiting(*u, booking)) {
                    throw utils::ForbiddenException("This letter is not waiting for your decision.");
                }

                std::string reason = trim(body.value("reason", ""));
                if (reason.size() < 5) {
                    throw utils::ValidationException("Give a reason of at least 5 characters, so the club knows what to change.", "reason");
                }
                if (reason.size() > 400) {
                    throw utils::ValidationException("Keep the reason under 400 characters.", "reason");
                }

                booking.setStatus(models::BookingStatus::REJECTED);
                booking.setRejectionReason(reason);
                domain_->bookings().save(booking);

                std::vector<std::string> recipients = {booking.requestedBy()};
                for (const auto& s : letter.signatures()) {
                    recipients.push_back(s.signerId);
                }
                domain_->notify(recipients, "REJECTED",
                                u->name() + " rejected " + booking.title() + ".",
                                booking.id(), letter.id());
                domain_->recordHistory(*u, "REJECTED",
                                       "Rejected " + booking.title(),
                                       booking.id(), letter.id());

                views::JsonView::sendOk(res, nlohmann::json(letter));
            });
        });
    }

private:
    std::pair<models::Letter, models::Booking> loadAuthorizedLetter(const std::string& letterId,
                                                                    const models::User& u) const {
        auto letterOpt = domain_->letters().findById(letterId);
        if (!letterOpt) {
            throw utils::NotFoundException("That letter does not exist.");
        }
        auto bookingOpt = domain_->bookings().findById(letterOpt->bookingId());
        if (!bookingOpt) {
            throw utils::NotFoundException("That booking does not exist.");
        }
        if (!domain_->canSeeLetter(u, *bookingOpt)) {
            throw utils::ForbiddenException("This letter is only visible to the club, the people asked to sign it, and admins.");
        }
        return {*letterOpt, *bookingOpt};
    }
};

} // namespace ledger::controllers
