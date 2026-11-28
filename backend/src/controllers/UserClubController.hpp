#pragma once

#include "BaseController.hpp"
#include <algorithm>
#include <cctype>

namespace ledger::controllers {

/**
 * OOP Concept: Inheritance & Polymorphism
 * Handles GET /api/users, GET /api/clubs, and optional admin-only POST /api/users.
 */
class UserClubController : public BaseController {
public:
    using BaseController::BaseController;

    void registerRoutes(httplib::Server& server) override {
        server.Get("/api/users/pending", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireAdmin(requireUser(req));
                nlohmann::json arr = nlohmann::json::array();
                for (const auto& u : domain_->users().findAll()) {
                    if (!u->approved()) {
                        arr.push_back(u->toPublicJson());
                    }
                }
                views::JsonView::sendOk(res, arr);
            });
        });

        server.Post("/api/users/:id/approve", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto admin = requireAdmin(requireUser(req));
                std::string id = req.path_params.at("id");
                auto uOpt = domain_->users().findById(id);
                if (!uOpt) {
                    throw utils::NotFoundException("That user does not exist.");
                }
                auto target = *uOpt;
                target->setApproved(true);
                domain_->users().save(target);
                domain_->recordHistory(*admin, "APPROVED", "Approved account for " + target->name());
                views::JsonView::sendOk(res, target->toPublicJson());
            });
        });

        server.Post("/api/users/:id/reject", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                auto admin = requireAdmin(requireUser(req));
                std::string id = req.path_params.at("id");
                auto uOpt = domain_->users().findById(id);
                if (!uOpt) {
                    throw utils::NotFoundException("That user does not exist.");
                }
                if ((*uOpt)->approved()) {
                    throw utils::InvalidStateException("That account is already approved.");
                }
                domain_->users().remove(id);
                domain_->recordHistory(*admin, "REJECTED", "Rejected account request for " + (*uOpt)->name());
                views::JsonView::sendOk(res, {{"id", id}});
            });
        });

        server.Get("/api/users", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireUser(req);
                nlohmann::json arr = nlohmann::json::array();
                for (const auto& u : domain_->users().findAll()) {
                    arr.push_back(u->toPublicJson());
                }
                views::JsonView::sendOk(res, arr);
            });
        });

        // Extra (Admin-only): create a new user with salted SHA-256 password hash.
        server.Post("/api/users", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireAdmin(requireUser(req));
                auto body = parseJsonBody(req);
                std::string username = trim(body.value("username", ""));
                std::transform(username.begin(), username.end(), username.begin(),
                               [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
                std::string password = body.value("password", "");
                std::string name = trim(body.value("name", ""));
                std::string department = trim(body.value("department", ""));
                if (username.empty()) throw utils::ValidationException("Username is required.", "username");
                if (password.size() < 4) throw utils::ValidationException("Password must be at least 4 characters.", "password");
                if (name.empty()) throw utils::ValidationException("Name is required.", "name");
                if (department.empty()) throw utils::ValidationException("Department is required.", "department");

                for (const auto& existing : domain_->users().findAll()) {
                    if (existing->username() == username) {
                        throw utils::ValidationException("That username is already taken.", "username");
                    }
                }

                models::Role role = models::parseRole(body.value("role", ""));
                auto clubIds = body.value("clubIds", std::vector<std::string>{});
                auto mentorOfClubIds = body.value("mentorOfClubIds", std::vector<std::string>{});

                auto created = models::User::create(
                    role,
                    utils::IdGenerator::nextId("u"),
                    username,
                    utils::crypto::hashPassword(password),
                    name,
                    department,
                    std::move(clubIds),
                    std::move(mentorOfClubIds));
                domain_->users().save(created);
                views::JsonView::sendOk(res, created->toPublicJson(), 201);
            });
        });

        server.Get("/api/clubs", [this](const httplib::Request& req, httplib::Response& res) {
            handle(req, res, [&]() {
                requireUser(req);
                nlohmann::json arr = nlohmann::json::array();
                for (const auto& c : domain_->clubs().findAll()) {
                    arr.push_back(c);
                }
                views::JsonView::sendOk(res, arr);
            });
        });
    }
};

} // namespace ledger::controllers
