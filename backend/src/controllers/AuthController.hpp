#pragma once

#include "BaseController.hpp"
#include <algorithm>
#include <cctype>

namespace ledger::controllers {

/**
 * OOP Concept: Inheritance & Polymorphism
 * Handles authentication endpoints: POST /api/auth/login and GET /api/auth/me.
 */
class AuthController : public BaseController {
public:
    using BaseController::BaseController;

    void registerRoutes(httplib::Server& server) override {
        server.Post("/api/auth/login", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto body = parseJsonBody(req);
                std::string username = trim(body.value("username", ""));
                std::transform(username.begin(), username.end(), username.begin(),
                               [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                std::string password = body.value("password", "");

                std::shared_ptr<models::User> matched;
                for (const auto& u : domain_->users().findAll()) {
                    if (u->username() == username && utils::crypto::verifyPassword(password, u->passwordHash())) {
                        matched = u;
                        break;
                    }
                }
                if (!matched) {
                    throw utils::UnauthorizedException("That username and password do not match an account.");
                }
                if (!matched->approved()) {
                    throw utils::ForbiddenException("Your account is waiting for admin approval. Ask an admin to approve it first.");
                }

                std::string token = utils::crypto::issueToken(matched->id(), config_.tokenSecret());
                views::JsonView::sendOk(res, {
                    {"token", token},
                    {"user", matched->toPublicJson()}
                });
            });
        });

        server.Post("/api/auth/register", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto body = parseJsonBody(req);
                std::string username = trim(body.value("username", ""));
                std::transform(username.begin(), username.end(), username.begin(),
                               [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                std::string password = body.value("password", "");
                std::string name = trim(body.value("name", ""));
                std::string department = trim(body.value("department", ""));

                if (username.size() < 3 || username.size() > 30) {
                    throw utils::ValidationException("Username must be 3 to 30 characters.", "username");
                }
                if (password.size() < 4) {
                    throw utils::ValidationException("Password must be at least 4 characters.", "password");
                }
                if (name.size() < 2) {
                    throw utils::ValidationException("Enter your full name.", "name");
                }
                if (department.empty()) {
                    throw utils::ValidationException("Choose or enter a department.", "department");
                }

                for (const auto& existing : domain_->users().findAll()) {
                    if (existing->username() == username) {
                        throw utils::ValidationException("That username is already taken.", "username");
                    }
                }

                models::Role role = models::parseRole(body.value("role", "STUDENT"));
                auto clubIds = body.value("clubIds", std::vector<std::string>{});
                auto mentorOfClubIds = body.value("mentorOfClubIds", std::vector<std::string>{});
                bool autoApproved = (role == models::Role::STUDENT);

                auto created = models::User::create(
                    role,
                    utils::IdGenerator::nextId("u"),
                    username,
                    utils::crypto::hashPassword(password),
                    name,
                    department,
                    std::move(clubIds),
                    std::move(mentorOfClubIds),
                    autoApproved);
                domain_->users().save(created);

                if (autoApproved) {
                    std::string token = utils::crypto::issueToken(created->id(), config_.tokenSecret());
                    views::JsonView::sendOk(res, {
                        {"token", token},
                        {"user", created->toPublicJson()},
                        {"pendingApproval", false}
                    }, 201);
                } else {
                    std::vector<std::string> adminIds;
                    for (const auto& u : domain_->users().findAll()) {
                        if (u->role() == models::Role::ADMIN) adminIds.push_back(u->id());
                    }
                    domain_->notify(adminIds, "SIGN_REQUEST",
                                    created->name() + " (" + models::toString(role) + ") requested account approval.");
                    views::JsonView::sendOk(res, {
                        {"user", created->toPublicJson()},
                        {"pendingApproval", true}
                    }, 201);
                }
            });
        });

        server.Get("/api/auth/me", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto user = requireUser(req);
                views::JsonView::sendOk(res, user->toPublicJson());
            });
        });
    }
};

} // namespace ledger::controllers
