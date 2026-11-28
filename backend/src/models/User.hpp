#pragma once

#include "Enums.hpp"
#include "../utils/exceptions.hpp"
#include <algorithm>
#include <memory>
#include <nlohmann/json.hpp>
#include <string>
#include <vector>

namespace ledger::models {

/**
 * OOP Concept: Abstraction, Inheritance, Polymorphism & Encapsulation
 * Abstract base User class. Derived classes (ClubMemberUser, FacultyUser, HodUser, AdminUser)
 * override virtual permission methods to enforce role-based access polymorphically.
 */
class User {
public:
    User(std::string id,
         std::string username,
         std::string passwordHash,
         std::string name,
         std::string department,
         std::vector<std::string> clubIds = {},
         std::vector<std::string> mentorOfClubIds = {},
         bool approved = true)
        : id_(std::move(id)),
          username_(std::move(username)),
          passwordHash_(std::move(passwordHash)),
          name_(std::move(name)),
          department_(std::move(department)),
          clubIds_(std::move(clubIds)),
          mentorOfClubIds_(std::move(mentorOfClubIds)),
          approved_(approved) {}

    virtual ~User() = default;

    // Pure virtual role identification
    virtual Role role() const noexcept = 0;

    // Virtual polymorphic permission checks
    virtual bool canRequestEventFor(const std::string& /*clubId*/) const { return false; }
    virtual bool canBookExtraLecture() const { return false; }
    virtual bool canManageResources() const { return false; }
    virtual bool canSignAsMentorFor(const std::string& clubId) const {
        return !clubId.empty() &&
               std::find(mentorOfClubIds_.begin(), mentorOfClubIds_.end(), clubId) != mentorOfClubIds_.end();
    }
    virtual bool canSignAsHodFor(const std::string& /*clubDepartment*/) const { return false; }

    // Encapsulated getters
    const std::string& id() const noexcept { return id_; }
    const std::string& username() const noexcept { return username_; }
    const std::string& passwordHash() const noexcept { return passwordHash_; }
    const std::string& name() const noexcept { return name_; }
    const std::string& department() const noexcept { return department_; }
    const std::vector<std::string>& clubIds() const noexcept { return clubIds_; }
    const std::vector<std::string>& mentorOfClubIds() const noexcept { return mentorOfClubIds_; }
    bool approved() const noexcept { return approved_; }
    void setApproved(bool approved) noexcept { approved_ = approved; }

    bool isMemberOf(const std::string& clubId) const {
        return !clubId.empty() &&
               std::find(clubIds_.begin(), clubIds_.end(), clubId) != clubIds_.end();
    }

    nlohmann::json toPublicJson() const {
        return {
            {"id", id_},
            {"name", name_},
            {"role", toString(role())},
            {"department", department_},
            {"clubIds", clubIds_},
            {"mentorOfClubIds", mentorOfClubIds_},
            {"approved", approved_}
        };
    }

    nlohmann::json toStorageJson() const {
        nlohmann::json j = toPublicJson();
        j["username"] = username_;
        j["passwordHash"] = passwordHash_;
        return j;
    }

    static std::shared_ptr<User> create(Role role,
                                        std::string id,
                                        std::string username,
                                        std::string passwordHash,
                                        std::string name,
                                        std::string department,
                                        std::vector<std::string> clubIds = {},
                                        std::vector<std::string> mentorOfClubIds = {},
                                        bool approved = true);

private:
    std::string id_;
    std::string username_;
    std::string passwordHash_;
    std::string name_;
    std::string department_;
    std::vector<std::string> clubIds_;
    std::vector<std::string> mentorOfClubIds_;
    bool approved_ = true;
};

/** OOP Concept: Inheritance & Polymorphism — Student can view upcoming approved events and book seats. */
class StudentUser : public User {
public:
    using User::User;
    Role role() const noexcept override { return Role::STUDENT; }
};

/** OOP Concept: Inheritance & Polymorphism — Club member can request events for their clubs. */
class ClubMemberUser : public User {
public:
    using User::User;
    Role role() const noexcept override { return Role::CLUB_MEMBER; }
    bool canRequestEventFor(const std::string& clubId) const override {
        return isMemberOf(clubId);
    }
};

/** OOP Concept: Inheritance & Polymorphism — Faculty can book extra lectures and mentor clubs. */
class FacultyUser : public User {
public:
    using User::User;
    Role role() const noexcept override { return Role::FACULTY; }
    bool canBookExtraLecture() const override { return true; }
};

/** OOP Concept: Inheritance & Polymorphism — HOD can book lectures, mentor clubs, and sign for their department. */
class HodUser : public User {
public:
    using User::User;
    Role role() const noexcept override { return Role::HOD; }
    bool canBookExtraLecture() const override { return true; }
    bool canSignAsHodFor(const std::string& clubDepartment) const override {
        return !clubDepartment.empty() && clubDepartment == department();
    }
};

/** OOP Concept: Inheritance & Polymorphism — Admin manages spaces, items, and timetable. */
class AdminUser : public User {
public:
    using User::User;
    Role role() const noexcept override { return Role::ADMIN; }
    bool canManageResources() const override { return true; }
};

inline std::shared_ptr<User> User::create(Role r,
                                          std::string id,
                                          std::string username,
                                          std::string passwordHash,
                                          std::string name,
                                          std::string department,
                                          std::vector<std::string> clubIds,
                                          std::vector<std::string> mentorOfClubIds,
                                          bool approved) {
    switch (r) {
        case Role::STUDENT:
            return std::make_shared<StudentUser>(std::move(id), std::move(username), std::move(passwordHash),
                                                 std::move(name), std::move(department),
                                                 std::move(clubIds), std::move(mentorOfClubIds), approved);
        case Role::CLUB_MEMBER:
            return std::make_shared<ClubMemberUser>(std::move(id), std::move(username), std::move(passwordHash),
                                                    std::move(name), std::move(department),
                                                    std::move(clubIds), std::move(mentorOfClubIds), approved);
        case Role::FACULTY:
            return std::make_shared<FacultyUser>(std::move(id), std::move(username), std::move(passwordHash),
                                                 std::move(name), std::move(department),
                                                 std::move(clubIds), std::move(mentorOfClubIds), approved);
        case Role::HOD:
            return std::make_shared<HodUser>(std::move(id), std::move(username), std::move(passwordHash),
                                             std::move(name), std::move(department),
                                             std::move(clubIds), std::move(mentorOfClubIds), approved);
        case Role::ADMIN:
            return std::make_shared<AdminUser>(std::move(id), std::move(username), std::move(passwordHash),
                                               std::move(name), std::move(department),
                                               std::move(clubIds), std::move(mentorOfClubIds), approved);
    }
    throw utils::ValidationException("Unknown role.", "role");
}

inline void to_json(nlohmann::json& j, const std::shared_ptr<User>& u) {
    j = u ? u->toStorageJson() : nlohmann::json(nullptr);
}

inline void from_json(const nlohmann::json& j, std::shared_ptr<User>& u) {
    Role r = parseRole(j.at("role").get<std::string>());
    u = User::create(
        r,
        j.at("id").get<std::string>(),
        j.value("username", ""),
        j.value("passwordHash", ""),
        j.at("name").get<std::string>(),
        j.at("department").get<std::string>(),
        j.value("clubIds", std::vector<std::string>{}),
        j.value("mentorOfClubIds", std::vector<std::string>{}),
        j.value("approved", true)
    );
}

} // namespace ledger::models
